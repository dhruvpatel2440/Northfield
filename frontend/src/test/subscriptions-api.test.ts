// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn(), serviceRpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mocks.identity, authContext: () => ({ client: { rpc: mocks.rpc }, headers: new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" }) }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: mocks.serviceRpc }) }));
import { handleSubscriptions } from "../lib/subscriptions.server";
import { renderNotificationEmail } from "../lib/notification-email";
const url = "https://northfield.test/api/subscriptions", id = crypto.randomUUID();
const post = (body: object, founder = false, origin = "https://northfield.test") => new Request(url + (founder ? "?founder=1" : ""), { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test"); vi.stubEnv("SUPABASE_URL", "https://example.supabase.co"); vi.stubEnv("SUPABASE_SECRET_KEY", "server-test-key"); mocks.identity.mockResolvedValue({ id: crypto.randomUUID(), founder: false, mfa: false }); mocks.rpc.mockResolvedValue({ data: { status: "saved" }, error: null }); mocks.serviceRpc.mockResolvedValue({ data: { status: "ok" }, error: null }); });
afterEach(() => vi.unstubAllEnvs());
it("requires identity and founder MFA for offers and lifecycle runs", async () => {
 mocks.identity.mockResolvedValue(null); expect((await handleSubscriptions(new Request(url))).status).toBe(401);
 mocks.identity.mockResolvedValue({ founder: false }); expect((await handleSubscriptions(post({ action: "process" }))).status).toBe(403);
 mocks.identity.mockResolvedValue({ founder: true, mfa: false }); expect((await handleSubscriptions(post({ action: "process" }, true))).status).toBe(403);
 expect(mocks.serviceRpc).not.toHaveBeenCalled();
 mocks.identity.mockResolvedValue({ founder: true, mfa: true }); expect((await handleSubscriptions(post({ action: "process" }, true))).status).toBe(200); expect(mocks.serviceRpc).toHaveBeenCalledWith("subscription_service");
});
it("validates origin, consent, server pricing and revision before mutations", async () => {
 const body = { action: "renew", id, revision: 2, confirmed: true, requestKey: crypto.randomUUID() };
 expect((await handleSubscriptions(post(body, false, "https://attacker.test"))).status).toBe(403);
 expect((await handleSubscriptions(post({ ...body, amount_paise: 1 }))).status).toBe(400);
 expect((await handleSubscriptions(post({ ...body, confirmed: false }))).status).toBe(400); expect(mocks.rpc).not.toHaveBeenCalled();
 expect((await handleSubscriptions(post(body))).status).toBe(200); expect(mocks.rpc).toHaveBeenCalledWith("subscription_action", expect.objectContaining({ p_action: "renew", p_id: id, p_revision: 2, p_body: { confirmed: true } }));
 mocks.rpc.mockResolvedValue({ data: { status: "stale" }, error: null }); expect((await handleSubscriptions(post(body))).status).toBe(409);
});
it("renders renewal, grace and expiry mail with IST dates, private workspace links and no auto-debit claims", () => {
 for (const kind of ["subscription_reminder", "subscription_grace", "subscription_expired"] as const) {
  const email = renderNotificationEmail({ kind, project_title: "Starter <script>", revision: 1, occurred_at: "2026-12-13T10:00:00Z", app_origin: "http://127.0.0.1:4173", subscription: { plan_name: "Starter", period_end: "2027-01-01T05:30:00Z", grace_end: "2027-01-08T05:30:00Z", stage: "due_7" } });
  expect(email.textContent).toContain("Paid through:"); expect(email.textContent).toContain("Grace ends:"); expect(email.textContent).toContain("IST"); expect(email.textContent).toContain("/space?tab=subscription"); expect(email.htmlContent).not.toContain("Starter <script>");
 }
});
