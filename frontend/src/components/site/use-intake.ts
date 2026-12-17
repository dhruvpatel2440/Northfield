import { useRef, useState } from "react";

export function useIntake(kind: "brief" | "booking", accountId: string) {
  const retry = useRef<{ snapshot: string; requestKey: string }>(null);
  const sending = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [reference, setReference] = useState<string>();

  async function submit(payload: object, website: string) {
    if (sending.current) return;
    const snapshot = JSON.stringify({ kind, payload, website });
    if (retry.current?.snapshot !== snapshot)
      retry.current = { snapshot, requestKey: crypto.randomUUID() };
    sending.current = true;
    setPending(true);
    setError("");
    try {
      const digestBytes = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(snapshot),
      );
      const digest = Array.from(new Uint8Array(digestBytes), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      try {
        const key = "northfield-action:" + accountId + ":" + kind + ":retry";
        const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
        if (saved?.digest === digest && typeof saved.requestKey === "string")
          retry.current!.requestKey = saved.requestKey;
        sessionStorage.setItem(
          key,
          JSON.stringify({ digest, requestKey: retry.current!.requestKey }),
        );
      } catch {
        /* The in-memory retry key remains available. */
      }
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId,
          kind,
          payload,
          website,
          requestKey: retry.current.requestKey,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error("Invalid response");
      const body = (await response.json()) as {
        message?: unknown;
        id?: unknown;
      };
      if (response.ok && typeof body.id === "string") setReference(body.id);
      else
        setError(
          typeof body.message === "string"
            ? body.message
            : "We couldn’t save your request. Please retry.",
        );
    } catch {
      setError(
        "We couldn’t confirm that your request was saved. Please retry.",
      );
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return { pending, error, reference, submit };
}
