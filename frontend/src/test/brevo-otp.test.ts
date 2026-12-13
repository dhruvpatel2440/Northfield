// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { renderOtpEmail, sendOtpEmail } from "../../supabase/functions/_shared/northfield-email";
import { getOtpChallenge, setOtpChallenge } from "../lib/brevo-otp.server";

afterEach(() => vi.unstubAllEnvs());
it("escapes profile details and includes a text alternative without remote assets", () => {
  const mail = renderOtpEmail("123456", "signup", "<img src=x>");
  expect(mail.htmlContent).toContain("&lt;img src=x&gt;");
  expect(mail.htmlContent).not.toContain("<img");
  expect(mail.textContent).toContain("123456");
  expect(() => renderOtpEmail("<script>", "signup")).toThrow();
});
it("requires the delivery provider to acknowledge the request", async () => {
  const input = { apiKey: "test", senderEmail: "studio@example.com", email: "client@example.com", code: "123456", purpose: "recovery" as const, eventId: "test-id" };
  const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ messageId: "id" }, { status: 201 }));
  expect(await sendOtpEmail(input, transport)).toBe("id");
  const body = JSON.parse(transport.mock.calls[0]![1]!.body as string);
  expect(body.headers.IdempotencyKey).toBe("test-id");
  expect(body.subject).toContain("Reset");
  transport.mockResolvedValue(Response.json({ message: "rejected" }, { status: 403 }));
  await expect(sendOtpEmail(input, transport)).rejects.toThrow("403");
});
it("accepts only signed, unexpired browser challenges", () => {
  vi.stubEnv("NORTHFIELD_OTP_SECRET", "a".repeat(48));
  const request = new Request("https://northfield.test/api/auth/signup");
  const headers = new Headers();
  const challenge = { email: "client@example.com", purpose: "signup" as const, tokenType: "signup" as const, expiresAt: Date.now() + 600_000 };
  setOtpChallenge(request, headers, challenge);
  const cookie = headers.get("set-cookie")!.split(";")[0]!;
  expect(headers.get("set-cookie")).toMatch(/HttpOnly/i);
  expect(getOtpChallenge(new Request(request, { headers: { cookie } }))).toEqual(challenge);
  expect(getOtpChallenge(new Request(request, { headers: { cookie: cookie + "tampered" } }))).toBeNull();
  const expired = new Headers();
  setOtpChallenge(request, expired, { ...challenge, expiresAt: Date.now() - 1 });
  expect(getOtpChallenge(new Request(request, { headers: { cookie: expired.get("set-cookie")!.split(";")[0]! } }))).toBeNull();
});
