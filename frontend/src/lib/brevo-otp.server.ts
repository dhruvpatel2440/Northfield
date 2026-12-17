import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { z } from "zod";
import { sendOtpEmail } from "../../supabase/functions/_shared/northfield-email";
import type { ClientProfile } from "./profile-contract";
import { consumeOtpLimit } from "./otp-limits.server";

const cookieName = "northfield-otp";
const challengeSchema = z.strictObject({ email: z.email(), purpose: z.enum(["signup", "recovery"]), tokenType: z.enum(["signup", "recovery"]), expiresAt: z.number() });
type Challenge = z.infer<typeof challengeSchema>;
export const usesBrevoOtp = () => process.env["NORTHFIELD_AUTH_EMAIL_PROVIDER"] === "brevo";
export async function limitOtpVerification(email: string) { await consumeOtpLimit(email, "verify", secret()); }

function secret() {
  const value = process.env["NORTHFIELD_OTP_SECRET"];
  if (!value || value.length < 32) throw new Error("Verification is not configured");
  return value;
}
function cookie(request: Request, value: string, maxAge: number) {
  return serializeCookieHeader(cookieName, value, { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "lax", path: "/api/auth", maxAge });
}
export function setOtpChallenge(request: Request, headers: Headers, challenge: Challenge) {
  const payload = Buffer.from(JSON.stringify(challenge)).toString("base64url");
  const signature = createHmac("sha256", secret()).update(payload).digest("base64url");
  headers.append("Set-Cookie", cookie(request, payload + "." + signature, 600));
}
export function clearOtpChallenge(request: Request, headers: Headers) {
  headers.append("Set-Cookie", cookie(request, "", 0));
}
export function getOtpChallenge(request: Request): Challenge | null {
  const value = parseCookieHeader(request.headers.get("cookie") ?? "").find(item => item.name === cookieName)?.value;
  if (!value || value.length > 2048) return null;
  try {
    const parts = value.split(".");
    if (parts.length !== 2) return null;
    const expected = createHmac("sha256", secret()).update(parts[0]!).digest();
    const received = Buffer.from(parts[1]!, "base64url");
    if (received.length !== expected.length || !timingSafeEqual(expected, received)) return null;
    const challenge = challengeSchema.parse(JSON.parse(Buffer.from(parts[0]!, "base64url").toString("utf8")));
    return challenge.expiresAt > Date.now() ? challenge : null;
  } catch { return null; }
}

export async function issueBrevoOtp(input: { email: string; purpose: "signup" | "recovery"; password?: string; profile?: ClientProfile; resend?: boolean }): Promise<Challenge | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SECRET_KEY"];
  const apiKey = process.env["BREVO_API_KEY"];
  const senderEmail = process.env["BREVO_SENDER_EMAIL"];
  if (!url || !key || !apiKey || !senderEmail || new URL(url).protocol !== "https:") throw new Error("Verification is not configured");
  await consumeOtpLimit(input.email, "send", secret());
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const registration = input.purpose === "signup" && !input.resend;
  const result = registration ? await admin.auth.admin.generateLink({ type: "signup", email: input.email, password: input.password!, options: { data: { ...input.profile, privacy_consent_at: new Date().toISOString() } } }) : await admin.auth.admin.generateLink({ type: "recovery", email: input.email });
  if (result.error) {
    if (!registration && (result.error.status === 404 || result.error.code === "user_not_found")) return null;
    throw new Error("Verification could not be issued. Try signing in or requesting a fresh code.");
  }
  const token = result.data.properties.email_otp;
  await sendOtpEmail({ apiKey, senderEmail, email: input.email, code: token, purpose: input.purpose, eventId: crypto.randomUUID(), ...(input.profile?.full_name ? { name: input.profile.full_name } : {}) });
  return { email: input.email, purpose: input.purpose, tokenType: registration ? "signup" : "recovery", expiresAt: Date.now() + 600_000 };
}

export async function issueRecoveryLink(email: string, next: string | null = null) {
  await consumeOtpLimit(email, "send", secret());
  const endpoint = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SECRET_KEY"];
  const apiKey = process.env["BREVO_API_KEY"], sender = process.env["BREVO_SENDER_EMAIL"];
  const origin = process.env["NORTHFIELD_APP_ORIGIN"];
  if (!endpoint || !key || !apiKey || !sender || !origin) throw new Error("Recovery is not configured");
  const admin = createClient(endpoint, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const result = await admin.auth.admin.generateLink({ type: "recovery", email });
  if (result.error) {
    if (result.error.status === 404 || result.error.code === "user_not_found") return;
    throw new Error("Recovery is unavailable");
  }
  const link = new URL("/api/auth/callback", origin);
  link.searchParams.set("token_hash", result.data.properties.hashed_token);
  link.searchParams.set("type", "recovery");
  if (next) link.searchParams.set("next", next);
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ sender: { name: "Northfield Studio", email: sender }, to: [{ email }],
      subject: "Reset your Northfield password", textContent: "Open this single-use link to reset your password. If you did not request this, ignore this email.\n\n" + link.href,
      tags: ["northfield-auth", "recovery"], headers: { IdempotencyKey: crypto.randomUUID() } }),
    signal: AbortSignal.timeout(8000), redirect: "error",
  });
  if (!response.ok || !(await response.json()).messageId) throw new Error("Recovery delivery unavailable");
}
