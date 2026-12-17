import { createClient } from "@supabase/supabase-js";
import { setInterval as interval } from "node:timers";
import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { subscriptionAction } from "./subscriptions-contract";
import { publicPlans } from "./plans.server";
let running = false, started = false;
export async function processSubscriptions() {
 if (running) return { status: "busy" };
 running = true;
 try {
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SECRET_KEY"];
  if (!url || new URL(url).protocol !== "https:" || !key) return { status: "unavailable" };
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) } });
  const { data, error } = await admin.rpc("subscription_service"); if (error) return { status: "failed" };
  return z.object({ status: z.string() }).passthrough().parse(data);
 } catch { return { status: "failed" }; } finally { running = false; }
}
export function startSubscriptionWorker() {
 if (started || !process.env["SUPABASE_SECRET_KEY"] || process.env["NORTHFIELD_SUBSCRIPTIONS_ENABLED"] === "0") return;
 started = true; const worker = interval(() => { void processSubscriptions(); }, 60000); worker.unref(); void processSubscriptions();
}
export async function handleSubscriptions(request: Request) {
 const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
 try {
  if(request.method==="GET" && new URL(request.url).searchParams.get("catalog")==="1") return Response.json({plans:await publicPlans()},{headers:{"Cache-Control":"no-store"}});

  const context = authContext(request), user = await identity(context);
  const reply = (body: object, status = 200) => Response.json(body, { status, headers: context.headers });
  if (!user) return reply({ message: "Please sign in again." }, 401);
  const url = new URL(request.url), founder = url.searchParams.get("founder") === "1", organization = url.searchParams.get("organization");
  if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass))) return reply({ message: "Founder verification is required." }, 403);
  if (organization && !z.uuid().safeParse(organization).success) return reply({ message: "Choose a valid organisation." }, 400);
  const client = founder ? founderClient(request, user, context.client) : context.client;
  if (request.method === "GET") {
   if(url.searchParams.get("plans")==="1") {
    if(!founder) return reply({message:"Founder verification is required."},403);
    const filters=z.object({q:z.string().max(100),offset:z.coerce.number().int().min(0).max(1000000)}).parse({q:url.searchParams.get("q")??"",offset:url.searchParams.get("offset")??0});
    const response=await client.rpc("subscription_action",{p_action:"list_plans",p_id:null,p_org:null,p_revision:null,p_body:{...filters,limit:12},p_request_key:null});if(response.error)throw response.error;
    const data=z.object({status:z.string()}).passthrough().parse(response.data);return reply(data,data.status==="ok"?200:403);
   }
   const { data, error } = await client.rpc("subscription_workspace", { p_founder: founder, p_org: organization }); if (error) throw error;
   const result = z.object({ status: z.string() }).passthrough().parse(data); return result.status === "ok" ? reply(result) : reply({ message: "Plan access denied." }, 403);
  }
  if (request.method !== "POST") return reply({ message: "Use GET or POST." }, 405);
  if (request.headers.get("origin") !== (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open Northfield directly." }, 403);
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return reply({ message: "Send JSON." }, 415);
  const reader = request.body?.getReader(); if (!reader) return reply({ message: "Missing details." }, 400);
  const parts: Uint8Array[] = []; let size = 0;
  try { for (;;) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength; if (size > (founder ? 60000 : 16000)) return reply({ message: "Details are too long." }, 413); parts.push(part.value); } } finally { await reader.cancel(); reader.releaseLock(); }
  const value = subscriptionAction.parse(JSON.parse(await new Blob(parts as BlobPart[]).text()));
  if (value.action === "process") { if (!founder) return reply({ message: "Founder verification is required." }, 403); const result = await processSubscriptions(); return ["ok", "busy"].includes(result.status) ? reply(result) : reply({ message: "The renewal check could not finish. Check the scheduler status and retry." }, 503); }
  if (["create","offer","create_plan","save_plan","publish_plan","unpublish_plan","archive_plan","delete_plan","withdraw"].includes(value.action) && !founder) return reply({ message: "Founder verification is required." }, 403);
  const { action, requestKey, ...body } = value;
  const record = body as Record<string, unknown>;
  const { data, error } = await client.rpc("subscription_action", { p_action: action, p_request_key: requestKey, p_id: record["id"] ?? null, p_org: record["organization"] ?? null, p_revision: record["revision"] ?? null, p_body: Object.fromEntries(Object.entries(record).filter(([key]) => !["id", "organization", "revision"].includes(key))) }); if (error) throw error;
  const result = z.object({ status: z.string() }).passthrough().parse(data); if (result.status === "saved") return reply(result);
  const messages: Record<string, string> = { duplicate: "This stable plan ID already exists or has history.", archived: "This plan is archived.", referenced: "This plan has history. Archive it to retain its contracts.", offer_expired: "This private offer has expired. Request a new reviewed offer.", denied: "Only the organisation owner can accept or manage this plan; founder actions require verification.", stale: "This plan changed. Your selections are kept. Review the latest plan before trying again.", conflict: "This plan or renewal is no longer available. Resolve submitted payment evidence before cancelling, or refresh the plan.", early: "Renewal opens 7 days before your paid-through date.", missing: "Plan unavailable for this account." };
  return reply({ message: messages[result.status] ?? "Check the plan details and required confirmation." }, result.status === "denied" ? 403 : result.status === "missing" ? 404 : ["stale", "conflict", "early"].includes(result.status) ? 409 : 400);
 } catch (error) { const invalid = error instanceof z.ZodError || error instanceof SyntaxError; return Response.json({ message: invalid ? "Check the plan details and required confirmation." : "Plans could not be loaded or saved. Please retry." }, { status: invalid ? 400 : 503, headers: fallback }); }
}
