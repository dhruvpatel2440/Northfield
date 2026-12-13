// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), assurance: vi.fn(), rpc: vi.fn(),
  eq: vi.fn(), signIn: vi.fn(), exchange: vi.fn(), signup: vi.fn(), update: vi.fn(), recover: vi.fn(), resend: vi.fn(),
  factors: vi.fn(), enroll: vi.fn(), unenroll: vi.fn(), verifyMfa: vi.fn(),
}));
vi.mock("@supabase/ssr", () => ({
  parseCookieHeader: () => [],
  serializeCookieHeader: () => "",
  createServerClient: () => ({
    auth: { getUser: mocks.getUser, mfa: { getAuthenticatorAssuranceLevel: mocks.assurance, listFactors: mocks.factors, enroll: mocks.enroll, unenroll: mocks.unenroll, challengeAndVerify: mocks.verifyMfa }, signInWithPassword: mocks.signIn, exchangeCodeForSession: mocks.exchange, signUp: mocks.signup, updateUser: mocks.update, resetPasswordForEmail: mocks.recover, resend: mocks.resend },
    from: () => ({ select: () => ({ eq: mocks.eq }) }),
    rpc: mocks.rpc,
  }),
}));
import { handleAuth } from "../lib/auth.server";
const request = (path: string, init?: RequestInit) => new Request("https://northfield.test/api/auth/" + path, init);
beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "user", email: "test@example.com", email_confirmed_at: "2026-01-01" } }, error: null });
  mocks.eq.mockResolvedValue({ data: [], error: null });
  mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal1" }, error: null });
});
afterEach(() => vi.unstubAllEnvs());
describe("account boundaries", () => {
  const post = (action: string, body: object) => request(action, { method: "POST", headers: { origin: "https://northfield.test", "Content-Type": "application/json" }, body: JSON.stringify(body) });
  it("retries an unfinished Northfield setup using all factors and supplies a manual fallback", async () => {
    mocks.eq.mockResolvedValue({ data: [{ user_id: "user" }], error: null });
    mocks.factors.mockResolvedValue({ data: { totp: [], all: [{ id: "unfinished", factor_type: "totp", status: "unverified", friendly_name: "Northfield Founder" }, { id: "other-setup", factor_type: "totp", status: "unverified", friendly_name: "Other app" }] }, error: null });
    mocks.unenroll.mockResolvedValue({ error: null });
    mocks.enroll.mockResolvedValue({ data: { id: "new-factor", totp: { qr_code: "<svg></svg>", secret: "SYNTHETIC-TEST-KEY" } }, error: null });
    const response = await handleAuth(post("mfa-setup", {}));
    expect(response.status).toBe(200);
    expect(mocks.unenroll).toHaveBeenCalledTimes(1);
    expect(mocks.unenroll).toHaveBeenCalledWith({ factorId: "unfinished" });
    expect(mocks.enroll).toHaveBeenCalledWith({ factorType: "totp", friendlyName: "Northfield Founder", issuer: "Northfield" });
    expect(await response.json()).toMatchObject({ factorId: "new-factor", setupKey: "SYNTHETIC-TEST-KEY" });
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("uses a verified authenticator without replacing it or returning a setup key", async () => {
    mocks.eq.mockResolvedValue({ data: [{ user_id: "user" }], error: null });
    mocks.factors.mockResolvedValue({ data: { totp: [{ id: "verified-factor", status: "verified" }], all: [] }, error: null });
    const response = await handleAuth(post("mfa-setup", {}));
    expect(await response.json()).toEqual({ factorId: "verified-factor" });
    expect(mocks.enroll).not.toHaveBeenCalled();
    expect(mocks.unenroll).not.toHaveBeenCalled();
  });
  it("does not disclose MFA setup to non-founders", async () => {
    expect((await handleAuth(post("mfa-setup", {}))).status).toBe(403);
    expect(mocks.enroll).not.toHaveBeenCalled();
  });
  it("persists registration profile fields in the Auth signup and requests a safe callback", async () => {
    mocks.signup.mockResolvedValue({ data: { session: null }, error: null });
    const response = await handleAuth(post("signup", { email: " CLIENT@example.com ", password: "Long test password 123", consent: true, profile: { full_name: "Client Name", business_name: "Client Studio", phone: "+91 9876543210", city: "Surat" } }));
    expect(response.status).toBe(200);
    expect(mocks.signup).toHaveBeenCalledWith(expect.objectContaining({ email: "client@example.com", options: { emailRedirectTo: "https://northfield.test/api/auth/callback", data: expect.objectContaining({ full_name: "Client Name", business_name: "Client Studio", city: "Surat" }) } }));
  });
  it("rejects registration with no client name or consent", async () => {
    const response = await handleAuth(post("signup", { email: "client@example.com", password: "Long test password 123", profile: { full_name: "" }, consent: false }));
    expect(response.status).toBe(400);
    expect(mocks.signup).not.toHaveBeenCalled();
  });
  it("rejects role fields in editable profile data", async () => {
    const response = await handleAuth(post("profile", { full_name: "Client Name", founder: true }));
    expect(response.status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("does not report a failed recovery email as sent", async () => {
    mocks.recover.mockResolvedValue({ error: { code: "over_email_send_rate_limit", status: 429 } });
    const response = await handleAuth(post("recover", { email: "client@example.com" }));
    expect(response.status).toBe(429);
  });
  it("updates only the authenticated user's profile fields", async () => {
    mocks.update.mockResolvedValue({ data: { user: { user_metadata: { full_name: "Updated Name", city: "Surat" } } }, error: null });
    const response = await handleAuth(post("profile", { full_name: "Updated Name", city: "Surat" }));
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ data: { full_name: "Updated Name", business_name: "", phone: "", city: "Surat" } });
  });
  it("rejects a missing callback code without redirecting to user supplied destinations", async () => {
    const response = await handleAuth(request("callback?next=https://attacker.test"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/login?verification=failed");
    expect(mocks.exchange).not.toHaveBeenCalled();
  });
  it("routes a verified recovery exchange to password recovery", async () => {
    mocks.exchange.mockResolvedValue({ data: { redirectType: "recovery" }, error: null });
    const response = await handleAuth(request("callback?code=test-code"));
    expect(response.headers.get("location")).toBe("/login?reset=1");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });
  it("rejects expired or replayed callback codes", async () => {
    mocks.exchange.mockResolvedValue({ data: {}, error: { message: "expired" } });
    const response = await handleAuth(request("callback?code=expired-code"));
    expect(response.headers.get("location")).toBe("/login?verification=failed");
  });
  it("fails closed when the provider is unconfigured", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    expect((await handleAuth(request("session"))).status).toBe(503);
  });
  it("rejects an unverified account", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user" } }, error: null });
    expect((await handleAuth(request("session"))).status).toBe(401);
  });
  it("rejects cross-site login before sending credentials", async () => {
    const response = await handleAuth(request("login", { method: "POST", headers: { origin: "https://attacker.test", "Content-Type": "application/json" }, body: "{}" }));
    expect(response.status).toBe(403);
    expect(mocks.signIn).not.toHaveBeenCalled();
  });
  it("denies founder reads to a buyer", async () => {
    expect((await handleAuth(request("intake"))).status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("requires MFA even for a database assigned founder", async () => {
    mocks.eq.mockResolvedValue({ data: [{ user_id: "user" }], error: null });
    expect((await handleAuth(request("intake"))).status).toBe(403);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("allows a verified founder with MFA to read intake", async () => {
    mocks.eq.mockResolvedValue({ data: [{ user_id: "user" }], error: null });
    mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal2" }, error: null });
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    const response = await handleAuth(request("intake"));
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("founder_intake", {});
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });
});
