import { createHmac, timingSafeEqual } from "node:crypto";
import { parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
const name = "northfield-recovery";
function secret() {
 const value = process.env["NORTHFIELD_OTP_SECRET"];
 if (!value || value.length < 32) throw new Error("Recovery is not configured");
 return value;
}
export function recoveryCookie(request: Request, headers: Headers, user: string | null) {
 const payload = user ? Buffer.from(JSON.stringify({ user, nonce: crypto.randomUUID(), expires: Date.now() + 600000 })).toString("base64url") : "";
 const value = user ? payload + "." + createHmac("sha256", secret()).update(payload).digest("base64url") : "";
 headers.append("Set-Cookie", serializeCookieHeader(name, value, { httpOnly: true, secure: new URL(request.url).protocol === "https:", sameSite: "strict", path: "/api/auth", maxAge: user ? 600 : 0 }));
}
export function recoveryNonce(request: Request, user: string): string | null {
 try {
  const value = parseCookieHeader(request.headers.get("cookie") ?? "").find(item => item.name === name)?.value ?? "";
  const [payload, signature] = value.split(".");
  if (!payload || !signature || value.length > 2048) return null;
  const expected = createHmac("sha256", secret()).update(payload).digest();
  const actual = Buffer.from(signature, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const data = JSON.parse(Buffer.from(payload, "base64url").toString());
  return data.user === user && data.expires > Date.now() && typeof data.nonce === "string" ? data.nonce : null;
 } catch { return null; }
}
