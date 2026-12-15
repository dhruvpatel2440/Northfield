import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { detectProjectFile, fileChange, fileMetadata, MAX_FILE_BYTES } from "./project-files-contract";

const BUCKET = "northfield-project-files";
const payload = z.object({ status: z.string(), id: z.uuid().optional(), path: z.string().optional(), name: z.string().optional(), size: z.number().optional(), ready: z.boolean().optional(), files: z.array(z.object({ id: z.uuid(), path: z.string() })).optional() }).passthrough();
export async function handleProjectFiles(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const context = authContext(request), { client, headers } = context;
    const reply = (body: object, status = 200) => Response.json(body, { status, headers });
    const user = await identity(context);
    if (!user) return reply({ message: "Please sign in again." }, 401);
    const url = new URL(request.url), founder = url.searchParams.get("founder") === "1";
    if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass))) return reply({ message: "Founder verification required." }, 403);
    const rpc = founder ? founderClient(request, user, client) : client;
    const call = async (action: string, project: string, file: string | null = null, body: object = {}, key: string | null = null) => {
      const result = await rpc.rpc("project_files", { p_action: action, p_project: project, p_file: file, p_body: body, p_request_key: key, p_founder: founder });
      if (result.error) {
        if (typeof result.error === "object" && result.error !== null && "code" in result.error && result.error.code === "23514" && "message" in result.error && String(result.error.message).startsWith("This file belongs to design version history")) return { status: "protected" };
        throw result.error;
      }
      // Listing has public metadata, not storage paths.
      return z.object({ status: z.string() }).passthrough().parse(result.data);
    };
    const fail = (status: string) => reply({ message: ({ denied: "This project file is unavailable for your account.", missing: "This file is no longer available.", protected: "This file is part of an approved design history. Upload a new version instead of changing or removing it.", quota: "Project file storage is full. Remove unused files or contact the studio.", limited: "Too many uploads. Wait a minute before trying again.", conflict: "This upload changed. Select the file again before retrying.", pending: "The upload has not completed. Please retry the same file." } as Record<string, string>)[status] ?? "Check the file details." }, status === "denied" ? 403 : status === "missing" ? 404 : status === "limited" ? 429 : ["conflict", "quota", "pending", "protected"].includes(status) ? 409 : 400);
    let service: SupabaseClient | undefined;
    const storage = () => {
      if (!service) {
        const endpoint = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SECRET_KEY"];
        if (!endpoint || !key) throw new Error("Private storage is not configured");
        service = createClient(endpoint, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(60000) }) } });
      }
      return service;
    };
    const clean = async (id?: string, cancel = false) => {
      const s = storage();
      const result = await s.rpc("project_file_cleanup", { p_file: id ?? null, p_cancel: cancel });
      if (result.error) return;
      const data = payload.parse(result.data);
      for (const file of data.files ?? []) {
        const removed = await s.storage.from(BUCKET).remove([file.path]);
        if (!removed.error) await s.rpc("project_file_cleanup", { p_file: file.id, p_cancel: false });
      }
    };
    if (request.method === "GET") {
      const project = z.uuid().parse(url.searchParams.get("project"));
      const id = url.searchParams.get("download");
      if (!id) {
        const result = await call("list", project);
        if (result.status !== "ok") return fail(result.status);
        await clean().catch(() => undefined);
        return reply(result);
      }
      const result = payload.parse(await call("download", project, z.uuid().parse(id)));
      if (result.status !== "ok") return fail(result.status);
      if (!result.path || !result.name) throw new Error("Missing file record");
      const download = await storage().storage.from(BUCKET).download(result.path);
      if (download.error || !download.data) throw new Error("File download failed");
      headers.set("Content-Type", "application/octet-stream");
      const safeName = result.name.replace(/[^A-Za-z0-9._ -]/g, "_");
      headers.set("Content-Disposition", `attachment; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(result.name).replace(/['()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`);
      headers.set("Content-Security-Policy", "sandbox; default-src 'none'");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("Content-Length", String(download.data.size));
      return new Response(download.data, { headers });
    }
    if (request.method !== "POST") return reply({ message: "Use GET or POST." }, 405);
    if (request.headers.get("origin") !== (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open your workspace directly." }, 403);
    const binary = request.headers.get("content-type") === "application/octet-stream";
    const limit = binary ? MAX_FILE_BYTES : 4096;
    if (Number(request.headers.get("content-length")) > limit) return reply({ message: "File is too large. Maximum 20 MB." }, 413);
    let metadata: z.infer<typeof fileMetadata> | undefined;
    if (binary) {
      const raw = request.headers.get("x-northfield-file");
      if (!raw || raw.length > 6000) return reply({ message: "Missing file details." }, 400);
      metadata = fileMetadata.parse(JSON.parse(decodeURIComponent(raw)));
      if (metadata.kind !== (founder ? "deliverable" : "asset")) return reply({ message: "Choose the correct upload type." }, 400);
      const access = await call("authorize", metadata.project);
      if (access.status !== "ok") return fail(access.status);
    } else if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply({ message: "Unsupported file request." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing file content." }, 400);
    const parts: Uint8Array[] = []; let size = 0;
    try { for (;;) { const next = await reader.read(); if (next.done) break; size += next.value.byteLength; if (size > limit) return reply({ message: "File is too large. Maximum 20 MB." }, 413); parts.push(next.value); } }
    finally { await reader.cancel(); reader.releaseLock(); }
    const bytes = new Uint8Array(size); let offset = 0; for (const part of parts) { bytes.set(part, offset); offset += part.byteLength; }
    if (!metadata) {
      const value = fileChange.parse(JSON.parse(new TextDecoder().decode(bytes)));
      const result = await call(value.action, value.project, value.id, value.action === "publish" ? { published: value.published } : {}, value.requestKey);
      if (result.status !== "saved") return fail(result.status);
      if (value.action === "remove") await clean().catch(() => undefined);
      return reply(result);
    }
    if (size !== metadata.size) return reply({ message: "The file size changed. Please select it again." }, 400);
    const mime = detectProjectFile(metadata.name, bytes);
    if (!mime) return reply({ message: "Use a valid PNG, JPG, WebP, PDF or ZIP file." }, 400);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const reserved = payload.parse(await call("reserve", metadata.project, null, { name: metadata.name, mime, size, kind: metadata.kind, sha256 }, metadata.requestKey));
    if (reserved.status !== "ok") return fail(reserved.status);
    if (!reserved.id || !reserved.path) throw new Error("Missing upload reservation");
    if (reserved.ready) return reply({ status: "saved", id: reserved.id });
    // A lost response can leave a completed object; finish that reservation first.
    const previous = await call("complete", metadata.project, reserved.id);
    if (previous.status === "saved") return reply(previous);
    const uploaded = await storage().storage.from(BUCKET).upload(reserved.path, bytes, { contentType: mime, upsert: false, cacheControl: "0" });
    if (uploaded.error) {
      const recovered = await call("complete", metadata.project, reserved.id);
      if (recovered.status === "saved") return reply(recovered);
      throw new Error("Upload did not finish");
    }
    const completed = await call("complete", metadata.project, reserved.id);
    if (completed.status !== "saved") { await clean(reserved.id, true).catch(() => undefined); return fail(completed.status); }
    return reply(completed);
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError || error instanceof URIError;
    return Response.json({ message: invalid ? "Check the file details." : "Files could not be loaded or saved. Retry the same upload safely." }, { status: invalid ? 400 : 503, headers: fallback });
  }
}
