// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn(), serviceRpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mocks.identity, authContext: () => ({ client: { rpc: mocks.rpc }, headers: new Headers({ "Cache-Control": "private, no-store" }) }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: mocks.serviceRpc }) }));
import { dispatchProjectNotifications, handleNotifications, notificationConfiguration, sendProjectNotification } from "../lib/notifications.server";
import { notificationKinds, renderNotificationEmail } from "../lib/notification-email";
const job = { id: crypto.randomUUID(), email: "client@example.com", lease: crypto.randomUUID(), kind: "project_update" as const, project_title: "Client <script>alert(1)</script>", revision: 3, occurred_at: "2026-12-13T10:00:00Z", app_origin: "http://127.0.0.1:4173" };
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("BREVO_API_KEY", "test-key"); vi.stubEnv("BREVO_SENDER_EMAIL", "studio@example.com");
  vi.stubEnv("SUPABASE_URL", "https://example.supabase.co"); vi.stubEnv("SUPABASE_SECRET_KEY", "test-server-key");
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "http://127.0.0.1:4173"); vi.stubEnv("NORTHFIELD_NOTIFICATIONS_ENABLED", "0");
  vi.stubEnv("NORTHFIELD_NOTIFICATION_ALLOWLIST", "client@example.com");
  mocks.identity.mockResolvedValue({ id: crypto.randomUUID(), founder: true, mfa: true });
  mocks.rpc.mockResolvedValue({ data: { status: "ok", rows: [] }, error: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

it("renders responsive, escaped emails with private workspace links and plain text", () => {
  for (const kind of notificationKinds) {
    const rendered = renderNotificationEmail({ ...job, kind });
    expect(rendered.htmlContent).toContain("max-width:560px"); expect(rendered.htmlContent).toContain("#d7ff39");
    expect(rendered.htmlContent).not.toContain("<script>alert"); expect(rendered.htmlContent).toContain("&lt;script&gt;");
    expect(rendered.textContent).toContain(["invoice_issued", "payment_submitted", "payment_approved", "payment_rejected", "template_purchase", "subscription_reminder", "subscription_grace", "subscription_expired"].includes(kind) ? "Updated" : "Revision 3"); expect(rendered.textContent).toContain("IST");
    expect(rendered.htmlContent).not.toContain("/storage/"); expect(rendered.htmlContent).not.toContain("token=");
    expect(rendered.textContent).toContain(["feedback", "approval", "booking_request", "meeting_change_request", "payment_submitted", "design_founder", "meeting_invitation_founder", "meeting_response_founder"].includes(kind) ? "/console?tab=" : "/space?tab=");
  }
  expect(() => renderNotificationEmail({ ...job, app_origin: "https://attacker.test/path" })).toThrow();
  expect(() => renderNotificationEmail({ ...job, app_origin: "javascript:alert(1)" })).toThrow();
});

it("keeps loopback and staging mail allowlisted even if someone sets live mode", () => {
  vi.stubEnv("NORTHFIELD_NOTIFICATIONS_ENABLED", "1"); vi.stubEnv("NORTHFIELD_NOTIFICATION_MODE", "live"); vi.stubEnv("NODE_ENV", "production");
  expect(notificationConfiguration().allowed).toEqual(["client@example.com"]);
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://studio.example.com"); expect(notificationConfiguration().allowed).toBeNull();
  vi.stubEnv("NORTHFIELD_NOTIFICATION_MODE", "test"); vi.stubEnv("NORTHFIELD_NOTIFICATION_ALLOWLIST", ""); expect(notificationConfiguration().enabled).toBe(false);
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "not a url"); expect(notificationConfiguration().enabled).toBe(false);
});

it("uses one recipient and a stable provider idempotency key without attachments", async () => {
  const transport = vi.fn().mockResolvedValue(new Response(JSON.stringify({ messageId: "<provider-id>" }), { status: 201 }));
  expect(await sendProjectNotification(job, transport)).toEqual({ state: "accepted", provider_id: "<provider-id>" });
  const body = JSON.parse(transport.mock.calls[0]![1].body);
  expect(body.to).toEqual([{ email: job.email }]); expect(body.headers.IdempotencyKey).toBe(job.id);
  expect(body.attachments).toBeUndefined(); expect(body.bcc).toBeUndefined(); expect(body.cc).toBeUndefined();
});

it("distinguishes confirmed rejection, rate limiting and ambiguous delivery", async () => {
  expect((await sendProjectNotification(job, vi.fn().mockResolvedValue(new Response('{}', { status: 401 })))).state).toBe("failed");
  expect((await sendProjectNotification(job, vi.fn().mockResolvedValue(new Response('{}', { status: 429, headers: { 'retry-after': '120' } })))).state).toBe("retry");
  expect((await sendProjectNotification(job, vi.fn().mockResolvedValue(new Response('{}', { status: 503 })))).state).toBe("uncertain");
  expect((await sendProjectNotification(job, vi.fn().mockRejectedValue(new Error("timeout")))).state).toBe("uncertain");
  expect((await sendProjectNotification(job, vi.fn().mockResolvedValue(new Response('{"code":"duplicate_parameter"}', { status: 400 })))).state).toBe("uncertain");
});

it("enforces founder MFA and origin checks on notification history and retry", async () => {
  for (const [user, code] of [[null, 401], [{ founder: false, mfa: true }, 403], [{ founder: true, mfa: false }, 403]] as const) {
    mocks.identity.mockResolvedValue(user); expect((await handleNotifications(new Request("http://127.0.0.1:4173/api/notifications"))).status).toBe(code);
  }
  mocks.identity.mockResolvedValue({ founder: true, mfa: true });
  expect((await handleNotifications(new Request("http://127.0.0.1:4173/api/notifications", { method: "POST", headers: { origin: "https://attacker.test", "content-type": "application/json" }, body: '{"action":"process"}' }))).status).toBe(403);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("requires the webhook bearer secret and passes only normalized delivery metadata", async () => {
  vi.stubEnv("BREVO_NOTIFICATION_WEBHOOK_SECRET", "a".repeat(40));
  const url = "http://127.0.0.1:4173/api/notifications/webhook";
  expect((await handleNotifications(new Request(url, { method: "POST", body: '{}' }))).status).toBe(401);
  mocks.serviceRpc.mockResolvedValue({ data: { status: "ok" }, error: null });
  const body = { event: "delivered", email: job.email, "message-id": "<id>", ts_event: 123, tags: ["nf-" + job.id], subject: "Do not retain this", private: "Do not retain" };
  expect((await handleNotifications(new Request(url, { method: "POST", headers: { authorization: "Bearer " + "a".repeat(40) }, body: JSON.stringify(body) }))).status).toBe(200);
  expect(mocks.serviceRpc).toHaveBeenCalledWith("notification_service", { p_action: "event", p_body: expect.objectContaining({ state: "delivered", outbox_id: job.id, provider_id: "<id>" }) });
  expect(JSON.stringify(mocks.serviceRpc.mock.calls)).not.toContain("Do not retain");
});

it("leaves a durable leased message for reconciliation when storing the provider acknowledgement fails", async () => {
  vi.stubEnv("NORTHFIELD_NOTIFICATIONS_ENABLED", "1");
  mocks.serviceRpc.mockImplementation(async (_name, args) => args.p_action === "claim" ? { data: { status: "ok", rows: [job] }, error: null } : { data: null, error: new Error("Database unavailable") });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response('{"messageId":"<accepted-id>"}', { status: 201 })));
  await expect(dispatchProjectNotifications()).resolves.toMatchObject({ enabled: true });
  expect(mocks.serviceRpc.mock.calls.filter(([, args]) => args.p_action === "claim")).toHaveLength(1);
});

it("removes email-console history and retry without removing delivery processing", async () => {
 expect((await handleNotifications(new Request("http://127.0.0.1:4173/api/notifications"))).status).toBe(410);
 expect((await handleNotifications(new Request("http://127.0.0.1:4173/api/notifications",{method:"POST",headers:{origin:"http://127.0.0.1:4173","content-type":"application/json"},body:JSON.stringify({action:"retry",id:crypto.randomUUID()})}))).status).toBe(410);
 expect(mocks.rpc).not.toHaveBeenCalled();
 expect((await handleNotifications(new Request("http://127.0.0.1:4173/api/notifications",{method:"POST",headers:{origin:"http://127.0.0.1:4173","content-type":"application/json"},body:JSON.stringify({action:"process"})}))).status).toBe(200);
});
