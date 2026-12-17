// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ generate: vi.fn(), send: vi.fn(), limit: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { admin: { generateLink: mocks.generate } } }) }));
vi.mock("../../supabase/functions/_shared/northfield-email", () => ({ sendOtpEmail: mocks.send }));
vi.mock("../lib/otp-limits.server", () => ({ consumeOtpLimit: mocks.limit }));
import { issueBrevoOtp, issueRecoveryLink } from "../lib/brevo-otp.server";
beforeEach(() => {
  vi.clearAllMocks();
  for (const [key, value] of Object.entries({ SUPABASE_URL: "https://test.supabase.co", SUPABASE_SECRET_KEY: "test", BREVO_API_KEY: "test", BREVO_SENDER_EMAIL: "studio@example.com", NORTHFIELD_OTP_SECRET: "x".repeat(48) })) vi.stubEnv(key, value);
  mocks.generate.mockResolvedValue({ data: { properties: { email_otp: "123456" } }, error: null });
  mocks.send.mockResolvedValue("message-id");
  mocks.limit.mockResolvedValue(undefined);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
it("creates a signup code with profile metadata and delivers it only through the server", async () => {
  const result = await issueBrevoOtp({ email: "client@example.com", purpose: "signup", password: "Temporary password123", profile: { full_name: "Test Client", business_name: "", city: "Surat", phone: "" } });
  expect(mocks.generate).toHaveBeenCalledWith(expect.objectContaining({ type: "signup", options: { data: expect.objectContaining({ full_name: "Test Client", city: "Surat" }) } }));
  expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ code: "123456", purpose: "signup" }));
  expect(JSON.stringify(result)).not.toContain("123456");
  expect(result?.tokenType).toBe("signup");
});
it("does not claim success when Brevo rejects delivery", async () => {
  mocks.send.mockRejectedValue(new Error("Delivery rejected"));
  await expect(issueBrevoOtp({ email: "client@example.com", purpose: "recovery" })).rejects.toThrow();
});
it("applies durable send limits before generating codes", async () => {
  mocks.limit.mockRejectedValue(new Error("Limited"));
  await expect(issueBrevoOtp({ email: "client@example.com", purpose: "recovery" })).rejects.toThrow("Limited");
  expect(mocks.generate).not.toHaveBeenCalled();
});
it("does not create accounts for unknown recovery addresses", async () => {
  mocks.generate.mockResolvedValue({ data: null, error: { code: "user_not_found", status: 404 } });
  expect(await issueBrevoOtp({ email: "unknown@example.com", purpose: "recovery" })).toBeNull();
  expect(mocks.send).not.toHaveBeenCalled();
  expect(mocks.generate).toHaveBeenCalledWith({ type: "recovery", email: "unknown@example.com" });
});

it("mails a provider-generated recovery link through the fixed application callback", async () => {
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  mocks.generate.mockResolvedValue({ data: { properties: { hashed_token: "synthetic-provider-token-hash" } }, error: null });
  const transport = vi.fn().mockResolvedValue(Response.json({ messageId: "synthetic-message" }));
  vi.stubGlobal("fetch", transport);
  await issueRecoveryLink("client@example.com", "/book");
  expect(mocks.generate).toHaveBeenCalledWith({ type: "recovery", email: "client@example.com" });
  const body = JSON.parse(transport.mock.calls[0]![1].body);
  expect(body.textContent).toContain("https://northfield.test/api/auth/callback?token_hash=synthetic-provider-token-hash&type=recovery&next=%2Fbook");
  expect(body.subject).toBe("Reset your Northfield password");
});
it("keeps unknown recovery addresses generic without sending mail", async () => {
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  mocks.generate.mockResolvedValue({ data: null, error: { status: 404, code: "user_not_found" } });
  const transport = vi.fn();
  vi.stubGlobal("fetch", transport);
  await expect(issueRecoveryLink("unknown@example.com")).resolves.toBeUndefined();
  expect(transport).not.toHaveBeenCalled();
});
