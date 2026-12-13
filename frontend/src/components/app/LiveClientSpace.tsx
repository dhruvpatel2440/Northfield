import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Panel, Stat, Status, type NavTab } from "./Workspace";
import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import type { SpaceAction, SpaceData } from "@/lib/space-contract";
import { ClientProfileForm } from "./ClientProfileForm";
import { ClientBilling } from "./Billing";
import { ProjectFileLibrary, ProjectFilesDisclosure } from "./ProjectFiles";
import { Subscriptions } from "./Subscriptions";
import { Meetings } from "./Meetings";
import { RetainedViews } from "./RetainedViews";

function safeLink(value: string | null) {
  if (!value) return undefined;
  try { const url = new URL(value); return url.protocol === "https:" ? url.href : undefined; } catch { return undefined; }
}
function date(value: string | null) {
  return value ? new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium" }).format(new Date(value.length === 10 ? value + "T00:00:00Z" : value)) : "To be confirmed";
}

type ActionInput = Omit<Extract<SpaceAction, { action: "ticket" }>, "requestKey" | "title" | "body"> |
  Omit<Extract<SpaceAction, { action: "comment" }>, "requestKey" | "body"> |
  Omit<Extract<SpaceAction, { action: "feedback" }>, "requestKey" | "body"> |
  Omit<Extract<SpaceAction, { action: "approve" }>, "requestKey">;

function ActionForm({ input, onSaved }: { input: ActionInput; onSaved: () => void }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const retry = useRef({ payload: "", key: "" });
  const [draftRevision, setDraftRevision] = useState<number>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (input.action === "approve" && !fields.has("confirm")) return;
    const payload = JSON.stringify({ ...input, ...(input.action === "feedback" && draftRevision !== undefined ? { revision: draftRevision } : {}), ...(input.action === "ticket" ? { title: fields.get("title") } : {}), ...(input.action !== "approve" ? { body: fields.get("body") } : {}) });
    if (retry.current.payload !== payload) retry.current = { payload, key: crypto.randomUUID() };
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/space", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...JSON.parse(payload), requestKey: retry.current.key }) });
      const result = await response.json();
      if (!response.ok) { setMessage(result.message ?? "Couldn’t save. Please retry."); return; }
      form.reset(); setDraftRevision(undefined); retry.current = { payload: "", key: "" };
      setMessage("Saved. Reference " + result.id); onSaved();
    } catch { setMessage("Couldn’t confirm your request. Retry to check the same submission."); }
    finally { setPending(false); }
  }
  const labels = { ticket: "Create support ticket", comment: "Add comment", feedback: "Send feedback", approve: "Approve this revision" };
  return <form onSubmit={submit} onChangeCapture={() => { if (input.action === "feedback" && draftRevision === undefined) setDraftRevision(input.revision); }} className="mt-5 grid gap-3">
    {input.action === "ticket" && <label className="field">Subject<input name="title" required minLength={2} maxLength={160} /></label>}
    {input.action !== "approve" && <label className="field">{input.action === "ticket" ? "How can we help?" : "Your message"}<textarea name="body" required minLength={input.action === "ticket" ? 10 : 1} maxLength={4000} rows={3} /></label>}
    {input.action === "approve" && <label className="flex items-start gap-3 text-sm"><input name="confirm" type="checkbox" required className="mt-1 size-4 shrink-0" />I have reviewed revision {input.revision} and approve it.</label>}
    <p role="status" className="break-words text-sm">{message}</p>
    {input.action === "feedback" && draftRevision !== undefined && draftRevision !== input.revision && <div className="grid gap-2"><p className="text-sm">A newer revision is available. Your draft is preserved. Review the latest work above before continuing.</p><button type="button" className={secondaryAction} onClick={() => setDraftRevision(input.revision)}>Use current revision for this feedback</button></div>}
    <button type="submit" disabled={pending || (input.action === "feedback" && draftRevision !== undefined && draftRevision !== input.revision)} className={input.action === "approve" ? secondaryAction : primaryAction}>{pending ? "Saving…" : labels[input.action]}</button>
  </form>;
}

