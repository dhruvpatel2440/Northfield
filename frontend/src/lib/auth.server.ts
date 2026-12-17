import { recordAuthActivity } from "./auth-activity.server";
import { safeAuthDestination } from "./auth-destination";
import { recoveryCookie, recoveryNonce } from "./recovery.server";
import { createServerClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { z } from "zod";
import { profileSchema, readProfile } from "./profile-contract";
import { issueRecoveryLink, clearOtpChallenge, getOtpChallenge, issueBrevoOtp, limitOtpVerification, setOtpChallenge, usesBrevoOtp } from "./brevo-otp.server";
import { OtpLimitError } from "./otp-limits.server";
import { founderClient, localFounderMfaBypass } from "./local-founder.server";

export function authContext(request: Request) {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key || new URL(url).protocol !== "https:") throw new Error("Authentication is not configured");
  const cookies = parseCookieHeader(request.headers.get("cookie") ?? "");
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie", "X-Content-Type-Options": "nosniff" });
  const secure = new URL(request.url).protocol === "https:";
  const client = createServerClient(url, key, {
    cookieOptions: { httpOnly: true, secure, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => cookies.map(({ name, value }) => ({ name, value: value ?? "" })),
      setAll: (updates) => {
        for (const { name, value, options } of updates) {
          const existing = cookies.find(cookie => cookie.name === name);
          if (existing) existing.value = value;
          else cookies.push({ name, value });
          headers.append("Set-Cookie", serializeCookieHeader(name, value, { ...options, httpOnly: true, secure, sameSite: "lax", path: "/" }));
        }
      },
    },
  });
  return { client, headers, request };
}

