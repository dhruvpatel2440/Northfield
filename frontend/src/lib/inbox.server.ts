import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { inboxMutation, inboxPage, inboxQuery, inboxTarget } from "./inbox-contract";

export async function handleInbox(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const context = authContext(request), user = await identity(context), url = new URL(request.url);
    const reply = (body: object, status = 200) => Response.json(body, { status, headers: context.headers });
    if (!user) return reply({ message: "Please sign in again." }, 401);
    const founder = url.searchParams.get("founder") === "1";
    if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass))) return reply({ message: "Founder verification is required." }, 403);
    const client = founder ? founderClient(request, user, context.client) : context.client;
    let action: string, body: object;
    if (request.method === "GET") {
      const entries = [...url.searchParams];
      if (entries.some(([key], index) => entries.findIndex(([name]) => name === key) !== index)) return reply({ message: "Use one value per filter." }, 400);
      const { founder: mode, count, id, ...filters } = Object.fromEntries(entries);
      if (mode !== undefined && mode !== "1") return reply({ message: "Invalid workspace." }, 400);
      if (id !== undefined) { z.strictObject({}).parse(filters); if (count !== undefined) throw new SyntaxError(); action = "resolve"; body = { id: z.uuid().parse(id) }; }
      else if (count !== undefined) { if (count !== "1") throw new SyntaxError(); z.strictObject({}).parse(filters); action = "count"; body = {}; }
      else { action = "list"; body = inboxQuery.parse(filters); }
    } else if (request.method === "POST") {
      if ([...url.searchParams.keys()].some(key => key !== "founder")) throw new SyntaxError();
      if (request.headers.get("origin") !== (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open Northfield directly." }, 403);
      if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return reply({ message: "Send JSON." }, 415);
      const reader = request.body?.getReader(); if (!reader) throw new SyntaxError();
      const parts: Uint8Array[] = []; let size = 0;
      try { for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength; if (size > 4096) return reply({ message: "Details are too long." }, 413); parts.push(part.value); } }
      finally { await reader.cancel(); reader.releaseLock(); }
      const { action: selected, ...details } = inboxMutation.parse(JSON.parse(await new Blob(parts as BlobPart[]).text())); action = selected; body = details;
    } else return reply({ message: "Use GET or POST." }, 405);
    const { data, error } = await client.rpc("notification_inbox", { p_action: action, p_body: body, p_founder: founder });
    if (error) throw error;
    const result = z.object({ status: z.string() }).passthrough().parse(data);
    if (result.status === "denied") return reply({ message: "Inbox access denied." }, 403);
    if (result.status === "unavailable") return reply({ message: "This record is unavailable or is no longer shared with you." }, 410);
    if (result.status === "invalid") return reply({ message: "Check the inbox details." }, 400);
    if (action === "list") return reply(inboxPage.parse(result));
    if (action === "resolve") return reply({ status: "ok", target: inboxTarget.parse(result["target"]) });
    if (action === "count") return reply(z.object({ status: z.literal("ok"), unread: z.number().int().nonnegative(), anchor: z.string() }).parse(result));
    return reply(z.object({ status: z.literal("saved") }).parse(result));
  } catch (error) {
    return Response.json({ message: error instanceof z.ZodError || error instanceof SyntaxError ? "Check the inbox details." : "Notifications are temporarily unavailable. Please retry." }, { status: error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 503, headers: fallback });
  }
}