function Projects({ data, refresh }: { data: SpaceData; refresh: () => void }) {
  const role = data.organizations.find(org => org.id === data.organization)?.role;
  if (!data.projects.length) return <Panel title="Your projects"><p>The studio will publish your confirmed scope and milestones here.</p></Panel>;
  return <div className="grid items-start gap-5 xl:grid-cols-2">{data.projects.map(project => {
    const approved = data.approvals.some(item => item.project_id === project.id && item.revision === project.revision);
    return <Panel key={project.id} title={project.title}>
      <div className="flex flex-wrap gap-3"><Status tone={approved ? "good" : "neutral"}>{approved ? "Revision approved" : project.status.replaceAll("_", " ")}</Status><span className="text-sm">Revision {project.revision}</span></div>
      <p className="mt-4 whitespace-pre-wrap break-words">{project.scope || "Scope will be shared by the studio."}</p>
      <p className="mt-3 text-sm text-muted-foreground">Target date · {date(project.due_date)}</p>
      {safeLink(project.preview_url) && <a className={primaryAction + " mt-4"} href={safeLink(project.preview_url)} target="_blank" rel="noopener noreferrer">Open work preview · revision {project.revision}</a>}
      {project.status === "review" && <p className="mt-4 text-sm text-muted-foreground">Review the scope and available preview for revision {project.revision}. Send feedback below; an organisation owner can approve this exact revision.</p>}
      <h3 className="mt-5 font-semibold">Milestones</h3>
      <ol className="mt-3 grid gap-3">{data.milestones.filter(item => item.project_id === project.id).map(item => <li key={item.id} className="flex flex-wrap justify-between gap-2 border-b border-rule pb-3"><span>{item.title}</span><span className="text-sm">{item.completed ? "Complete" : date(item.due_date)}</span></li>)}</ol>
      {!data.milestones.some(item => item.project_id === project.id) && <p className="mt-2 text-sm text-muted-foreground">Milestones are being planned.</p>}
      <h3 className="mt-5 font-semibold">Shared updates</h3>
      {data.updates.filter(item => item.project_id === project.id).map(item => <p key={item.id} className="mt-3 whitespace-pre-wrap break-words text-sm">{item.body}<span className="mt-1 block text-xs text-muted-foreground">{item.revision ? `Revision ${item.revision} · ` : ""}{date(item.created_at)}</span></p>)}
      {!data.updates.some(item => item.project_id === project.id) && <p className="mt-2 text-sm text-muted-foreground">The studio has not shared an update yet.</p>}
      <h3 className="mt-5 font-semibold">Feedback history</h3>
      {data.feedback.filter(item => item.project_id === project.id).map(item => <p key={item.id} className="mt-3 whitespace-pre-wrap break-words text-sm">{item.body}<span className="block text-xs text-muted-foreground">Revision {item.revision} · {date(item.created_at)}</span></p>)}
      {!data.feedback.some(item => item.project_id === project.id) && <p className="mt-2 text-sm text-muted-foreground">No feedback submitted yet.</p>}
      <h3 className="mt-5 font-semibold">Approval history</h3>
      {!data.approvals.some(item => item.project_id === project.id) && <p className="mt-2 text-sm text-muted-foreground">No approvals recorded yet.</p>}
      {data.approvals.filter(item => item.project_id === project.id).map(item => <p key={item.id} className="mt-2 text-sm">Revision {item.revision} approved{item.revision !== project.revision ? " · Previous revision" : " · Current revision"}<span className="block text-xs text-muted-foreground">{date(item.created_at)}</span></p>)}
      {project.status === "review" && <ActionForm key={project.id + "feedback"} input={{ organization: data.organization!, action: "feedback", record: project.id, revision: project.revision }} onSaved={refresh} />}
      {project.status === "review" && role === "owner" && !approved && <ActionForm key={project.id + project.revision + "approve"} input={{ organization: data.organization!, action: "approve", record: project.id, revision: project.revision }} onSaved={refresh} />}
      {project.status === "review" && role !== "owner" && <p className="mt-4 text-sm text-muted-foreground">Your organisation owner can approve this revision.</p>}
      <ProjectFilesDisclosure project={project} onChanged={refresh} />
    </Panel>;
  })}</div>;
}

