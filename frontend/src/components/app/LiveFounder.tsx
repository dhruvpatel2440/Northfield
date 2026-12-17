import { useNotificationRefresh } from "@/lib/use-notification-refresh";
import { useListPreference } from "./WorkspaceLayout";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import type { FounderData } from "@/lib/founder-contract";
import { Panel, Status } from "./Workspace";
import { Link } from "@tanstack/react-router";
import { ProjectFileLibrary, ProjectFilesDisclosure } from "./ProjectFiles";
import { WorkspaceOverview } from "./WorkspaceOverview";
import { FormPages, RecordPages, WorkspaceBoard, type FormPage } from "./WorkspaceLayout";

type View = "overview" | "organizations" | "projects" | "files" | "support" | "audit";
const text = (form: FormData, name: string) => String(form.get(name) ?? "");
const dateLabel = (value: string) => new Date(value).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

function OperationForm({ title, build, children, pages, onSaved, organizations }: { title?: string; build: (form: FormData) => Record<string, unknown>; children?: ReactNode; pages?: readonly FormPage[]; onSaved: (result: { id: string; organization: string }) => Promise<void>; organizations?: FounderData["organizations"] }) {
  const [review, setReview] = useState<Record<string, unknown> | null>(null);
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const requestKey = useRef("");
  const formRef = useRef<HTMLFormElement>(null);
  const [draftRevision, setDraftRevision] = useState<number>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!review) {
      if (pages && step < pages.length - 1) return;
      if (!form.reportValidity()) return;
      const value = build(new FormData(form));
      if (draftRevision !== undefined && value["revision"] !== draftRevision) { setMessage("This record changed while you were editing. Your draft is preserved; review the latest record before replacing it."); return; }
      setReview(value);
      requestKey.current = crypto.randomUUID();
      setMessage("");
      return;
    }
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/founder", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...review, requestKey: requestKey.current }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "Could not save. Please retry.");
      setReview(null); setDraftRevision(undefined);
      if (!["save_project", "save_client", "set_milestone"].includes(String(review["action"]))) { form.reset(); setStep(0); }
      setMessage("Saved to the studio database.");
      await onSaved(result);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save. Please retry."); }
    finally { setPending(false); }
  }
  return <form ref={formRef} onSubmit={submit} onChangeCapture={event => { if (draftRevision === undefined) { const value = build(new FormData(event.currentTarget)); if (typeof value["revision"] === "number") setDraftRevision(value["revision"]); } }} className="grid min-w-0 gap-4" noValidate>
    {title && <h3 className="font-semibold">{title}</h3>}
    <fieldset disabled={pending} className="grid min-w-0 gap-4">
      <div hidden={!!review}>{pages
        ? <FormPages pages={pages} current={step} onChange={setStep} footer={<button type="submit" className={primaryAction}>Review changes</button>} />
        : <div className="grid min-w-0 gap-3">{children}</div>}</div>
      {review && <div className="workspace-inset border p-4">
        <p className="mb-3 font-medium">Review before saving</p>
        {organizations && typeof review["organization"] === "string" && <p className="mb-3 text-sm">Organisation: {organizations.find(org => org.id === review["organization"])?.name ?? "Selected organisation"}</p>}
        <dl className="grid gap-2 text-sm">{Object.entries(review).filter(([key]) => !["action", "organization", "record", "revision"].includes(key)).map(([key, value]) => <div key={key} className="min-w-0"><dt className="capitalize text-muted-foreground">{key.replaceAll("_", " ")}</dt><dd className="whitespace-pre-wrap break-words">{typeof value === "boolean" ? value ? "Yes" : "No" : String(value || "Not set")}</dd></div>)}</dl>
        {review["published"] === true && <p className="mt-3 text-sm font-semibold">This content will be visible to clients with access to this organisation.</p>}
        {["add_client", "create_client"].includes(String(review["action"])) && <p className="mt-3 text-sm font-semibold">This grants access to this organisation’s shared projects after the matching email is verified. No invitation email is sent.</p>}
        {review["action"] === "remove_client" && <p className="mt-3 text-sm font-semibold">This removes the client’s access to all projects, support and billing in this organisation. Their account and project records stay intact.</p>}
      </div>}
      {(!pages || review) && <div className="flex flex-wrap gap-3"><button type="submit" className={primaryAction}>{pending ? "Saving…" : review ? "Confirm and save" : "Review changes"}</button>{review && <button type="button" className={secondaryAction} onClick={() => { setReview(null); setMessage(""); }}>Edit details</button>}</div>}
    </fieldset>
    {message && <p role="status" className="break-words text-sm">{message}</p>}
    {draftRevision !== undefined && message.includes("record changed") && <button type="button" className={secondaryAction} onClick={() => { formRef.current?.reset(); setDraftRevision(undefined); setReview(null); setMessage("Latest record values loaded."); }}>Discard draft and load latest values</button>}
  </form>;
}

