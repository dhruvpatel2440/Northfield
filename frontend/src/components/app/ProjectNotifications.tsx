import { useListPreference } from "./WorkspaceLayout";
import { RecordPages, WorkspaceBoard } from "./WorkspaceLayout";
import { useCallback, useEffect, useState } from "react";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import { Panel, Status } from "./Workspace";

type Notification = { id: string; kind: string; project_title: string; revision: number; recipient_email: string; state: string; attempts: number; provider_id: string | null; error_code: string | null; created_at: string; updated_at: string };
const labels: Record<string, string> = { queued: "Queued", sending: "Sending", accepted: "Accepted by Brevo", delivered: "Delivered", retry: "Retry scheduled", failed: "Provider rejected", uncertain: "Needs delivery check", cancelled: "Access changed", held_local: "Held for local testing", bounced: "Bounced", blocked: "Blocked by provider" };
const kinds: Record<string, string> = { design_client: "Design update", design_founder: "Design response", meeting_invitation_client: "Client meeting invitation", meeting_invitation_founder: "Studio meeting invitation", meeting_response_client: "Client meeting response", meeting_response_founder: "Studio meeting response", project_update: "Project update", feedback: "Client feedback", approval: "Revision approval", deliverable: "Shared deliverable", booking_request: "New booking", booking_receipt: "Booking receipt", meeting_confirmation: "Meeting confirmed", meeting_rescheduled: "Meeting rescheduled", meeting_cancelled: "Meeting cancelled", meeting_change_request: "Meeting change request", invoice_issued: "Invoice issued", payment_submitted: "Payment evidence submitted", payment_approved: "Payment approved", payment_rejected: "Payment evidence rejected", template_purchase: "Templates unlocked", subscription_reminder: "Renewal reminder", subscription_grace: "Care grace period", subscription_expired: "Care term ended" };
export function ProjectNotifications() {
  const [rows, setRows] = useState<Notification[]>([]), [loading, setLoading] = useState(true), [pending, setPending] = useState(false);
  const [message, setMessage] = useState(""), [query, setQuery] = useListPreference<string>("notifications-search", ""), [state, setState] = useListPreference<string>("notifications-status", "");
  const [enabled, setEnabled] = useState(false), [mode, setMode] = useState("test"), [review, setReview] = useState<string | null>(null);
  const [budget, setBudget] = useState(100);
  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const response = await fetch("/api/notifications", { cache: "no-store", signal: signal ?? null });
      const data = await response.json(); if (!response.ok) throw new Error(data.message);
      if (!signal?.aborted) { setRows(data.rows); setEnabled(data.enabled); setMode(data.mode); setBudget(data.dailyLimit ?? 100); }
    } catch (error) { if (!signal?.aborted) setMessage(error instanceof Error ? error.message : "Could not load notification status."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, []);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  async function process(id?: string) {
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(id ? { action: "retry", id } : { action: "process" }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.message);
      setReview(null); await load(); setMessage(result.enabled ? "Notification queue checked. Delivery confirmations can take a few minutes." : "Sending is disabled until the server mail configuration is ready.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Notification processing failed."); }
    finally { setPending(false); }
  }
  const filtered = rows.filter(row => (!state || row.state === state) && (row.recipient_email + " " + row.project_title + " " + kinds[row.kind]).toLowerCase().includes(query.trim().toLowerCase()));
  return <WorkspaceBoard tools={<Panel title="Project email notifications" accent>
    <div className="flex flex-wrap items-center gap-3"><Status tone={enabled ? "good" : "warn"}>{enabled ? "Notifications connected" : "Sending paused"}</Status><Status>{mode === "live" ? "Live delivery" : "Local test allowlist"}</Status></div>
    <p className="mt-4 text-sm text-muted-foreground">Project updates and deliverables notify the client organisation. Feedback and approvals notify the studio. Private notes never generate client emails. The queue is processed automatically while the server is running.</p>
    <p className="mt-3 text-sm text-muted-foreground">Accepted means Brevo received the request. Delivered is shown only after a provider delivery report. Uncertain sends are checked with Brevo and are not blindly resent.</p>
    <p className="mt-3 text-xs text-muted-foreground">App sending budget: {budget} notifications per UTC day. Queued messages wait when the budget is reached.</p>
    <div className="mt-5 flex flex-wrap gap-3"><button type="button" disabled={pending || loading} className={secondaryAction} onClick={() => void load()}>Refresh notifications</button><button type="button" disabled={pending || !enabled} className={primaryAction} onClick={() => void process()}>{pending ? "Checking…" : "Check and send pending"}</button></div>
    <p role="status" className="mt-3 break-words text-sm">{message}</p>
  </Panel>}><Panel title="Notification history">
    <div className="mb-5 grid gap-3 sm:grid-cols-2"><label className="field">Search notifications<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Project, invoice or recipient" /></label><label className="field">Delivery status<select value={state} onChange={event => setState(event.target.value)}><option value="">All statuses</option>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
    <p className="mb-4 text-xs text-muted-foreground">Latest 100 notifications · dates shown in India time.</p>
    {loading && <p role="status">Loading notifications…</p>}{!loading && !filtered.length && <p>No notifications match this view. Project, meeting and billing activity will appear here.</p>}
    <RecordPages label="notifications" items={rows} identify={row => row.id} matches={row => filtered.includes(row)} filterKey={JSON.stringify([query, state])} render={row => <article className="grid min-w-0 gap-3 workspace-inset border p-4"><div className="flex flex-wrap justify-between gap-3"><h3 className="min-w-0 break-words font-semibold">{kinds[row.kind]} · {row.project_title}</h3><Status tone={row.state === "delivered" ? "good" : ["failed", "uncertain", "bounced", "blocked"].includes(row.state) ? "warn" : "neutral"}>{labels[row.state] ?? row.state}</Status></div>
      <p className="break-all text-sm">{row.recipient_email}</p><p className="text-xs text-muted-foreground">{["project_update", "feedback", "approval", "deliverable"].includes(row.kind) ? `Revision ${row.revision} · ` : ""}{new Date(row.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · Attempts {row.attempts}</p>
      {row.provider_id && <details className="workspace-disclosure"><summary>Provider reference</summary><p className="break-all p-3 text-xs">{row.provider_id}</p></details>}
      {row.state === "uncertain" && <p className="text-sm text-muted-foreground">The provider may have accepted this message. Delivery checks look for a provider confirmation; no duplicate send is scheduled.</p>}
      {row.state === "failed" && row.attempts < 5 && (review !== row.id ? <button className={secondaryAction} type="button" disabled={pending} onClick={() => setReview(row.id)}>Review retry</button> : <div className="grid gap-3"><p className="text-sm">Retry this confirmed provider rejection after fixing the mail configuration? The recipient’s access will be checked again.</p><div className="flex flex-wrap gap-3"><button className={primaryAction} type="button" disabled={pending} onClick={() => void process(row.id)}>Confirm retry</button><button className={secondaryAction} type="button" disabled={pending} onClick={() => setReview(null)}>Cancel</button></div></div>)}
    </article>} />
  </Panel></WorkspaceBoard>;
}