function Support({ data, refresh }: { data: SpaceData; refresh: () => void }) {
  return <div className="grid items-start gap-5 xl:grid-cols-2"><Panel title="Contact support"><ActionForm input={{ action: "ticket", organization: data.organization! }} onSaved={refresh} /></Panel>
    <div className="grid gap-5">{data.tickets.map(ticket => <Panel key={ticket.id} title={ticket.title}><Status>{ticket.status.replaceAll("_", " ")}</Status><p className="mt-3 whitespace-pre-wrap break-words">{ticket.body}</p>
      {data.comments.filter(comment => comment.ticket_id === ticket.id).map(comment => <p key={comment.id} className="mt-4 whitespace-pre-wrap break-words border-t border-rule pt-3 text-sm">{comment.body}<span className="block text-xs text-muted-foreground">{date(comment.created_at)}</span></p>)}
      {["open", "in_progress"].includes(ticket.status) && <ActionForm input={{ action: "comment", organization: data.organization!, record: ticket.id }} onSaved={refresh} />}
    </Panel>)}{!data.tickets.length && <Panel title="Your tickets"><p>No support requests yet.</p></Panel>}</div></div>;
}

function SpacePanel({ tab, data, refresh }: { tab: string; data: SpaceData; refresh: () => void }) {
  if (tab === "subscription") return <Subscriptions organization={data.organization} />;
  if (tab === "meetings") return <Meetings />;
  if (tab === "profile") return <ClientProfileForm />;
  if (tab === "library" || tab === "orders" || tab === "billing") return <ClientBilling key={tab + (data.organization ?? "personal")} tab={tab} organization={data.organization} />;
  if (!data.organization) return <Panel title="No client project assigned yet">
    <p>Your login is working. Registration creates a personal account; project access begins when the studio links your verified email to an organisation and publishes your project.</p>
    <p className="mt-3 break-words text-sm text-muted-foreground">Ask the studio to add {data.email} to your client organisation. You can use your profile, template orders and library now.</p>
    <div className="mt-5 flex flex-wrap gap-3">
      <Link to="/space" search={{ tab: "profile" }} className={primaryAction}>My profile</Link>
      <Link to="/space" search={{ tab: "orders" }} className={secondaryAction}>My orders</Link>
      <Link to="/space" search={{ tab: "library" }} className={secondaryAction}>My library</Link>
      <Link to="/start" search={{}} className={secondaryAction}>Start a project</Link>
    </div>
  </Panel>;
  if (tab === "projects") return <Projects data={data} refresh={refresh} />;
  if (tab === "files") return <ProjectFileLibrary projects={data.projects} onChanged={refresh} />;
  if (tab === "support") return <Support data={data} refresh={refresh} />;
  if (tab === "websites") return <div className="grid gap-5 xl:grid-cols-2">{!data.websites.length && <Panel title="Your websites"><p>Your site details will appear once the studio publishes them.</p></Panel>}{data.websites.map(site => <Panel key={site.id} title={site.title}>
    <dl className="grid gap-3 text-sm"><div><dt>Domain</dt><dd>{site.domain_status}</dd></div><div><dt>Hosting</dt><dd>{site.hosting_status}</dd></div><div><dt>Renewal</dt><dd>{date(site.renewal_date)}</dd></div></dl>
    <div className="mt-5 flex flex-wrap gap-3">{safeLink(site.live_url) && <a className={primaryAction} href={safeLink(site.live_url)} target="_blank" rel="noopener noreferrer">Open website</a>}{safeLink(site.preview_url) && <a className={secondaryAction} href={safeLink(site.preview_url)} target="_blank" rel="noopener noreferrer">Open preview</a>}</div>
  </Panel>)}</div>;
  if (tab === "overview") return <><dl className="grid gap-4 sm:grid-cols-3"><Stat label="Active projects" value={data.projects.filter(item => item.status !== "complete").length} /><Stat label="Awaiting review" value={data.projects.filter(item => item.status === "review" && !data.approvals.some(approval => approval.project_id === item.id && approval.revision === item.revision)).length} /><Stat label="Open support requests" value={data.tickets.filter(item => ["open", "in_progress"].includes(item.status)).length} /></dl><div className="mt-5"><Panel title="Your next step"><p>{data.projects.some(item => item.status === "review") ? "Open Projects to review the latest shared revision." : "The studio will share progress and next steps in your projects."}</p></Panel></div></>;
  if (tab === "communications") return <Panel title="Shared project updates">{data.updates.map(item => <article key={item.id} className="mb-4 border-b border-rule pb-4"><h3 className="font-semibold">{data.projects.find(project => project.id === item.project_id)?.title}</h3><p className="mt-2 whitespace-pre-wrap break-words">{item.body}</p><p className="mt-2 text-xs text-muted-foreground">{date(item.created_at)}</p></article>)}{!data.updates.length && <p>No shared updates yet. You can contact the studio through Support.</p>}</Panel>;
  const staged: Record<string, [string, string]> = {
    design: ["Design requests", "Design briefs and revision tracking will appear when the studio activates design services for your account."],
    files: ["Project files", "The studio will enable uploads and downloads after your private file storage is configured."],
    billing: ["Your billing", "Invoices and payment instructions will appear when billing is activated."],
    subscription: ["Your plan", "Your confirmed care plan and renewal details will appear here."],
    meetings: ["Meetings and notes", "Confirmed meetings and shared notes will appear here when scheduling is activated."],
    analytics: ["Website activity", "Analytics have not been connected for this website yet."],
  };
  const content = staged[tab] ?? ["Client Space", "Choose a section to view your project."];
  return <Panel title={content[0]!}><p>{content[1]}</p></Panel>;
}

