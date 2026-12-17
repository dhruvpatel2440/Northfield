import { useEffect, useState, type FormEvent } from "react";
import { primaryAction } from "@/components/site/Content";
import { Panel } from "./Workspace";
import { profileSchema, type ClientProfile } from "@/lib/profile-contract";

export function ProfileFields({ profile }: { profile?: ClientProfile }) {
  return <div className="grid min-w-0 gap-4 sm:grid-cols-2">
    <label className="field sm:col-span-2" htmlFor="profile-name">Full name<input id="profile-name" name="full_name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={profile?.full_name ?? ""} /></label>
    <label className="field sm:col-span-2" htmlFor="profile-business">Business or organisation<input id="profile-business" name="business_name" autoComplete="organization" required maxLength={100} defaultValue={profile?.business_name ?? ""} /></label>
    <label className="field" htmlFor="profile-phone">Phone number<input id="profile-phone" name="phone" type="tel" required minLength={7} autoComplete="tel" maxLength={25} defaultValue={profile?.phone ?? ""} /></label>
    <label className="field" htmlFor="profile-city">City (optional)<input id="profile-city" name="city" autoComplete="address-level2" maxLength={100} defaultValue={profile?.city ?? ""} /></label>
  </div>;
}

export function ClientProfileForm({ onSaved }: { onSaved?: () => void } = {}) {
  const [account, setAccount] = useState<{ email: string; verified: boolean }>();
  const [profile, setProfile] = useState<ClientProfile>();
  const [message, setMessage] = useState("Loading your profile…");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/profile", { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      if (!controller.signal.aborted) { setProfile(data.profile); setAccount({ email: data.email, verified: data.verified === true }); setMessage(""); }
    }).catch(() => { if (!controller.signal.aborted) setMessage("Couldn’t load your profile. Refresh to retry."); });
    return () => controller.abort();
  }, []);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const result = profileSchema.safeParse(Object.fromEntries(fields));
    if (!result.success) { setMessage(result.error.issues[0]?.message ?? "Check your details."); return; }
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/auth/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(result.data) });
      const data = await response.json();
      setMessage(data.message ?? "Couldn’t save your profile.");
      if (response.ok) onSaved?.();
    } catch { setMessage("Couldn’t save your profile. Your edits are still here."); }
    finally { setPending(false); }
  }
  return <div className="workspace-card-grid"><Panel title="Account details" accent><p className="text-sm">Keep your contact and business details up to date.</p>{account && <dl className="mt-4 grid gap-3 text-sm"><div><dt>Email</dt><dd className="break-all">{account.email}</dd></div><div><dt>Email verification</dt><dd>{account.verified ? "Verified" : "Awaiting verification"}</dd></div><div><dt>Account security</dt><dd><a href="/login?mode=recover" className="underline">Reset your password</a></dd></div></dl>}<p className="mt-4 text-sm text-muted-foreground">Contact details update your profile. Workspace access is managed by the studio.</p></Panel><Panel title="Your profile">
    {profile && <form onSubmit={save} className="grid gap-4"><ProfileFields profile={profile} /><button className={primaryAction} disabled={pending}>{pending ? "Saving…" : "Save profile"}</button></form>}
    <p role="status" aria-live="polite" className="mt-3 text-sm">{message}</p>
  </Panel></div>;
}
