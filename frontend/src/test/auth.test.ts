import { recordAuthActivity } from "../lib/auth-activity.server";
// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  getUser: vi.fn(), assurance: vi.fn(), rpc: vi.fn(),
  verifyOtp: vi.fn(), signOut: vi.fn(), eq: vi.fn(), signIn: vi.fn(), exchange: vi.fn(), signup: vi.fn(), update: vi.fn(), recover: vi.fn(), resend: vi.fn(),
  emailSend: vi.fn(), emailVerify: vi.fn(), factors: vi.fn(), enroll: vi.fn(), unenroll: vi.fn(), verifyMfa: vi.fn(),
}));
vi.mock("@supabase/ssr", async importOriginal => ({
  ...await importOriginal<typeof import("@supabase/ssr")>(),
  createServerClient: () => ({
    auth: { verifyOtp: mocks.verifyOtp, signOut: mocks.signOut, getUser: mocks.getUser, mfa: { getAuthenticatorAssuranceLevel: mocks.assurance, listFactors: mocks.factors, enroll: mocks.enroll, unenroll: mocks.unenroll, challengeAndVerify: mocks.verifyMfa }, signInWithPassword: mocks.signIn, exchangeCodeForSession: mocks.exchange, signUp: mocks.signup, updateUser: mocks.update, resetPasswordForEmail: mocks.recover, resend: mocks.resend },
    from: () => ({ select: () => ({ eq: mocks.eq }) }),
    rpc: mocks.rpc,
  }),
}));
vi.mock("../lib/founder-email.server", async importOriginal => ({
 ...await importOriginal<typeof import("../lib/founder-email.server")>(), issueFounderEmailCode:mocks.emailSend, verifyFounderEmailCode:mocks.emailVerify,
}));
import { recoveryCookie } from "../lib/recovery.server";
vi.mock("../lib/auth-activity.server", () => ({ recordAuthActivity: vi.fn().mockResolvedValue("saved") }));
import { handleAuth } from "../lib/auth.server";
const request = (path: string, init?: RequestInit) => new Request("https://northfield.test/api/auth/" + path, init);
beforeEach(() => {
  vi.stubEnv("SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key");
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  vi.clearAllMocks();
  mocks.rpc.mockResolvedValue({data:false,error:null});
  mocks.emailSend.mockResolvedValue({sent:true,emailHint:"t***@example.com"});
  mocks.emailVerify.mockResolvedValue(undefined);
  vi.stubEnv("NORTHFIELD_OTP_SECRET", "x".repeat(48));
  mocks.getUser.mockResolvedValue({ data: { user: { id: "user", email: "test@example.com", email_confirmed_at: "2026-01-01" } }, error: null });
  mocks.eq.mockResolvedValue({ data: [], error: null });
  mocks.assurance.mockResolvedValue({ data: { currentLevel: "aal1" }, error: null });
});
afterEach(() => vi.unstubAllEnvs());
describe("account boundaries", () => {
  const post = (action: string, body: object) => request(action, { method: "POST", headers: { origin: "https://northfield.test", "Content-Type": "application/json" }, body: JSON.stringify(body) });
  it("sends a founder-only email code without enrolling or exposing authenticator factors", async () => {
    mocks.eq.mockResolvedValue({data:[{user_id:"user"}],error:null});
    const response=await handleAuth(post("mfa-send",{email:"attacker@example.com"}));
    expect(response.status).toBe(200);expect(await response.json()).toEqual({sent:true,emailHint:"t***@example.com"});
    expect(mocks.emailSend).toHaveBeenCalledWith(expect.anything(),expect.any(Request),expect.any(Headers),expect.objectContaining({email:"test@example.com",founder:true}));
    expect(mocks.enroll).not.toHaveBeenCalled();expect(mocks.unenroll).not.toHaveBeenCalled();
    expect(recordAuthActivity).toHaveBeenCalledWith(expect.objectContaining({action:"mfa-setup",actor:"user",result:"accepted"}));
  });
  it("keeps already verified native sessions without enrolling or replacing a factor", async () => {
    mocks.eq.mockResolvedValue({data:[{user_id:"user"}],error:null});mocks.assurance.mockResolvedValue({data:{currentLevel:"aal2"},error:null});
    expect(await (await handleAuth(post("mfa-send",{}))).json()).toEqual({destination:"/console"});expect(mocks.emailSend).not.toHaveBeenCalled();expect(mocks.enroll).not.toHaveBeenCalled();
  });
  it("denies Console verification unless the session-scoped database email proof is present", async () => {
    mocks.eq.mockResolvedValue({data:[{user_id:"user"}],error:null});
    expect((await handleAuth(post("mfa",{code:"12345678"}))).status).toBe(403);
    mocks.rpc.mockImplementation(async (name:string)=>({data:name==="founder_email_verified",error:null}));
    expect((await handleAuth(post("mfa",{code:"12345678"}))).status).toBe(200);
  });
  it("does not disclose MFA setup to non-founders", async () => {
    expect((await handleAuth(post("mfa-setup", {}))).status).toBe(403);
    expect(mocks.enroll).not.toHaveBeenCalled();
  });
  it("persists registration profile fields in the Auth signup and requests a safe callback", async () => {
    mocks.signup.mockResolvedValue({ data: { session: null }, error: null });
    const response = await handleAuth(post("signup", { email: " CLIENT@example.com ", password: "Long test password 123", confirmPassword: "Long test password 123", consent: true, profile: { full_name: "Client Name", business_name: "Client Studio", phone: "+91 9876543210", city: "Surat" } }));
    expect(response.status).toBe(200);
    expect(mocks.signup).toHaveBeenCalledWith(expect.objectContaining({ email: "client@example.com", options: { emailRedirectTo: "https://northfield.test/api/auth/callback", data: expect.objectContaining({ full_name: "Client Name", business_name: "Client Studio", city: "Surat" }) } }));
  });
  it("rejects registration with no client name or consent", async () => {
    const response = await handleAuth(post("signup", { email: "client@example.com", password: "Long test password 123", confirmPassword: "Long test password 123", profile: { full_name: "" }, consent: false }));
    expect(response.status).toBe(400);
    expect(mocks.signup).not.toHaveBeenCalled();
  });
  it("rejects missing business, phone and password confirmation through direct signup", async () => {
    const base = { email: "client@example.com", password: "Long test password 123", confirmPassword: "Long test password 123", consent: true, profile: { full_name: "Client", business_name: "Studio", phone: "+919876543210" } };
    for (const profile of [{ ...base.profile, business_name: " " }, { ...base.profile, phone: "" }]) {
      expect((await handleAuth(post("signup", { ...base, profile }))).status).toBe(400);
    }
    expect((await handleAuth(post("signup", { ...base, confirmPassword: "wrong" }))).status).toBe(400);
    expect(mocks.signup).not.toHaveBeenCalled();
  });
  it("denies password mutation from ordinary sessions", async () => {
    expect((await handleAuth(post("password", { password: "Long test password 123", confirmPassword: "Long test password 123" }))).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("consumes a valid recovery context before changing the password and globally signs out", async () => {
    const headers = new Headers();
    recoveryCookie(post("password", {}), headers, "user");
    const req = post("password", { password: "Long test password 123", confirmPassword: "Long test password 123" });
    req.headers.set("cookie", headers.get("set-cookie")!.split(";")[0]!);
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    mocks.update.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    expect((await handleAuth(req)).status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("consume_recovery", { p_nonce: expect.any(String) });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "global" });
  });
  it("rejects expired or forged recovery token hashes through the provider", async () => {
    mocks.verifyOtp.mockResolvedValue({ data: {}, error: { message: "expired" } });
    const response = await handleAuth(request("callback?type=recovery&token_hash=" + "a".repeat(64)));
    expect(response.headers.get("location")).toBe("/login?verification=failed");
    expect(response.headers.get("set-cookie") ?? "").not.toContain("northfield-recovery");
  });
  it("rejects wrong or expired signup OTP without onboarding", async () => {
    mocks.verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    expect((await handleAuth(post("verify", { email: "client@example.com", token: "123456", type: "signup" }))).status).toBe(400);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("routes verified signup through trusted onboarding and an allowed destination", async () => {
    mocks.verifyOtp.mockResolvedValue({ error: null });
    mocks.getUser.mockResolvedValue({ data: { user: { id: "user", email_confirmed_at: "2026-01-01", user_metadata: { full_name: "Client", business_name: "Studio", phone: "+919876543210" } } }, error: null });
    mocks.rpc.mockResolvedValue({ data: { status: "ready", organization: "trusted" }, error: null });
    const req = post("verify?next=%2Fbook", { email: "client@example.com", token: "123456", type: "signup" });
    expect(await (await handleAuth(req)).json()).toEqual({ destination: "/book" });
    expect(mocks.rpc).toHaveBeenCalledWith("account_workspace");
  });
  it("preserves a validated workspace action after OTP verification",async()=>{
    mocks.verifyOtp.mockResolvedValue({error:null});
    mocks.getUser.mockResolvedValue({data:{user:{id:"user",email_confirmed_at:"2026-01-01",user_metadata:{full_name:"Client",business_name:"Studio",phone:"+919876543210"}}},error:null});
    mocks.rpc.mockResolvedValue({data:{status:"ready",organization:"trusted"},error:null});
    const destination="/space?tab=projects&action=brief&service=web&plan=growth";
    expect(await (await handleAuth(post("verify?next="+encodeURIComponent(destination),{email:"client@example.com",token:"123456",type:"signup"}))).json()).toEqual({destination});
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
    const response = await handleAuth(post("profile", { full_name: "Updated Name", business_name: "Studio", phone: "+91 9876543210", city: "Surat" }));
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith({ data: { full_name: "Updated Name", business_name: "Studio", phone: "+919876543210", city: "Surat" } });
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
    expect(mocks.rpc).toHaveBeenCalledWith("founder_email_verified");
    expect(mocks.rpc).not.toHaveBeenCalledWith("founder_intake",expect.anything());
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

it("records redacted login endpoint outcomes and keeps auth successful if logging fails",async()=>{
 const id=crypto.randomUUID();mocks.getUser.mockResolvedValue({data:{user:{id,email:'private@example.invalid',email_confirmed_at:'2026-01-01'}},error:null});mocks.eq.mockResolvedValue({data:[],error:null});mocks.rpc.mockResolvedValue({data:{status:'ready'},error:null});mocks.signIn.mockResolvedValue({data:{},error:null});
 const input=()=>request('login',{method:'POST',headers:{origin:'https://northfield.test','Content-Type':'application/json'},body:JSON.stringify({email:'private@example.invalid',password:'PRIVATE-PASSWORD-12345'})});
 const response=await handleAuth(input());expect(response.status).toBe(200);expect(recordAuthActivity).toHaveBeenCalledWith({action:'login',result:'accepted',actor:id,correlation:expect.any(String)});expect(JSON.stringify(vi.mocked(recordAuthActivity).mock.calls)).not.toMatch(/PRIVATE-PASSWORD|private@example/);
 vi.mocked(recordAuthActivity).mockRejectedValueOnce(new Error('audit outage'));const success=await handleAuth(input());expect(success.status).toBe(200);expect(success.headers.get('X-Northfield-Activity')).toBe('unavailable');
});
it("redacts identities from rejected login outcomes",async()=>{
 mocks.signIn.mockResolvedValue({data:{},error:{status:400,code:'invalid_credentials'}});await handleAuth(request('login',{method:'POST',headers:{origin:'https://northfield.test','Content-Type':'application/json'},body:JSON.stringify({email:'private@example.invalid',password:'PRIVATE-INVALID-PASSWORD'})}));expect(recordAuthActivity).toHaveBeenCalledWith(expect.objectContaining({action:'login',result:'rejected',actor:null}));
});
