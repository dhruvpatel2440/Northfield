import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { billingAction } from "./billing-contract";
import { founderClient } from "./local-founder.server";
export async function handleBilling(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie", "Referrer-Policy": "no-referrer" };
  try {
    const context = authContext(request);
    const { client, headers } = context;
    headers.set("Referrer-Policy", "no-referrer");
    const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
    const url = new URL(request.url);
    if (url.pathname === "/api/catalog" && request.method === "GET") {
      const result = await client.rpc("billing_catalog");
      if (result.error) throw result.error;
      return reply({ products: result.data });
    }
    const user = await identity(context);
    if (!user) return reply({ message: "Sign in to continue. Your cart will be kept." }, 401);
    const studio = founderClient(request, user, client);
    if (request.method === "GET") {
      const founder = url.searchParams.get("founder") === "1";
      if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass))) return reply({ message: "Founder MFA is required." }, 403);
      const asset = url.searchParams.get("asset");
      if (asset) {
        const result = await client.rpc("billing_asset", { p_slug: z.string().regex(/^[a-z0-9-]{2,80}$/).parse(asset) });
        if (result.error) throw result.error;
        return result.data.status === "ok" ? reply(result.data) : reply({ message: "This pack is not available in your library." }, 404);
      }
      const organization = url.searchParams.get("organization"), invoice = url.searchParams.get("invoice");
      if ((organization && !z.uuid().safeParse(organization).success) || (invoice && !z.uuid().safeParse(invoice).success)) return reply({ message: "Choose a valid invoice or organisation." }, 400);
      const result = await studio.rpc("billing_read", { p_founder: founder, p_org: organization, p_invoice: invoice });
      if (result.error) throw result.error;
      const payload = z.object({ status: z.string() }).passthrough().parse(result.data);
      return payload.status === "ok" ? reply(payload) : reply({ message: "Invoice unavailable." }, 404);
    }
    if (request.method !== "POST") return reply({ message: "Use GET or POST." }, 405);
    if (request.headers.get("origin") !== (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open Northfield directly." }, 403);
    if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return reply({ message: "Send JSON." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing details." }, 400);
    const chunks: Uint8Array[] = []; let size = 0;
    try { for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength; if (size > 20000) return reply({ message: "Details are too long." }, 413); chunks.push(part.value); } }
    finally { await reader.cancel(); reader.releaseLock(); }
    const { action, requestKey, ...value } = billingAction.parse(JSON.parse(await new Blob(chunks as BlobPart[]).text()));
    if (!["checkout", "submit", "accept_quote"].includes(action) && (!user.founder || (!user.mfa && !user.localMfaBypass))) return reply({ message: "Founder MFA is required." }, 403);
    const { invoice, organization, ...body } = value as Record<string, unknown>;
    const result = await studio.rpc("billing_action", { p_action: action, p_invoice: invoice ?? null, p_org: organization ?? null, p_body: body, p_request_key: requestKey });
    if (result.error) throw result.error;
    const payload = z.object({ status: z.string() }).passthrough().parse(result.data);
    const status = payload.status;
    if (status === "saved") return reply(payload);
    const messages: Record<string, string> = { denied: "This action is not available for your account.", missing: "This invoice or product is unavailable.", unavailable: "Checkout is not open for this selection yet. The studio must confirm delivery assets before accepting payment.", owned: "You already own a selected pack. Open My Library.", stale: "The quote or project changed. Request an updated quote.", late: "This invoice expired. Contact the studio before making or claiming a late payment.", mismatch: "The observed bank credit or refund allocation does not match the invoice.", credit_used: "That bank credit is already matched to another invoice.", conflict: "This record or request changed. Refresh before trying again.", throttled: "Too many new checkouts. Please wait 10 minutes.", invalid: "Check your details and required confirmations." };
    return reply({ message: messages[status] ?? "Check your request." }, status === "denied" ? 403 : status === "missing" ? 404 : status === "throttled" ? 429 : ["conflict", "stale", "credit_used", "late", "mismatch", "owned"].includes(status) ? 409 : 400);
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return Response.json({ message: invalid ? "Check your details and required confirmations." : "Billing is temporarily unavailable. Retry to check the same request." }, { status: invalid ? 400 : 503, headers: fallback });
  }
}