export default function LiveClientSpace<T extends string>({ tabs, current, onSelect }: { tabs: readonly NavTab<T>[]; current: T; onSelect: (tab: T) => void }) {
  const [organization, setOrganization] = useState<string>();
  const [data, setData] = useState<SpaceData>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    fetch("/api/space" + (organization ? "?organization=" + encodeURIComponent(organization) : ""), { cache: "no-store", signal: controller.signal }).then(async response => {
      const value = await response.json();
      if (!controller.signal.aborted && (response.status === 401 || response.status === 403)) setData(undefined);
      if (!response.ok) throw new Error(value.message);
      if (!controller.signal.aborted) setData(value);
    }).catch(error => { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Couldn’t load your workspace."); });
    return () => controller.abort();
  }, [organization, revision]);
  useEffect(() => {
    const onFocus = () => { if (document.visibilityState === "visible" && !document.activeElement?.closest("form")) refresh(); };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);
  const active = data?.organizations.find(org => org.id === data.organization);
  return <CorbelDashboard workspace="client" tabs={tabs} current={current} caption={active ? active.name + " · " + active.role : "Client Space"} onSelect={onSelect}>
    {data && <div className="workspace-panel mb-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="field min-w-0 flex-1">Organisation<select value={data.organization ?? ""} onChange={event => { setData(undefined); setOrganization(event.target.value); }} disabled={!data.organizations.length}>
      {!data.organizations.length && <option value="">Personal account</option>}{data.organizations.map(org => <option key={org.id} value={org.id}>{org.name} · {org.role}</option>)}
    </select></label><div className="grid min-w-0 gap-2"><p className="break-all text-sm text-muted-foreground">{data.email}</p><button type="button" className={secondaryAction} onClick={refresh}>Refresh access</button></div></div>}
    {error && <Panel title="Workspace unavailable"><p role="alert">{error}</p><button type="button" className={secondaryAction + " mt-4"} onClick={refresh}>Retry</button></Panel>}
    {data ? <RetainedViews key={data.organization ?? "personal"} current={current} views={Object.fromEntries([...new Set([...tabs.map(tab => tab.key), current])].map(key => [key, <SpacePanel key={key} tab={key} data={data} refresh={refresh} />]))} /> : !error && <Panel title="Your workspace"><p role="status">Loading your workspace…</p></Panel>}
  </CorbelDashboard>;
}
