import { safeAuthDestination } from "@/lib/auth-destination";
import { clearActionDrafts, observeActionAccount } from "@/lib/action-drafts";
import { leaveCartAccount } from "@/lib/template-cart";
import { profileSchema } from "@/lib/profile-contract";
import { Fragment, useEffect, useState, type ReactNode } from "react";

export function AuthGate({ founder = false, children }: { founder?: boolean; children: ReactNode }) {
  const [accountId, setAccountId] = useState<string>();
  const [allowed, setAllowed] = useState(false);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [localMfa, setLocalMfa] = useState(false);
  const [message, setMessage] = useState("Checking your account…");
  useEffect(() => {
    let active = true;
    let checking = false;
    async function check() {
      if (checking) return;
      checking = true;
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        if (!active) return;
        if (response.status === 401 || response.status === 403) { clearActionDrafts(); leaveCartAccount(); setAllowed(false); const intended=safeAuthDestination(window.location.pathname+window.location.search); window.location.replace("/login"+(intended ? "?next="+encodeURIComponent(intended) : "")); return; }
        if (!response.ok) throw new Error("Account check unavailable");
        const user = await response.json();
        if (!active) return;
        if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass))) { setAllowed(false); window.location.replace(user.founder ? "/login?mfa=1" : "/login"); return; }
        if (active) {
          setMessage("");
          setLocalMfa(founder && user.localMfaBypass === true);
          setNeedsProfile(!user.founder && !profileSchema.safeParse(user.profile).success);
          observeActionAccount(user.id);
          setAccountId(user.id);
          setAllowed(true);
        }
      } catch { if (active) setMessage("We couldn’t verify your access. Return to this window to try again."); }
      finally { checking = false; }
    }
    void check();
    // File pickers also return focus. Keep forms and selected files mounted.
    const recheck = () => { if (document.visibilityState === "visible") void check(); };
    window.addEventListener("focus", recheck);
    return () => { active = false; window.removeEventListener("focus", recheck); };
  }, [founder]);
  if (!allowed) return <main className="container-x section-space"><section className="workspace-panel"><p role="status">{message}</p><a href="/login" className="inline-link mt-4">Account access</a></section></main>;
  return <>{needsProfile && <p role="status" className="container-x pt-4 text-sm">Complete your business and phone details in <a href="/space?tab=profile" className="underline">My profile</a>.</p>}{message && <p role="alert" className="container-x pt-4 text-sm">{message}</p>}{localMfa && <p role="status" className="mx-auto max-w-6xl px-4 pt-4 text-center text-sm text-muted-foreground">Local development · founder MFA skipped. Production requires authenticator verification.</p>}<Fragment key={accountId}>{children}</Fragment></>;
}

export async function signOut() {
  const response = await fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  if (response.ok) { clearActionDrafts(); leaveCartAccount(); window.location.replace("/login"); }
  else window.alert("Couldn’t sign out. Please retry.");
}
