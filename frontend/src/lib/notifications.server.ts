import { createClient } from "@supabase/supabase-js";
import { createHash, timingSafeEqual } from "node:crypto";
import { setInterval as interval } from "node:timers";
import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { notificationKinds, renderNotificationEmail } from "./notification-email";

const endpoint = "https://api.brevo.com/v3/smtp/";
const jobSchema = z.object({ id: z.uuid(), email: z.email(), lease: z.uuid(), kind: z.enum(notificationKinds), project_title: z.string(), revision: z.number().int().positive(), occurred_at: z.string(), app_origin: z.url(), subscription: z.object({ plan_name: z.string().max(100), period_end: z.string().refine(value => Number.isFinite(Date.parse(value))), grace_end: z.string().refine(value => Number.isFinite(Date.parse(value))), stage: z.string().max(30) }).nullable().optional(), billing: z.object({ invoice_id: z.uuid(), number: z.string().regex(/^NF-[0-9]{8,16}$/), kind: z.enum(["market", "project", "subscription"]), amount_paise: z.number().int().min(100).max(100000000), currency: z.literal("INR"), expires_at: z.string().refine(value => Number.isFinite(Date.parse(value))), items: z.array(z.string().max(160)).min(1).max(12) }).nullable().optional(), meeting: z.object({ starts_at: z.string(), ends_at: z.string().nullable().optional(), previous_start: z.string().nullable().optional(), meet_url: z.string().nullable().optional() }).nullable().optional() });
const stateMap: Record<string, string> = { request: "accepted", sent: "accepted", delivered: "delivered", hard_bounce: "bounced", hardBounce: "bounced", hardBounces: "bounced", blocked: "blocked", invalid_email: "blocked", invalid: "blocked", spam: "blocked" };
export function notificationConfiguration() {
  let origin: URL;
  try { origin = new URL(process.env["NORTHFIELD_APP_ORIGIN"] ?? "http://invalid.local"); } catch { origin = new URL("http://invalid.local"); }
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname);
  const live = process.env["NORTHFIELD_NOTIFICATION_MODE"] === "live" && Reflect.get(process.env, "NODE_ENV") === "production" && origin.protocol === "https:" && !loopback;
  const allowed = (process.env["NORTHFIELD_NOTIFICATION_ALLOWLIST"] ?? "").split(",").map(value => value.trim().toLowerCase()).filter(value => z.email().safeParse(value).success);
  const validOrigin = !origin.username && !origin.password && origin.pathname === "/" && !origin.search && !origin.hash && (origin.protocol === "https:" || (loopback && origin.protocol === "http:"));
  return { enabled: process.env["NORTHFIELD_NOTIFICATIONS_ENABLED"] === "1" && validOrigin && !!process.env["BREVO_API_KEY"] && z.email().safeParse(process.env["BREVO_SENDER_EMAIL"]).success && !!process.env["SUPABASE_SECRET_KEY"] && (live || allowed.length > 0), origin: origin.origin, mode: live ? "live" : "test", allowed: live ? null : allowed, dailyLimit: Math.min(500, Math.max(1, Math.floor(Number(process.env["NORTHFIELD_NOTIFICATION_DAILY_LIMIT"]) || 100))) };
}
function service() {
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SECRET_KEY"];
  if (!url || new URL(url).protocol !== "https:" || !key) throw new Error("Notification service is unavailable");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) } });
}
export async function sendProjectNotification(job: z.infer<typeof jobSchema>, transport: typeof fetch = fetch) {
  try {
    const content = renderNotificationEmail(job);
    const response = await transport(endpoint + "email", { method: "POST", headers: { "api-key": process.env["BREVO_API_KEY"]!, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender: { name: "Northfield Studio", email: process.env["BREVO_SENDER_EMAIL"] }, to: [{ email: job.email }], ...content, headers: { IdempotencyKey: job.id, "X-Mailin-custom": "northfield:" + job.id }, tags: ["northfield-project", job.kind, "nf-" + job.id] }), signal: AbortSignal.timeout(8000), redirect: "error" });
    if (response.ok) {
      const result = await response.json() as { messageId?: string };
      return result.messageId ? { state: "accepted", provider_id: result.messageId } : { state: "uncertain", error_code: "missing_provider_ack" };
    }
    if (response.status === 429) return { state: "retry", error_code: "brevo_rate_limit", retry_after: Math.min(3600, Math.max(30, Number(response.headers.get("retry-after")) || 60)) };
    if (response.status >= 500 || response.status === 409 || response.status === 408) return { state: "uncertain", error_code: "brevo_http_" + response.status };
    const error = await response.json().catch(() => ({})) as { code?: string };
    return { state: error.code === "duplicate_parameter" ? "uncertain" : "failed", error_code: "brevo_http_" + response.status };
  } catch { return { state: "uncertain", error_code: "transport_uncertain" }; }
}
function providerEvent(input: { event: string; email: string; messageId: string; date: string; outboxId?: string | undefined; eventId?: string | undefined }) {
  const state = stateMap[input.event];
  if (!state) return null;
  const eventKey = createHash("sha256").update([input.messageId, input.email.toLowerCase(), input.event, input.eventId ?? input.date].join("\0")).digest("hex");
  return { state, email: input.email.toLowerCase(), provider_id: input.messageId, event_key: eventKey, ...(input.outboxId ? { outbox_id: input.outboxId } : {}) };
}
let running = false;
export async function dispatchProjectNotifications() {
  const config = notificationConfiguration();
  if (!config.enabled || running) return { processed: 0, enabled: config.enabled };
  running = true;
  let processed = 0;
  try {
    const admin = service();
    const call = async (action: string, body: object = {}) => {
      const result = await admin.rpc("notification_service", { p_action: action, p_body: body });
      if (result.error) throw result.error;
      return z.object({ status: z.string() }).passthrough().parse(result.data);
    };
    const claimed = await call("claim", { origin: config.origin, allowed: config.allowed, daily_limit: config.dailyLimit, limit: 3 });
    const jobs = z.array(jobSchema).parse(claimed["rows"] ?? []);
    await Promise.all(jobs.map(async job => {
      const outcome = await sendProjectNotification(job);
      await call("settle", { id: job.id, lease: job.lease, ...outcome }); processed++;
    }));
    const pending = await call("reconcile");
    const checks = z.array(z.object({ id: z.uuid(), email: z.email(), provider_id: z.string().nullable() })).parse(pending["rows"] ?? []);
    for (const row of checks) {
      try {
        const url = new URL(endpoint + "statistics/events");
        url.searchParams.set("days", "2"); url.searchParams.set("limit", "50");
        if (row.provider_id) url.searchParams.set("messageId", row.provider_id);
        else url.searchParams.set("tags", JSON.stringify(["nf-" + row.id]));
        const response = await fetch(url, { headers: { "api-key": process.env["BREVO_API_KEY"]!, Accept: "application/json" }, signal: AbortSignal.timeout(8000), redirect: "error" });
        if (!response.ok) continue;
        const report = z.object({ events: z.array(z.object({ event: z.string(), email: z.email(), messageId: z.string(), date: z.string() })) }).parse(await response.json());
        for (const item of report.events) {
          if (item.email.toLowerCase() !== row.email || (row.provider_id && item.messageId !== row.provider_id)) continue;
          const event = providerEvent({ ...item, outboxId: row.id });
          if (event) await call("event", event);
        }
      } catch { /* The accepted message remains tracked; the next reconciliation can retry. */ }
    }
    return { processed, enabled: true };
  } catch { return { processed, enabled: true }; }
  finally { running = false; }
}
let started = false;
export function startProjectNotificationWorker() {
  if (started || !notificationConfiguration().enabled) return;
  started = true;
  const worker = interval(() => { void dispatchProjectNotifications(); }, 15000);
  worker.unref();
  void dispatchProjectNotifications();
}
async function readJson(request: Request) {
  const reader = request.body?.getReader(); if (!reader) throw new SyntaxError("Missing details");
  let size = 0; const parts: Uint8Array[] = [];
  try { for (;;) { const chunk = await reader.read(); if (chunk.done) break; size += chunk.value.byteLength; if (size > 32000) throw new SyntaxError("Too much data"); parts.push(chunk.value); } }
  finally { await reader.cancel(); reader.releaseLock(); }
  return JSON.parse(await new Blob(parts as BlobPart[]).text()) as unknown;
}
export async function handleNotifications(request: Request) {
  const safeHeaders = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/webhook")) {
      const secret = process.env["BREVO_NOTIFICATION_WEBHOOK_SECRET"];
      const expected = Buffer.from("Bearer " + (secret ?? "")), received = Buffer.from(request.headers.get("authorization") ?? "");
      if (!secret || secret.length < 32 || expected.length !== received.length || !timingSafeEqual(expected, received)) return Response.json({ message: "Not authorised." }, { status: 401, headers: safeHeaders });
      if (request.method !== "POST") return Response.json({ message: "Use POST." }, { status: 405, headers: safeHeaders });
      const input = z.object({ event: z.string(), email: z.email(), "message-id": z.string().min(1).max(250), ts_event: z.number().optional(), date: z.string().optional(), id: z.union([z.string(), z.number()]).optional(), tags: z.array(z.string()).optional() }).parse(await readJson(request));
      const tag = input.tags?.find(value => /^nf-[0-9a-f-]{36}$/.test(value))?.slice(3);
      const event = providerEvent({ event: input.event, email: input.email, messageId: input["message-id"], date: input.ts_event?.toString() ?? input.date ?? "", outboxId: tag, eventId: input.id?.toString() });
      if (event) {
        const result = await service().rpc("notification_service", { p_action: "event", p_body: event });
        if (result.error) throw result.error;
      }
      return Response.json({ ok: true }, { headers: safeHeaders });
    }
    const context = authContext(request), user = await identity(context);
    const reply = (body: object, status = 200) => Response.json(body, { status, headers: context.headers });
    if (!user) return reply({ message: "Please sign in." }, 401);
    if (!user.founder || (!user.mfa && !user.localMfaBypass)) return reply({ message: "Founder verification required." }, 403);
    const studio = founderClient(request, user, context.client);
    if (request.method === "GET") {
      const result = await studio.rpc("notification_console", { p_action: "list", p_id: null });
      if (result.error) throw result.error;
      const data = z.object({ status: z.literal("ok") }).passthrough().parse(result.data);
      const config = notificationConfiguration();
      return reply({ ...data, enabled: config.enabled, mode: config.mode, dailyLimit: config.dailyLimit });
    }
    if (request.method !== "POST") return reply({ message: "Use GET or POST." }, 405);
    if (request.headers.get("origin") !== process.env["NORTHFIELD_APP_ORIGIN"] || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open Founder Console directly." }, 403);
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reply({ message: "Send JSON." }, 415);
    const value = z.discriminatedUnion("action", [z.strictObject({ action: z.literal("process") }), z.strictObject({ action: z.literal("retry"), id: z.uuid() })]).parse(await readJson(request));
    if (value.action === "retry") {
      const result = await studio.rpc("notification_console", { p_action: "retry", p_id: value.id });
      if (result.error) throw result.error;
      const payload = z.object({ status: z.string() }).parse(result.data);
      if (payload.status !== "saved") return reply({ message: "Only confirmed failures below the retry limit can be retried. Uncertain sends need provider reconciliation." }, 409);
    }
    return reply(await dispatchProjectNotifications());
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return Response.json({ message: invalid ? "Check the notification details." : "Notification status is temporarily unavailable." }, { status: invalid ? 400 : 503, headers: safeHeaders });
  }
}
