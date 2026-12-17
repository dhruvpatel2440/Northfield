import { observeActionAccount } from "@/lib/action-drafts";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff } from "lucide-react";
import { pageMeta, primaryAction, secondaryAction } from "@/components/site/Content";
import { PageIntro } from "@/components/site/PageIntro";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { ProfileFields } from "@/components/app/ClientProfileForm";
import { safeAuthDestination } from "@/lib/auth-destination";
import { profileSchema } from "@/lib/profile-contract";

export const Route = createFileRoute("/login")({
  head: () => pageMeta("Account access", "Secure access to Northfield Client Space and Founder Console.", { private: true }),
  component: AccountPage,
});
type Mode = "login" | "signup" | "recover" | "verify" | "password" | "mfa";

export function AccountPage({ initialMode = "login" }: { initialMode?: Mode }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [recovery, setRecovery] = useState(false);
  const [email, setEmail] = useState("");
  const [factorId, setFactorId] = useState("");
  const [qr, setQr] = useState("");
  const [setupKey, setSetupKey] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    if (query.has("mfa")) {
      setMode("mfa");
      void fetch("/api/auth/session", { cache: "no-store" }).then(async response => { if (!response.ok) return; const user = await response.json(); if (user.founder && user.localMfaBypass) window.location.replace(safeAuthDestination(query.get("next")) ?? "/console"); }).catch(() => {});
    }
    else if (query.has("reset")) setMode("password");
    else if (query.get("mode") === "recover") setMode("recover");
    else if (query.get("mode") === "signup") setMode("signup");
    if (query.get("verification") === "failed") setMessage("This email link could not be verified. Open it in the browser where you requested it, or request a fresh link.");
  }, []);
  async function send(action: string, payload: object) {
    const response = await fetch("/api/auth/" + action + (safeAuthDestination(new URLSearchParams(window.location.search).get("next")) ? "?next=" + encodeURIComponent(new URLSearchParams(window.location.search).get("next")!) : ""), {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const result = await response.json();
    return { response, result };
  }
  async function resend() {
    if (!email.trim()) { setMessage("Enter your email address first."); return; }
    setPending(true); setMessage("");
    try { const { response, result } = await send(recovery && mode === "verify" ? "recover" : "resend", { email }); setMessage(result.message); if (response.ok) { if (mode !== "verify") setRecovery(false); setMode("verify"); } }
    catch { setMessage("Couldn’t reach account access. Please retry."); }
    finally { setPending(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    if (!element.reportValidity()) { setMessage("Please complete the highlighted fields."); return; }
    const form = new FormData(element);
    let profile;
    if (mode === "signup") {
      const parsed = profileSchema.safeParse(Object.fromEntries(["full_name", "business_name", "phone", "city"].map(key => [key, String(form.get(key) ?? "")])));
      if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? "Check your profile details."); return; }
      profile = parsed.data;
    }
    if ((mode === "signup" || mode === "password") && form.get("password") !== form.get("confirmPassword")) {
      setMessage("The passwords do not match."); return;
    }
    setPending(true); setMessage("");
    try {
      const action = mode === "mfa" && !factorId ? "mfa-setup" : mode;
      const { response, result } = await send(action, {
        email, password: form.get("password"), confirmPassword: form.get("confirmPassword"), token: form.get("code"), code: form.get("code"), factorId,
        type: recovery ? "recovery" : "signup", ...(profile ? { profile, consent: form.has("consent") } : {}),
      });
      if (!response.ok) { setMessage(result.message ?? "Couldn’t complete this request."); return; }
      if (result.destination) {
        const session=await fetch("/api/auth/session",{cache:"no-store"});
        if(session.ok) { const account=await session.json(); observeActionAccount(account.id); }
        window.location.assign(result.destination); return;
      }
      if (result.factorId) { setFactorId(result.factorId); setQr(result.qr ?? ""); setSetupKey(result.setupKey ?? ""); }
      if (mode === "signup") { setRecovery(false); setMode("verify"); }
      setMessage(result.message ?? "");
    } catch { setMessage("Couldn’t reach account access. Please retry."); }
    finally { setPending(false); }
  }
  const titles = { login: "Sign in", signup: "Create account", recover: "Forgot password", verify: "Verify email", password: "Set new password", mfa: "Founder verification" };
  return <>
    <PageIntro eyebrow="Client and founder access" title={<><HeadingReveal text={mode === "signup" ? "Make yourself " : "Welcome "} /><span className="kit-highlight"><HeadingReveal text={mode === "signup" ? "at home." : "back."} accent delay={.2} /></span></>}>Your projects and studio, together.</PageIntro>
    <section className="container-x section-space login-access">
      <form onSubmit={submit} noValidate className="workspace-panel mx-auto grid w-full max-w-xl gap-5">
        <h2 className="font-display text-2xl">{titles[mode]}</h2>
        {mode === "signup" && <ProfileFields />}
        {["login", "signup", "recover", "verify"].includes(mode) && <label className="field" htmlFor="account-email">Email address<input id="account-email" name="email" type="email" autoComplete="email" maxLength={160} required value={email} onChange={event => setEmail(event.target.value)} /></label>}
        {["login", "signup", "password"].includes(mode) && <div className="field">
          <label htmlFor="account-password">Password</label>
          <div className="relative min-w-0">
            <input id="account-password" name="password" className="w-full" style={{ paddingRight: "3.5rem" }} type={visible ? "text" : "password"} required minLength={mode === "login" ? 1 : 12} maxLength={128} autoComplete={mode === "login" ? "current-password" : "new-password"} />
            <button type="button" className="absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-lime-100/60 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-current" aria-label={visible ? "Hide password" : "Show password"} aria-controls={mode === "login" ? "account-password" : "account-password account-confirm"} aria-pressed={visible} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button>
          </div>
          {mode !== "login" && <span className="text-sm text-muted-foreground">Use at least 12 characters.</span>}
        </div>}
        {["signup", "password"].includes(mode) && <label className="field" htmlFor="account-confirm">Confirm password<input id="account-confirm" name="confirmPassword" type={visible ? "text" : "password"} required minLength={12} maxLength={128} autoComplete="new-password" /></label>}
        {mode === "signup" && <label className="flex items-start gap-3 text-sm"><input name="consent" type="checkbox" required className="mt-1 size-4 shrink-0" /><span>I agree to the <Link to="/legal" hash="terms" className="underline">terms</Link> and <Link to="/legal" hash="privacy" className="underline">privacy policy</Link>.</span></label>}
        {mode === "mfa" && <div className="grid min-w-0 gap-4 text-sm">
          <p>{qr ? "In Google Authenticator, Microsoft Authenticator or your preferred authenticator, choose Add account → Scan QR code. Scan with the authenticator’s scanner, then enter the six-digit code it generates below." : factorId ? "Open the Northfield entry in your authenticator app and enter its current six-digit code." : "First sign in with your founder account, then set up or open its authenticator."}</p>
          {qr && <div className="mx-auto w-full max-w-80 rounded-2xl border border-rule bg-white p-4"><img src={qr.startsWith("data:") ? qr : "data:image/svg+xml;charset=utf-8," + encodeURIComponent(qr)} alt="Northfield authenticator setup QR code" className="block aspect-square h-auto w-full" style={{ imageRendering: "pixelated" }} /></div>}
          {setupKey && <details className="workspace-disclosure"><summary>Can’t scan? Enter a setup key instead</summary><div className="grid min-w-0 gap-3 p-4"><p>In your authenticator, choose Enter a setup key. Name the account Northfield and select Time based.</p><label className="field" htmlFor="mfa-setup-key">Setup key<input id="mfa-setup-key" readOnly value={setupKey} autoComplete="off" autoCapitalize="none" spellCheck={false} className="font-mono" onFocus={event => event.currentTarget.select()} /></label><p className="text-xs text-muted-foreground">Keep this key private. Select it to copy manually; it is shown only during this setup.</p></div></details>}
          {factorId && <p className="text-xs text-muted-foreground">Use the newest code before it changes. If a code is rejected, check that your phone’s date and time are set automatically. An email verification code will not work here.</p>}
        </div>}
        {(mode === "verify" || (mode === "mfa" && factorId)) && <label className="field" htmlFor="account-code">{mode === "verify" ? "Email verification code" : "Authenticator code"}<input id="account-code" name="code" required inputMode="numeric" pattern={mode === "verify" ? "[0-9]{6,8}" : "[0-9]{6}"} autoComplete="one-time-code" /></label>}
        <p role="status" aria-live="polite" className="break-words text-sm">{message}</p>
        <button type="submit" disabled={pending} className={primaryAction}>{pending ? "Please wait…" : mode === "mfa" ? factorId ? "Verify authenticator code" : "Open authenticator setup" : titles[mode]}</button>
        {(mode === "verify" || mode === "login") && <button type="button" disabled={pending} className={secondaryAction} onClick={() => void resend()}>Resend verification code</button>}
        <div className="flex flex-wrap gap-3">{(["login", "signup", "recover", "mfa"] as const).filter(next => next !== mode).map(next => <button key={next} type="button" disabled={pending} className={secondaryAction} onClick={() => { setMode(next); setMessage(""); setVisible(false); setFactorId(""); setQr(""); setSetupKey(""); }}>{titles[next]}</button>)}</div>
      </form>
    </section>
  </>;
}