export async function identity(context: ReturnType<typeof authContext>) {
  const { data: { user }, error } = await context.client.auth.getUser();
  if (error || !user || !user.email_confirmed_at) return null;
  const [admin, memberships, assurance] = await Promise.all([
    context.client.from("founder_admins").select("user_id").eq("user_id", user.id),
    context.client.from("memberships").select("organization_id,role,organizations(id,name)").eq("user_id", user.id),
    context.client.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  if (admin.error || memberships.error || assurance.error) throw new Error("Access could not be verified");
  return { id: user.id, email: user.email, profile: readProfile(user.user_metadata), founder: admin.data.length > 0, mfa: assurance.data.currentLevel === "aal2", localMfaBypass: admin.data.length > 0 && localFounderMfaBypass(context.request), memberships: memberships.data };
}

const credentials = z.object({ email: z.string().trim().toLowerCase().max(160).pipe(z.email()), password: z.string().min(1).max(128) });
function authMessage(code: string | undefined, status: number | undefined) {
  if (status === 429) return "Too many attempts. Please wait a few minutes before trying again.";
  if (code === "email_not_confirmed") return "Verify your email before signing in. You can resend the confirmation email below.";
  if (code === "invalid_credentials") return "The email or password is incorrect. Try again or recover your account.";
  if (code === "user_already_exists") return "Try signing in or recovering your account with this email.";
  if (code === "weak_password") return "Choose a stronger password with at least 12 characters.";
  if (code === "email_address_not_authorized" || code === "over_email_send_rate_limit") return "Email delivery is restricted by the studio’s mail provider. Please contact the studio or try again later.";
  return "Account access failed. Please check your details and try again.";
}
async function handleAuthCore(request: Request, audit: { actor: string | null }) {
  let context: ReturnType<typeof authContext>;
  try { context = authContext(request); } catch {
    return Response.json({ message: "Account access is awaiting the studio’s authentication connection." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  const { client, headers } = context;
  const reply = (body: object, status = 200) => Response.json(body, { status, headers });
  try {
    const action = new URL(request.url).pathname.split("/").pop();
    if (action === "profile" && request.method === "GET") {
      const result = await client.auth.getUser();
      if (result.error || !result.data.user?.email_confirmed_at) return reply({ message: "Please sign in." }, 401);
      return reply({ email: result.data.user.email, verified: true, profile: readProfile(result.data.user.user_metadata) });
    }
    const query = new URL(request.url).searchParams;
    const next = safeAuthDestination(query.get("next"));
    async function destination() {
      const user = await identity(context);
      if (!user) return "/login";
      audit.actor = user.id;
      if (user.founder) return user.mfa || user.localMfaBypass ? "/console" : "/login?mfa=1" + (next ? "&next=" + encodeURIComponent(next) : "");
      const workspace = await client.rpc("account_workspace");
      if (workspace.error) throw workspace.error;
      if (!profileSchema.safeParse(user.profile).success) return "/space?tab=profile";
      return next ?? "/space";
    }
    if (action === "callback" && request.method === "GET") {
      headers.set("Referrer-Policy", "no-referrer");
      const code = new URL(request.url).searchParams.get("code");
      const tokenHash = query.get("token_hash");
      const recoveryLink = query.get("type") === "recovery" && !!tokenHash && /^[a-zA-Z0-9_-]{16,2048}$/.test(tokenHash);
      if ((!code || code.length > 2048) && !recoveryLink) {
        headers.set("Location", "/login?verification=failed");
        return new Response(null, { status: 303, headers });
      }
      const result = recoveryLink ? await client.auth.verifyOtp({ token_hash: tokenHash!, type: "recovery" }) : await client.auth.exchangeCodeForSession(code!);
      const recovery = recoveryLink || "redirectType" in result.data && result.data.redirectType === "recovery";
      if (!result.error && recovery) {
        const account = await client.auth.getUser();
        if (!account.data.user) throw new Error("Recovery session missing");
        audit.actor = account.data.user.id;
      recoveryCookie(request, headers, account.data.user.id);
      }
      headers.set("Location", result.error ? "/login?verification=failed" : recovery ? "/login?reset=1" + (next ? "&next=" + encodeURIComponent(next) : "") : await destination());
      return new Response(null, { status: 303, headers });
    }
    if (action === "intake" && request.method === "GET") {
      const user = await identity(context);
      if (!user) return reply({ message: "Please sign in." }, 401);
      if (!user.founder || (!user.mfa && !user.localMfaBypass)) return reply({ message: "Founder verification required." }, 403);
      const result = await founderClient(request, user, client).rpc("founder_intake");
      if (result.error) throw result.error;
      return reply({ rows: result.data });
    }
    if (action === "session" && request.method === "GET") {
      const user = await identity(context);
      return user ? reply(user) : reply({ message: "Please sign in." }, 401);
    }
    if (request.method !== "POST") return reply({ message: "Use POST." }, 405);
    const origin = process.env["NORTHFIELD_APP_ORIGIN"] ?? new URL(request.url).origin;
    if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open the account page directly." }, 403);
    if (!request.headers.get("content-type")?.startsWith("application/json")) return reply({ message: "Use JSON." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing details." }, 400);
    let text = "";
    let size = 0;
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 8192) return reply({ message: "Details are too large." }, 413);
        text += decoder.decode(part.value, { stream: true });
      }
    } finally { await reader.cancel(); reader.releaseLock(); }
    const body: unknown = JSON.parse(text + decoder.decode());
    if (action === "logout") {
      try { const account = await client.auth.getUser(); if (!account.error) audit.actor = account.data.user?.id ?? null; } catch { /* Sign-out still proceeds. */ }
      recoveryCookie(request, headers, null);
      const { error } = await client.auth.signOut();
      if (error) return reply({ message: "Sign out failed. Please retry." }, 503);
      return reply({ ok: true });
    }
    if (action === "login" || action === "signup") {
      const value = credentials.parse(body);
      if (action === "signup" && value.password.length < 12) return reply({ message: "Use at least 12 characters." }, 400);
      const registration = action === "signup" ? z.object({ profile: profileSchema, consent: z.literal(true), confirmPassword: z.string() }).refine(input => input.confirmPassword === value.password, "The passwords do not match.").parse(body) : undefined;
      if (registration && usesBrevoOtp()) {
        try {
          const challenge = await issueBrevoOtp({ email: value.email, purpose: "signup", password: value.password, profile: registration.profile });
          if (challenge) setOtpChallenge(request, headers, challenge);
          return reply({ message: "Check your email for your Northfield verification code. It expires in 10 minutes." });
        } catch (error) { return reply({ message: error instanceof OtpLimitError ? error.message : "We couldn’t send your verification code. Please retry or sign in if you already have an account." }, error instanceof OtpLimitError ? 429 : 503); }
      }
      const result = action === "login" ? await client.auth.signInWithPassword(value) : await client.auth.signUp({ ...value, options: { data: { ...registration!.profile, privacy_consent_at: new Date().toISOString() }, emailRedirectTo: origin + "/api/auth/callback" + (next ? "?next=" + encodeURIComponent(next) : "") } });
      if (result.error) return reply({ message: authMessage(result.error.code, result.error.status) }, result.error.status === 429 ? 429 : 400);
      if (action === "signup" && result.data.session) { await client.auth.signOut(); return reply({ message: "Verify your email before signing in." }, 403); }
      if (action === "signup") return reply({ message: "Open the verification link in your email in this browser. If your email contains a code, you can enter it below." });
      const user = await identity(context);
      if (!user) return reply({ message: "Verify your email before signing in." }, 403);
      return reply({ destination: await destination() });
    }
    if (action === "verify") {
      const value = z.object({ email: z.email(), token: z.string().regex(/^\d{6,8}$/), type: z.enum(["signup", "recovery"]) }).parse(body);
      const challenge = usesBrevoOtp() ? getOtpChallenge(request) : null;
      if (usesBrevoOtp() && (!challenge || challenge.email !== value.email.trim().toLowerCase() || challenge.purpose !== value.type)) return reply({ message: "Request a fresh verification code in this browser." }, 400);
      if (challenge) {
        try { await limitOtpVerification(challenge.email); }
        catch (error) { if (error instanceof OtpLimitError) return reply({ message: error.message }, 429); throw error; }
      }
      const { error } = await client.auth.verifyOtp({ ...value, type: challenge?.tokenType ?? value.type });
      if (!error && challenge) clearOtpChallenge(request, headers);
      if (error) return reply({ message: "The code is invalid or expired." }, 400);
      if (value.type === "recovery") {
        const account = await client.auth.getUser();
        if (!account.data.user) return reply({ message: "Request a fresh recovery link." }, 400);
        audit.actor = account.data.user.id;
      recoveryCookie(request, headers, account.data.user.id);
      }
      return reply({ destination: value.type === "recovery" ? "/login?reset=1" : await destination() });
    }
    if (action === "recover") {
      const value = z.object({ email: z.email().max(160) }).parse(body);
      if (usesBrevoOtp()) {
        try {
          await issueRecoveryLink(value.email.trim().toLowerCase(), next);
          return reply({ message: "If the account exists, check your email for a single-use password reset link.", recoveryLink: true });
        } catch (error) { return reply({ message: error instanceof OtpLimitError ? error.message : "We couldn’t send a reset code. Please retry later." }, error instanceof OtpLimitError ? 429 : 503); }
      }
      const result = await client.auth.resetPasswordForEmail(value.email, { redirectTo: origin + "/api/auth/callback" + (next ? "?next=" + encodeURIComponent(next) : "") });
      if (result.error) return reply({ message: authMessage(result.error.code, result.error.status) }, result.error.status === 429 ? 429 : 400);
      return reply({ message: "If the account exists, open the recovery link in your email in this browser." });
    }
    if (action === "resend") {
      const value = z.object({ email: z.string().trim().toLowerCase().max(160).pipe(z.email()) }).parse(body);
      if (usesBrevoOtp()) {
        try {
          const challenge = await issueBrevoOtp({ email: value.email, purpose: "signup", resend: true });
          if (challenge) setOtpChallenge(request, headers, challenge);
          return reply({ message: "If this account needs verification, a fresh code has been requested. Use the latest code." });
        } catch (error) { return reply({ message: error instanceof OtpLimitError ? error.message : "We couldn’t send a fresh code. Please retry later." }, error instanceof OtpLimitError ? 429 : 503); }
      }
      const result = await client.auth.resend({ type: "signup", email: value.email, options: { emailRedirectTo: origin + "/api/auth/callback" + (next ? "?next=" + encodeURIComponent(next) : "") } });
      if (result.error) return reply({ message: authMessage(result.error.code, result.error.status) }, result.error.status === 429 ? 429 : 400);
      return reply({ message: "If this account needs verification, a fresh confirmation email has been requested." });
    }
    if (action === "profile") {
      const account = await client.auth.getUser();
      if (account.error || !account.data.user?.email_confirmed_at) return reply({ message: "Please sign in." }, 401);
      const profile = profileSchema.parse(body);
      const result = await client.auth.updateUser({ data: profile });
      if (result.error) return reply({ message: "Your profile could not be saved. Please retry." }, 503);
      return reply({ profile: readProfile(result.data.user.user_metadata), message: "Profile saved." });
    }
    const user = await identity(context);
    if (!user) return reply({ message: "Please sign in." }, 401);
    audit.actor = user.id;
    if (action === "password") {
      const value = z.object({ password: z.string().min(12).max(128), confirmPassword: z.string() }).refine(value => value.password === value.confirmPassword, "The passwords do not match.").parse(body);
      const nonce = recoveryNonce(request, user.id);
      if (!nonce) return reply({ message: "Request a fresh recovery link." }, 403);
      const consumed = await client.rpc("consume_recovery", { p_nonce: nonce });
      if (consumed.error || consumed.data !== true) return reply({ message: "Request a fresh recovery link." }, 403);
      recoveryCookie(request, headers, null);
      const { error } = await client.auth.updateUser({ password: value.password });
      if (error) return reply({ message: "Password update failed. Request a fresh recovery code." }, 400);
      const signedOut = await client.auth.signOut({ scope: "global" });
      if (signedOut.error) return reply({ message: "Password changed. Session sign-out could not be confirmed. Please sign out and sign in again." }, 503);
      return reply({ destination: "/login" + (next ? "?next=" + encodeURIComponent(next) : "") });
    }
    if (!user.founder) return reply({ message: "Access denied." }, 403);
    if (action === "mfa-setup") {
      const factors = await client.auth.mfa.listFactors();
      if (factors.error) throw factors.error;
      const existing = factors.data.totp.find(factor => factor.status === "verified");
      if (existing) return reply({ factorId: existing.id });
      for (const factor of factors.data.all.filter(factor => factor.factor_type === "totp" && factor.status === "unverified" && factor.friendly_name === "Northfield Founder")) {
        const removed = await client.auth.mfa.unenroll({ factorId: factor.id });
        if (removed.error) throw removed.error;
      }
      const result = await client.auth.mfa.enroll({ factorType: "totp", friendlyName: "Northfield Founder", issuer: "Northfield" });
      if (result.error) throw result.error;
      return reply({ factorId: result.data.id, qr: result.data.totp.qr_code, setupKey: result.data.totp.secret, message: "Add Northfield to your authenticator app, then enter its current six-digit code." });
    }
    if (action === "mfa") {
      const value = z.object({ factorId: z.uuid(), code: z.string().regex(/^\d{6}$/) }).parse(body);
      const result = await client.auth.mfa.challengeAndVerify(value);
      return result.error ? reply({ message: "Check your authenticator code." }, 400) : reply({ destination: next ?? "/console" });
    }
    return reply({ message: "Unknown action." }, 404);
  } catch (error) {
    return reply({ message: error instanceof z.ZodError ? error.issues[0]?.message ?? "Check the account details." : error instanceof SyntaxError ? "Check the account details." : "Account access is temporarily unavailable." }, error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 503);
  }
}

export async function handleAuth(request: Request) {
  const audit: { actor: string | null } = { actor: null };
  const response = await handleAuthCore(request, audit);
  const action = new URL(request.url).pathname.split("/").pop() ?? "";
  if ((request.method === "POST" || (action === "callback" && request.method === "GET")) && ["login", "signup", "verify", "callback", "recover", "resend", "password", "logout", "mfa", "mfa-setup"].includes(action)) {
    const result = response.status >= 500 ? "error" : response.status >= 400 || response.headers.get("Location")?.includes("verification=failed") ? "rejected" : "accepted";
    let state: "saved" | "unavailable" = "unavailable";
    try { state = await recordAuthActivity({ action, result, actor: result === "accepted" ? audit.actor : null, correlation: crypto.randomUUID() }); } catch { /* The authentication outcome remains authoritative. */ }
    response.headers.set("X-Northfield-Activity", state);
  }
  return response;
}
