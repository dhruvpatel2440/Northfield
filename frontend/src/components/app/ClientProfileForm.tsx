import { useEffect, useState, type FormEvent } from "react";
import { primaryAction } from "@/components/site/Content";
import { Panel } from "./Workspace";
import { profileSchema, type ClientProfile } from "@/lib/profile-contract";

export function ProfileFields({ profile }: { profile?: ClientProfile }) {
  return <div className="grid min-w-0 gap-4 sm:grid-cols-2">
    <label className="field sm:col-span-2" htmlFor="profile-name">Full name<input id="profile-name" name="full_name" autoComplete="name" required minLength={2} maxLength={100} defaultValue={profile?.full_name ?? ""} /></label>
    <label className="field sm:col-span-2" htmlFor="profile-business">Business or organisation (optional)<input id="profile-business" name="business_name" autoComplete="organization" maxLength={120} defaultValue={profile?.business_name ?? ""} /></label>
    <label className="field" htmlFor="profile-phone">Phone number (optional)<input id="profile-phone" name="phone" type="tel" autoComplete="tel" maxLength={25} defaultValue={profile?.phone ?? ""} /></label>
    <label className="field" htmlFor="profile-city">City (optional)<input id="profile-city" name="city" autoComplete="address-level2" maxLength={100} defaultValue={profile?.city ?? ""} /></label>
  </div>;
}

export function ClientProfileForm() {
  const [profile, setProfile] = useState<ClientProfile>();
  const [message, setMessage] = useState("Loading your profile…");
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/profile", { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      if (!controller.signal.aborted) { setProfile(data.profile); setMessage(""); }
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
    } catch { setMessage("Couldn’t save your profile. Your edits are still here."); }
    finally { setPending(false); }
  }
  return <div className="workspace-card-grid"><Panel title="Account details" accent><p className="text-sm">Keep your contact and business details up to date.</p></Panel><Panel title="Your profile">
    {profile && <form onSubmit={save} className="grid gap-4"><ProfileFields profile={profile} /><button className={primaryAction} disabled={pending}>{pending ? "Saving…" : "Save profile"}</button></form>}
    <p role="status" aria-live="polite" className="mt-3 text-sm">{message}</p>
  </Panel></div>;
}