export function LiveFounder({ view }: { view: View }) {
  const [data, setData] = useState<FounderData | null>(null);
  const [organization, setOrganization] = useListPreference<string>("organisation", "");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useListPreference<string>("search", "");
  const [projectStatus, setProjectStatus] = useListPreference<string>("project-status", "");
  const [directory, setDirectory] = useState<"clients" | "organisations">("clients");
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setLoading(true); setMessage("");
    try {
      const response = await fetch("/api/founder" + (organization ? "?organization=" + encodeURIComponent(organization) : ""), { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) { if (current === sequence.current && [401, 403].includes(response.status)) setData(null); throw new Error(result.message); }
      if (current === sequence.current) setData(result);
    } catch (error) { if (current === sequence.current) { setMessage(error instanceof Error ? error.message : "Could not load studio data."); } }
    finally { if (current === sequence.current) setLoading(false); }
  }, [organization]);
  useNotificationRefresh("projects,support,files,organizations", load);
  useEffect(() => { setData(null); void load(); return () => { sequence.current++; }; }, [load]);
  const saved = async (result: { id: string; organization: string }) => {
    void result;
    await load();
  };
  const name = (id: string) => data?.organizations.find(org => org.id === id)?.name ?? "Organisation";
  const matches = (...values: string[]) => values.join(" ").toLowerCase().includes(search.trim().toLowerCase());
  const matchesProject = (project: FounderData["projects"][number]) => matches(project.title, project.scope, name(project.organization_id)) && (!projectStatus || project.status === projectStatus);
  const filters = <section className="workspace-panel corbel-scope-panel" aria-label="Studio data filters">
      <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
        <label className="field min-w-0 flex-1">Organisation<select value={organization} onChange={event => setOrganization(event.target.value)}><option value="">All organisations</option>{data?.organizations.map(org => <option value={org.id} key={org.id}>{org.name}</option>)}</select></label>
        <button type="button" disabled={loading} className={secondaryAction} onClick={() => void load()}>Refresh data</button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">Real database records · latest 100 per section · dates shown in India time.</p>
      {(view === "projects" || (view === "organizations" && directory === "clients")) && <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="field">Search {view === "projects" ? "projects" : "clients"}<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={view === "projects" ? "Project title or scope" : "Client, email or company"} /></label>{view === "projects" && <label className="field">Project status<select value={projectStatus} onChange={event => setProjectStatus(event.target.value)}><option value="">All statuses</option>{["planning", "in_progress", "review", "complete"].map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>}</div>}
      {loading && <p role="status" className="mt-3">Loading studio data…</p>}
      {message && <p role="alert" className="mt-3 break-words">{message}</p>}
    </section>;
  return <div className="workspace-card-stack">
    {view !== "projects" && view !== "organizations" && filters}
    {view === "organizations" && !data && filters}
    {view === "projects" && <WorkspaceBoard tools={<>{data && (
        <Panel title="Create and assign a project" accent>{data.organizations.length ? <OperationForm organizations={data.organizations} onSaved={saved} build={form => ({ action: "create_project", organization: text(form, "organization"), title: text(form, "title"), scope: text(form, "scope"), preview_url: text(form, "preview_url"), due_date: text(form, "due_date"), published: form.has("published") })}
          pages={projectPages(<label className="field">Organisation<select name="organization" defaultValue={organization} required><option value="">Choose organisation</option>{data.organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>)} />
        : <p><Link to="/console" search={{ tab: "organizations" }} className="underline">Add a client</Link> and create their workspace first.</p>}</Panel>
      )}{filters}</>}>
        {data && <>
        {!data.projects.length && <Panel title="No projects yet"><p>Draft projects you create will appear here.</p></Panel>}
        {!!data.projects.length && !data.projects.some(matchesProject) && <Panel title="No matching projects"><p>Try a different search or status.</p></Panel>}
        <RecordPages label="projects" items={data.projects} identify={project => project.id} matches={matchesProject} filterKey={JSON.stringify([search, projectStatus])} render={project => <Panel title={project.title}>
          <p className="mb-4 text-sm text-muted-foreground">{name(project.organization_id)} · Revision {project.revision} · {project.published ? "Shared with client" : "Private draft"}</p>
          <p className="mb-4 break-words text-sm">Assigned clients: {data.clients.filter(client => client.organization_id === project.organization_id).map(client => client.name + (client.connected ? "" : " (pending verification)")).join(", ") || "No clients yet. Add a client to this organisation to enable access."}</p>
          <details className="workspace-disclosure"><summary>Client feedback and approvals</summary><div className="p-3"><FounderProjectReview data={data} project={project} /></div></details>
          <ProjectFilesDisclosure project={project} founder onChanged={() => void load()} />
          <details className="workspace-disclosure mt-3"><summary>Project details and visibility</summary><div className="p-3">
            <OperationForm onSaved={saved} build={form => ({ action: "save_project", organization: project.organization_id, record: project.id, revision: project.revision, title: text(form, "title"), scope: text(form, "scope"), preview_url: text(form, "preview_url"), due_date: text(form, "due_date"), status: text(form, "status"), published: form.has("published") })}
              pages={projectPages(<label className="field">Status<select name="status" defaultValue={project.status}>{["planning", "in_progress", "review", "complete"].map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label>, project)} />
          </div></details>
          <details className="workspace-disclosure mt-5"><summary>Publish updates and manage milestones</summary><div className="grid gap-6 p-3">
            {data.milestones.filter(m => m.project_id === project.id).map(m => <OperationForm key={m.id} title={m.title} onSaved={saved} build={form => ({ action: "set_milestone", organization: project.organization_id, record: m.id, completed: form.has("completed") })}><label className="flex items-center gap-3 text-sm"><input name="completed" type="checkbox" defaultChecked={m.completed} className="size-4" />Completed</label></OperationForm>)}
            <OperationForm title="Add a milestone" onSaved={saved} build={form => ({ action: "add_milestone", organization: project.organization_id, record: project.id, revision: project.revision, title: text(form, "title"), due_date: text(form, "due_date") })}><label className="field">Milestone title<input name="title" minLength={2} maxLength={160} required /></label><label className="field">Due date<input name="due_date" type="date" /></label></OperationForm>
            <OperationForm title="Write a project update" onSaved={saved} build={form => ({ action: "publish_update", organization: project.organization_id, record: project.id, revision: project.revision, body: text(form, "body"), published: form.has("published") })}><label className="field">Update<textarea name="body" maxLength={4000} required rows={4} /></label><label className="flex items-start gap-3 text-sm"><input type="checkbox" name="published" className="mt-1 size-4" />Share this update with the client</label></OperationForm>
            <ul className="grid gap-3">{data.updates.filter(u => u.project_id === project.id).map(u => <li key={u.id} className="min-w-0 rounded-xl border border-rule p-3"><Status>{u.published ? "Shared update" : "Staff only"}</Status><p className="mt-2 text-xs text-muted-foreground">{u.revision ? `Revision ${u.revision} · ` : ""}{dateLabel(u.created_at)} IST</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{u.body}</p></li>)}</ul>
          </div></details>
        </Panel>} />
        </>}
      </WorkspaceBoard>}
    {data && <>
      {view === "files" && <ProjectFileLibrary projects={data.projects} founder onChanged={() => void load()} />}
      {view === "overview" && <WorkspaceOverview workspace="founder" data={data} />}
      {view === "organizations" && <WorkspaceBoard tools={<>{filters}<Panel title="Client and organisation setup" accent><div className="workspace-card-stack"><details className="workspace-disclosure"><summary>Create an empty organisation</summary><div className="p-3"><OperationForm title="New client workspace" build={form => ({ action: "create_organization", name: text(form, "name") })} onSaved={saved}><label className="field">Organisation name<input name="name" minLength={2} maxLength={100} required /></label></OperationForm></div></details><details className="workspace-disclosure"><summary>Add a client</summary><div className="p-3"><OperationForm title="Client details and workspace access" organizations={data.organizations} onSaved={saved} build={form => ({ action: "create_client", organization: text(form, "organization") || null, name: text(form, "name"), email: text(form, "email"), phone: text(form, "phone"), company: text(form, "company"), role: text(form, "role") })}>
          <div className="grid gap-3 sm:grid-cols-2"><label className="field">Client name<input name="name" minLength={2} maxLength={100} required autoComplete="name" /></label><label className="field">Client email<input name="email" type="email" maxLength={160} required autoComplete="email" /></label><label className="field">Phone (optional)<input name="phone" type="tel" maxLength={40} autoComplete="tel" /></label><label className="field">Company (optional)<input name="company" maxLength={100} autoComplete="organization" /></label></div>
          <label className="field">Client organisation<select name="organization" defaultValue=""><option value="">Create a workspace for this client</option>{data.organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
          <label className="field">Workspace role<select name="role" defaultValue="owner"><option value="owner">Owner · can approve project revisions</option><option value="member">Member · shared work and feedback</option></select></label>
          <p className="text-sm text-muted-foreground">Verified clients connect immediately. New clients stay pending until they register and verify this exact email. Ask them to open <Link to="/login" className="underline">the account page</Link> to create their own password.</p>
        </OperationForm></div></details></div></Panel></>}>
        <div className="corbel-segmented justify-self-start" role="group" aria-label="Directory view">
          <button type="button" aria-pressed={directory === "clients"} onClick={() => setDirectory("clients")}>Clients</button>
          <button type="button" aria-pressed={directory === "organisations"} onClick={() => setDirectory("organisations")}>Organisations</button>
        </div>
        <div hidden={directory !== "clients"}><Panel title="Client directory"><p className="mb-4 text-sm text-muted-foreground">Access applies to every shared project in the client’s organisation. Keep separate clients in separate organisations.</p><RecordPages label="clients" items={data.clients} identify={client => client.id} matches={client => (!organization || client.organization_id === organization) && matches(client.name, client.email, client.company, name(client.organization_id))} filterKey={search} render={client => <article className="grid min-w-0 gap-3 workspace-inset border p-4"><div className="flex flex-wrap items-start justify-between gap-2"><h3 className="break-words font-semibold">{client.name}</h3><Status tone={client.connected ? "good" : "warn"}>{client.connected ? "Connected" : "Pending verification"}</Status></div><p className="break-all text-sm">{client.email}</p><p className="break-words text-sm text-muted-foreground">{name(client.organization_id)} · {client.role}{client.company ? " · " + client.company : ""}</p>{client.phone && <p className="break-words text-sm">{client.phone}</p>}<Link to="/console" search={{ tab: "projects" }} className={secondaryAction}>Manage projects</Link><details className="workspace-disclosure"><summary>Edit contact details</summary><div className="p-3"><OperationForm title="Update client contact" onSaved={saved} build={form => ({ action: "save_client", organization: client.organization_id, record: client.id, name: text(form, "name"), phone: text(form, "phone"), company: text(form, "company") })}><label className="field">Client name<input name="name" minLength={2} maxLength={100} required defaultValue={client.name} /></label><label className="field">Phone<input name="phone" type="tel" maxLength={40} defaultValue={client.phone} /></label><label className="field">Company<input name="company" maxLength={100} defaultValue={client.company} /></label><p className="text-sm text-muted-foreground">Email and access role stay fixed. To correct access, remove this client and add the correct email and role.</p></OperationForm></div></details><details className="workspace-disclosure"><summary>Remove workspace access</summary><div className="p-3"><OperationForm title={`Remove access for ${client.email}`} organizations={data.organizations} onSaved={saved} build={() => ({ action: "remove_client", organization: client.organization_id, record: client.id })}><p className="text-sm">Review this client and organisation carefully. Pending access will also be cancelled.</p></OperationForm></div></details></article>} />{!data.clients.some(client => (!organization || client.organization_id === organization) && matches(client.name, client.email, client.company, name(client.organization_id))) && <p>No clients match this view. Add a client above to begin.</p>}</Panel></div>

        <div hidden={directory !== "organisations"}><Panel title="Organisation directory"><RecordPages label="organisations" items={data.organizations} identify={org => org.id} matches={org => !organization || org.id === organization} render={org => <Panel title={org.name}>
          <ul className="mb-5 grid gap-2">{data.memberships.filter(m => m.organization_id === org.id).map(m => <li key={m.user_id} className="flex min-w-0 flex-wrap justify-between gap-2 text-sm"><span className="break-all">{m.email}</span><Status>{m.role}</Status></li>)}</ul>
          <p className="text-sm text-muted-foreground">Use Add a client above to add another person to this workspace. Every member can access its shared projects.</p>
        </Panel>} /></Panel></div>
      </WorkspaceBoard>}
      {view === "support" && <>{!data.tickets.length && <Panel title="No support tickets"><p>Client support requests appear here.</p></Panel>}<RecordPages label="tickets" items={data.tickets} identify={ticket => ticket.id} render={ticket => <Panel title={ticket.title}>{ticket.care_capability && <Status>{ticket.care_capability === "care_priority" ? "Priority care" : "Care update"}</Status>}<p className="mb-2 text-sm text-muted-foreground">{name(ticket.organization_id)} · {ticket.status.replaceAll("_", " ")}</p><p className="whitespace-pre-wrap break-words">{ticket.body}</p><ul className="my-4 grid gap-3">{data.comments.filter(c => c.ticket_id === ticket.id).map(c => <li key={c.id} className="whitespace-pre-wrap break-words rounded-xl bg-background/60 p-3 text-sm">{c.body}</li>)}</ul><OperationForm title="Reply to the client" onSaved={saved} build={form => ({ action: "reply_ticket", organization: ticket.organization_id, record: ticket.id, body: text(form, "body"), status: text(form, "status") })}><label className="field">Client-visible reply<textarea name="body" maxLength={4000} rows={4} required /></label><label className="field">Ticket status<select name="status" defaultValue={ticket.status}>{["open", "in_progress", "resolved", "closed"].map(status => <option key={status} value={status}>{status.replaceAll("_", " ")}</option>)}</select></label></OperationForm></Panel>} /></>}
      {view === "audit" && <Panel title="Studio activity"><p className="mb-4 text-sm text-muted-foreground">Latest 100 changes. Actor IDs identify the verified founder who made each change.</p>{!data.audit.length && <p>No changes recorded yet.</p>}<RecordPages label="activity" items={data.audit} identify={event => event.id} size={8} render={event => <article className="grid min-w-0 gap-1 py-4"><h3 className="font-medium capitalize">{event.action.replaceAll("_", " ")}</h3><p className="text-sm">{name(event.organization_id)} · {dateLabel(event.created_at)} IST</p><p className="break-all text-xs text-muted-foreground">Founder: {event.actor_id}</p></article>} /></Panel>}
    </>}
  </div>;
}

function projectPages(assignment: ReactNode, project?: FounderData["projects"][number]): FormPage[] {
  return [
    { title: "Project details", content: <>
      {assignment}
      <label className="field">Project title<input name="title" defaultValue={project?.title ?? ""} minLength={2} maxLength={160} required /></label>
      <label className="field">Due date<input name="due_date" type="date" defaultValue={project?.due_date ?? ""} /></label>
    </> },
    { title: "Scope and sharing", content: <>
      <label className="field">Confirmed scope<textarea name="scope" defaultValue={project?.scope ?? ""} maxLength={10000} rows={3} /></label>
      <label className="field">Work preview link (optional)<input name="preview_url" type="url" pattern="https://.*" maxLength={2048} placeholder="https://your-project-preview.com" defaultValue={project?.preview_url ?? ""} /></label>
      <p className="text-sm text-muted-foreground">Use an HTTPS preview that the client is permitted to open.</p>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="published" defaultChecked={project?.published ?? false} className="mt-1 size-4 shrink-0" />Share in Client Space</label>
      <p className="text-sm text-muted-foreground">{project ? "Save as shared and in review to request client approval. Saving starts a new revision. Use a project update to send a message without changing the revision." : "Only verified members of the selected organisation can see shared projects. Leave this unchecked to create a private draft."}</p>
    </> },
  ];
}

function FounderProjectReview({ data, project }: { data: FounderData; project: FounderData["projects"][number] }) {
  const feedback = data.feedback.filter(item => item.project_id === project.id);
  const approvals = data.approvals.filter(item => item.project_id === project.id);
  const approved = approvals.some(item => item.revision === project.revision);
  return <div className="mb-5 grid min-w-0 gap-4 workspace-inset border p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">Client reviews & approvals</h3><Status tone={approved ? "good" : project.published && project.status === "review" ? "warn" : "neutral"}>{approved ? `Revision ${project.revision} approved` : !project.published ? "Private draft" : project.status === "review" ? "Awaiting client approval" : "Review not requested"}</Status></div>
    {project.preview_url && <a className={secondaryAction} href={project.preview_url} target="_blank" rel="noopener noreferrer">Open work preview · revision {project.revision}</a>}
    <h4 className="font-medium">Client feedback</h4>
    {!feedback.length && <p className="text-sm text-muted-foreground">No feedback yet. Shared projects with review status accept client feedback.</p>}
    {feedback.map(item => <article key={item.id} className="min-w-0 rounded-xl border border-rule p-3"><p className="break-all text-sm font-medium">{item.actor_email}</p><p className="mt-1 text-xs text-muted-foreground">Revision {item.revision}{item.revision !== project.revision ? " · Previous revision" : " · Current revision"} · {dateLabel(item.created_at)} IST</p><p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.body}</p></article>)}
    <h4 className="font-medium">Approval history</h4>
    {!approvals.length && <p className="text-sm text-muted-foreground">No approvals recorded. Only an organisation owner can approve a revision.</p>}
    {approvals.map(item => <article key={item.id} className="min-w-0 rounded-xl border border-rule p-3"><Status tone={item.revision === project.revision ? "good" : "neutral"}>Revision {item.revision}{item.revision === project.revision ? " approved" : " · Previous approval"}</Status><p className="mt-2 break-all text-sm">{item.actor_email}</p><p className="mt-1 text-xs text-muted-foreground">{dateLabel(item.created_at)} IST</p></article>)}
    <p className="text-xs text-muted-foreground">History stays attached to its original revision. Refresh data after a client responds. Shared updates below let you respond without creating a new project revision.</p>
  </div>;
}
