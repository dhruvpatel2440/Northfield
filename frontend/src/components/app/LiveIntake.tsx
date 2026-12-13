import { useEffect, useState } from "react";

type Intake = { id: string; kind: string; status: string; created_at: string; payload: { name: string; email: string; business?: string; details?: string; date?: string; slot?: string } };
export function LiveIntake({ kind }: { kind: "brief" | "booking" }) {
  const [rows, setRows] = useState<Intake[]>([]);
  const [message, setMessage] = useState("Loading studio requests…");
  useEffect(() => {
    let active = true;
    fetch("/api/auth/intake", { cache: "no-store" }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      if (active) { setRows(result.rows.filter((row: Intake) => row.kind === kind)); setMessage(""); }
    }).catch(() => { if (active) setMessage("Requests could not be loaded. Refresh to retry."); });
    return () => { active = false; };
  }, [kind]);
  return <section className="workspace-panel"><h2 className="font-display text-xl">{kind === "brief" ? "Project briefs" : "Booking requests"}</h2>
    {message && <p role="status" className="mt-4">{message}</p>}
    {!message && rows.length === 0 && <p className="mt-4">No requests yet.</p>}
    <ul className="divide-y divide-rule">{rows.map(row => <li key={row.id} className="grid min-w-0 gap-2 py-5">
      <h3 className="font-semibold">{row.payload.business ?? row.payload.name}</h3>
      <p className="break-words">{row.payload.name} · {row.payload.email}</p>
      <p className="whitespace-pre-wrap break-words">{row.payload.details ?? [row.payload.date, row.payload.slot, "IST"].join(" ")}</p>
      <p className="text-sm text-muted-foreground">{row.status} · {new Date(row.created_at).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
    </li>)}</ul>
  </section>;
}
