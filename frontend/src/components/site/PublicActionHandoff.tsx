import { useEffect, useState } from "react";
import { primaryAction, secondaryAction } from "./Content";
import { safeAuthDestination } from "@/lib/auth-destination";

export function PublicActionHandoff({
  destination,
  label,
}: {
  destination: string;
  label: string;
}) {
  const [state, setState] = useState<"checking" | "guest" | "error">(
    "checking",
  );
  const safe = safeAuthDestination(destination);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/session", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (controller.signal.aborted) return;
        if (response.ok && safe) {
          window.location.replace(safe);
          return;
        }
        setState(
          response.status === 401 || response.status === 403
            ? "guest"
            : "error",
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [safe]);
  if (state === "checking") return <p role="status">Checking your account…</p>;
  return (
    <div className="grid gap-4">
      <h2 className="font-display text-2xl">{label}</h2>
      <p>
        {state === "error"
          ? "Account verification is temporarily unavailable. Open account access to retry."
          : "Sign in or verify a new account to continue in Client Space."}
      </p>
      <a
        href={"/login?next=" + encodeURIComponent(safe ?? "/space")}
        className={primaryAction}
      >
        Sign in and continue
      </a>
      <a
        href={"/register?next=" + encodeURIComponent(safe ?? "/space")}
        className={secondaryAction}
      >
        Create an account
      </a>
    </div>
  );
}
