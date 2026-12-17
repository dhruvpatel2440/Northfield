import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { detectProjectFile } from "./project-files-contract";
import { PROOF_LIMIT, proofMetadata } from "./payment-contract";

const bucket = "northfield-payment-proofs";
const resultSchema = z.object({ status: z.string(), id: z.uuid().optional(), path: z.string().optional(), name: z.string().optional(), mime: z.string().optional(), ready: z.boolean().optional() });
export async function handlePaymentProof(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff" };
  try {
    const context = authContext(request), user = await identity(context), url = new URL(request.url);
    if (!user) return Response.json({ message: "Sign in to access payment evidence." }, { status: 401, headers: fallback });
    const founder = url.searchParams.get("founder") === "1";
    if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass))) return Response.json({ message: "Founder MFA is required." }, { status: 403, headers: fallback });
    const studio = founderClient(request, user, context.client);
    const invoice = z.uuid().parse(url.searchParams.get("invoice"));
    const call = async (action: string, body: object, key: string | null = null) => {
      const response = await studio.rpc("billing_action", { p_action: action, p_invoice: invoice, p_org: null, p_body: body, p_request_key: key });
      if (response.error) throw response.error;
      return resultSchema.parse(response.data);
    };
    const storage = () => {
      const endpoint = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SECRET_KEY"];
      if (!endpoint || !key || new URL(endpoint).protocol !== "https:") throw new Error("Storage unavailable");
      return createClient(endpoint, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(bucket);
    };
    const fail = (status: string) => Response.json({ message: status === "late" ? "This payment session has expired. Contact the studio about an existing transfer." : status === "conflict" ? "This evidence changed or has already been submitted. Refresh before retrying." : "Payment evidence is unavailable for this invoice." }, { status: status === "late" || status === "conflict" ? 409 : 404, headers: fallback });
    if (request.method === "GET") {
      const proof = z.uuid().parse(url.searchParams.get("proof"));
      const result = await call("proof_read", { proof });
      if (result.status !== "ok" || !result.path) return fail(result.status);
      const file = await storage().download(result.path);
      if (file.error || !file.data || file.data.size > PROOF_LIMIT) throw new Error("Download unavailable");
      return new Response(file.data, { headers: { ...fallback, "Content-Type": result.mime ?? "application/octet-stream", "Content-Disposition": "attachment; filename=\"" + (result.name ?? "payment-proof").replace(/[^A-Za-z0-9._-]/g, "_") + "\"" } });
    }
    if (!["POST", "DELETE"].includes(request.method)) return new Response(null, { status: 405, headers: fallback });
    if (request.headers.get("origin") !== (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return Response.json({ message: "Open Northfield directly." }, { status: 403, headers: fallback });
    if (request.method === "DELETE") {
      const result = await call("proof_discard", { proof: z.uuid().parse(url.searchParams.get("proof")) });
      if (result.status !== "ok" || !result.path) return fail(result.status);
      const removed = await storage().remove([result.path]);
      if (removed.error) throw removed.error;
      await call("proof_purged", { proof: result.id });
      return Response.json({ status: "saved" }, { headers: fallback });
    }
    if (request.headers.get("content-type") !== "application/octet-stream") return Response.json({ message: "Choose a PNG, JPG or WebP screenshot." }, { status: 415, headers: fallback });
    const metadata = proofMetadata.parse({ invoice, name: decodeURIComponent(request.headers.get("x-file-name") ?? ""), requestKey: request.headers.get("x-proof-key") });
    const reader = request.body?.getReader();
    if (!reader) return Response.json({ message: "Choose a screenshot." }, { status: 400, headers: fallback });
    const chunks: Uint8Array[] = []; let size = 0;
    try { for (;;) { const next = await reader.read(); if (next.done) break; size += next.value.byteLength; if (size > PROOF_LIMIT) return Response.json({ message: "Use a screenshot up to 5 MiB." }, { status: 413, headers: fallback }); chunks.push(next.value); } } finally { await reader.cancel(); reader.releaseLock(); }
    const bytes = new Uint8Array(size); let position = 0; for (const part of chunks) { bytes.set(part, position); position += part.length; }
    const mime = detectProjectFile(metadata.name, bytes);
    if (!mime || !["image/png", "image/jpeg", "image/webp"].includes(mime)) return Response.json({ message: "Use a valid PNG, JPG or WebP screenshot." }, { status: 400, headers: fallback });
    const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), value => value.toString(16).padStart(2, "0")).join("");
    // Only the current actor's aged, unlinked reservations are eligible. SQL marks them before object removal.
    const cleanup = await studio.rpc("billing_action", { p_action: "proof_cleanup", p_invoice: invoice, p_org: null, p_body: {}, p_request_key: null });
    if (!cleanup.error) for (const item of z.object({ files: z.array(z.object({ id: z.uuid(), path: z.string() })).default([]) }).parse(cleanup.data).files) {
      if (!(await storage().remove([item.path])).error) await call("proof_purged", { proof: item.id });
    }
    const reserved = await call("proof_reserve", { name: metadata.name, mime, size, sha256 }, metadata.requestKey);
    if (reserved.status !== "ok" || !reserved.path || !reserved.id) return fail(reserved.status);
    if (reserved.ready) return Response.json({ id: reserved.id }, { headers: fallback });
    const upload = await storage().upload(reserved.path, bytes, { contentType: mime, upsert: false, cacheControl: "0" });
    if (upload.error) {
      const previous = await storage().download(reserved.path);
      if (previous.error || !previous.data) throw upload.error;
      const saved = new Uint8Array(await previous.data.arrayBuffer());
      if (saved.length !== bytes.length || !saved.every((value, index) => value === bytes[index])) return fail("conflict");
    }
    const completed = await call("proof_complete", { proof: reserved.id });
    if (completed.status !== "ok") {
      const discarded = await call("proof_discard", { proof: reserved.id });
      if (discarded.status === "ok" && discarded.path && !(await storage().remove([discarded.path])).error) await call("proof_purged", { proof: reserved.id });
      return fail(completed.status);
    }
    return Response.json({ id: reserved.id }, { headers: fallback });
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof URIError;
    return Response.json({ message: invalid ? "Check the invoice and screenshot details." : "Payment evidence is temporarily unavailable. Retry the same file." }, { status: invalid ? 400 : 503, headers: fallback });
  }
}
