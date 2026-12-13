import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Download, FileText } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ArtCover } from "@/components/site/ArtCover";
import { EmptyState, primaryAction, secondaryAction } from "@/components/site/Content";
import { DemoNote } from "@/components/site/DemoNote";
import { ReferenceForm } from "@/components/site/ReferenceForm";
import { addRequest, demoActions, useDemoData, type DemoOrder, type DemoRequest } from "@/lib/demo-session";
import { formatInr, getProduct, listPlans, space } from "@/lib/mock/adapter";
import type { SpaceProject } from "@/lib/mock/types";
import { BillingStatus, Panel, Stat, Status } from "./Workspace";

export function ClientOverview() {
  const demo = useDemoData();
  const invoice = demo.invoices.find((item) => item.id === "NF-DEMO-0141");
  return (
    <>
      <dl className="client-overview-metrics">
        <Stat label="Projects in progress" value={space.projects.length} detail="Website and studio design" />
        <Stat label="Current plan" value={listPlans().find((plan) => plan.id === demo.currentPlan)?.name ?? "Growth"} detail="Ember & Oat sample account" />
        <Stat label="Current invoice" value={formatInr(invoice?.amountInr ?? 0)} detail={invoice?.status === "verified" ? "Demo payment verified" : "December website care"} />
      </dl>
      <div className="client-overview-panels mt-5 grid gap-5">
        <Panel title="Your next action">
          <p className="font-medium">Review the Ember & Oat website draft.</p>
          <p className="mb-4 mt-2 text-sm text-muted-foreground">The menu layout is ready for feedback before the revision round.</p>
          <Link to="/space" search={{ tab: "projects" }} className={primaryAction}>Review your projects <ArrowRight size={16} aria-hidden /></Link>
        </Panel>
        <Panel title="Quick access">
          <div className="flex flex-wrap gap-3">
            <Link to="/space" search={{ tab: "billing" }} className={secondaryAction}>View billing</Link>
            <Link to="/space" search={{ tab: "meetings" }} className={secondaryAction}>View meetings</Link>
            <Link to="/space" search={{ tab: "library" }} className={secondaryAction}>My Library</Link>
          </div>
        </Panel>
      </div>
    </>
  );
}

export function ClientWebsites() {
  const { currentPlan } = useDemoData();
  return (
    <Panel title="Ember & Oat website">
      <Status tone="warn">Draft review</Status>
      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold">Domain</dt><dd className="text-muted-foreground">Pending setup</dd></div>
        <div><dt className="font-semibold">Hosting</dt><dd className="text-muted-foreground">Sample staging</dd></div>
        <div><dt className="font-semibold">Care plan</dt><dd className="text-muted-foreground">{listPlans().find((plan) => plan.id === currentPlan)?.name ?? "Growth"}</dd></div>
        <div><dt className="font-semibold">Next milestone</dt><dd className="text-muted-foreground">Review the website draft</dd></div>
      </dl>
      <Link to="/work/$slug" params={{ slug: "ember-and-oat-cafe-menu" }} className="inline-link mt-5">View the café concept <ArrowRight size={16} aria-hidden /></Link>
    </Panel>
  );
}

const activity = {
  week: { visitors: 186, menuOpens: 114, enquiries: 7, days: [17, 19, 26, 22, 31, 39, 32] },
  month: { visitors: 781, menuOpens: 496, enquiries: 28, days: [156, 176, 217, 232] },
};

export function ClientAnalytics() {
  const [range, setRange] = useState<keyof typeof activity>("week");
  const stats = activity[range];
  const max = Math.max(...stats.days);
  return (
    <Panel title="Website activity">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <p className="text-sm text-muted-foreground">Illustrative activity for the Ember & Oat concept.</p>
        <label className="field">Date range<select value={range} onChange={(event) => setRange(event.target.value === "month" ? "month" : "week")}>
          <option value="week">Last 7 days</option><option value="month">Last 30 days</option>
        </select></label>
      </div>
      <dl className="mb-5 grid gap-3 sm:grid-cols-3">
        <Stat label="Website visitors" value={stats.visitors} />
        <Stat label="Menu opens" value={stats.menuOpens} />
        <Stat label="Enquiries" value={stats.enquiries} />
      </dl>
      <ul className="space-y-3 border-t border-rule pt-4" aria-label="Sample visitors by period">
        {stats.days.map((count, index) => <li key={index} className="grid grid-cols-[4.5rem_1fr_2rem] items-center gap-2 text-xs text-muted-foreground">
          <span>{range === "week" ? "Day " : "Week "}{index + 1}</span>
          <span className="h-2 rounded-full bg-background"><span className="block h-full rounded-full bg-primary/75" style={{ width: 100 * count / max + "%" }} /></span>
          <span className="text-right tabular-nums">{count}</span>
        </li>)}
      </ul>
    </Panel>
  );
}

export function ClientProjects() {
  return <div className="grid gap-5 xl:grid-cols-2">{space.projects.map((project) => <Project key={project.id} project={project} />)}</div>;
}

function Project({ project }: { project: SpaceProject }) {
  const { feedback, approved } = useDemoData();
  const [note, setNote] = useState("");
  const comments = feedback[project.id] ?? [];
  const isApproved = approved.includes(project.id);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (note.trim()) {
      demoActions.addFeedback(project.id, note.trim());
      setNote("");
    }
  }
  return (
    <Panel title={project.name}>
      <div className="flex flex-wrap items-center justify-between gap-3"><Status tone={isApproved ? "good" : "warn"}>{isApproved ? "Draft approved" : project.stage}</Status><span className="text-sm text-muted-foreground">{project.kind}</span></div>
      <label className="mt-5 block text-sm">Project progress · {project.progress}%<progress className="progress-bar mt-2" max={100} value={project.progress} /></label>
      <ul className="mt-5 divide-y divide-rule">
        {project.milestones.map((milestone) => <li key={milestone.title} className="flex items-start justify-between gap-3 py-3 text-sm">
          <span className="flex items-center gap-2">{milestone.done ? <Check size={16} className="text-primary" aria-label="Complete" /> : <span className="size-2 rounded-full border border-muted-foreground" aria-label="Upcoming" />}{milestone.title}</span>
          <span className="shrink-0 text-muted-foreground">{milestone.date}</span>
        </li>)}
      </ul>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <label className="field">Draft feedback<textarea rows={2} required maxLength={600} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Leave a sample comment" /></label>
        <div className="flex flex-wrap gap-2">
          <button className={secondaryAction} type="submit">Add feedback</button>
          {project.id === "p1" && !isApproved && <button type="button" className={primaryAction} onClick={() => demoActions.approveProject(project.id)}>Approve sample draft</button>}
        </div>
      </form>
      {comments.length > 0 && <ul className="mt-4 space-y-2" aria-label="Draft feedback">{comments.map((entry, index) => <li key={index} className="break-words rounded-md bg-background p-3 text-sm">{entry}</li>)}</ul>}
    </Panel>
  );
}

export function RequestDesk({ type }: { type: DemoRequest["type"] }) {
  const { requests } = useDemoData();
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [saved, setSaved] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !details.trim()) return;
    addRequest(type, title.trim(), details.trim());
    setTitle("");
    setDetails("");
    setSaved(true);
  }
  const matching = requests.filter((item) => item.type === type);
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
      <Panel title={type === "Design" ? "Design requests" : "Support tickets"}>
        {matching.length ? <ul className="divide-y divide-rule">{matching.map((item) => <li key={item.id} className="space-y-2 py-4 first:pt-0">
          <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="break-words font-medium">{item.title}</h3><Status tone={item.status === "Approved" || item.status === "Resolved" ? "good" : "neutral"}>{item.status}</Status></div>
          <p className="break-words text-sm text-muted-foreground">{item.details}</p>
          {type === "Design" && item.status === "Ready for review" && <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryAction} onClick={() => demoActions.updateRequest(item.id, "Approved")}>Approve sample design</button>
            <button type="button" className={secondaryAction} onClick={() => demoActions.updateRequest(item.id, "Revision requested")}>Request revision</button>
          </div>}
        </li>)}</ul> : <EmptyState title="None yet">Create a request to start this demo workflow.</EmptyState>}
      </Panel>
      <Panel title={type === "Design" ? "New design brief" : "Ask for support"}>
        <form onSubmit={submit} className="space-y-4">
          <label className="field">Title<input required maxLength={100} value={title} onChange={(e) => { setTitle(e.target.value); setSaved(false); }} /></label>
          <label className="field">{type === "Design" ? "Objective, format and deadline" : "What can we help with?"}<textarea required rows={4} maxLength={800} value={details} onChange={(e) => { setDetails(e.target.value); setSaved(false); }} /></label>
          <button type="submit" className={primaryAction}>Save sample request</button>
          {saved && <p className="text-sm text-primary" role="status">Sample request added.</p>}
        </form>
      </Panel>
    </div>
  );
}

export function ClientMeetings() {
  const { bookings } = useDemoData();
  return <Panel title="Meetings and notes"><ul className="divide-y divide-rule">
    {bookings.filter((item) => item.status !== "Cancelled").map((item) => <li className="py-3" key={item.id}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">Discovery call</h3><Status tone={item.status === "Confirmed" ? "good" : "warn"}>{item.status}</Status></div>
      <p className="mt-1 text-sm text-muted-foreground">{item.date} · {item.slot} IST</p>
    </li>)}
    {space.meetings.map((meeting) => <li className="py-3" key={meeting.id}><h3 className="font-medium">{meeting.title}</h3><p className="mt-1 text-sm text-muted-foreground">{meeting.when} IST · {meeting.with}</p>
      {meeting.notes && <details className="mt-2 text-sm"><summary className="min-h-10 cursor-pointer py-2 text-primary">Shared meeting notes</summary><p className="text-muted-foreground">{meeting.notes}</p></details>}
    </li>)}
  </ul></Panel>;
}

export function ClientFiles() {
  const { fileNames } = useDemoData();
  return <Panel title="Shared files">
    <DemoNote>Use a sample filename. This preview records the filename only.</DemoNote>
    <label className="field mb-4 mt-4">Choose a demo file<input type="file" onChange={(event) => {
      const selected = event.target.files?.[0];
      if (selected) demoActions.addFile(selected.name);
      event.target.value = "";
    }} /></label>
    <ul className="divide-y divide-rule">{[...fileNames.map((name) => ({ id: name, name, size: "Name only", updated: "Now" })), ...space.files].map((file) => (
      <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 break-all"><FileText size={16} className="shrink-0 text-primary" aria-hidden /> {file.name}</span><span className="text-muted-foreground">{file.size} · {file.updated}</span>
      </li>
    ))}</ul>
  </Panel>;
}

export function Messages({ writable = false }: { writable?: boolean }) {
  const { messages } = useDemoData();
  const [body, setBody] = useState("");
  return <Panel title="Project messages">
    <ul className="space-y-3">{messages.map((message) => <li key={message.id} className="rounded-md bg-background p-3 text-sm">
      <p className="font-medium">{message.from} <span className="ml-2 font-normal text-muted-foreground">{message.when}</span></p><p className="mt-1 break-words">{message.body}</p>
    </li>)}</ul>
    {writable && <form className="mt-5 space-y-3" onSubmit={(event) => {
      event.preventDefault();
      if (!body.trim()) return;
      demoActions.sendMessage(body.trim());
      setBody("");
    }}>
      <label className="field">Write a sample message<textarea value={body} required rows={3} maxLength={600} onChange={(event) => setBody(event.target.value)} /></label>
      <button className={primaryAction} type="submit">Add demo message</button>
    </form>}
  </Panel>;
}

export function ClientBilling() {
  const { invoices } = useDemoData();
  const ownInvoices = invoices.filter((item) => item.org === "Ember & Oat (sample)");
  return (
    <div className="grid gap-5">
      <Panel title="Plan and renewal"><Link to="/space" search={{tab:"subscription"}} className="inline-link">Manage your sample subscription <ArrowRight size={16} aria-hidden /></Link></Panel>
      {ownInvoices.map((invoice) => <Panel title={invoice.item} key={invoice.id}>
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{invoice.id} · Due {invoice.due}</p><BillingStatus status={invoice.status} /></div>
        <p className="my-3 font-display text-3xl">{formatInr(invoice.amountInr)}</p>
        {invoice.note && <p className="mb-3 text-sm text-muted-foreground">{invoice.note}</p>}
        {(invoice.status === "pending" || invoice.status === "rejected") && <><DemoNote>Simulated payment. Enter only a sample reference.</DemoNote><ReferenceForm kind="invoices" id={invoice.id} /></>}
        {invoice.status === "submitted" && <Link to="/console" search={{ tab: "billing" }} className="inline-link">Open sample payment review <ArrowRight size={16} aria-hidden /></Link>}
      </Panel>)}
    </div>
  );
}

export function ClientOrders({ library = false }: { library?: boolean }) {
  const { orders } = useDemoData();
  const visible = library ? orders.filter((order) => order.status === "verified") : orders;
  if (!visible.length) return <EmptyState title={library ? "Your library is empty" : "No demo orders yet"}>
    <p>{library ? "Verified demo orders appear here. Try a template pack to see how delivery works." : "Start a demo checkout from a pack to see it here."}</p>
    <Link to="/market" search={{}} className={secondaryAction}>Browse packs</Link>
  </EmptyState>;
  return <div className="grid gap-5 xl:grid-cols-2">{visible.map((order) => <OrderCard key={order.id} order={order} library={library} />)}</div>;
}

function OrderCard({ order, library }: { order: DemoOrder; library: boolean }) {
  const product = getProduct(order.slug);
  if (!product) return null;
  const download = "data:text/plain;charset=utf-8," + encodeURIComponent(product.name + "\nNorthfield Studio demo pack\n\n" + product.description + "\nSample license: " + product.license + "\nThis file is a sample pack guide.");
  return <Panel title={product.name}>
    <div className="flex flex-wrap items-start justify-between gap-2"><p className="break-all text-sm text-muted-foreground">{order.id} · {order.date}</p><BillingStatus status={order.status} /></div>
    {library ? (
      <div className="mt-4 flex flex-wrap items-start gap-4">
        <div className="w-24 shrink-0 overflow-hidden rounded-md"><ArtCover motif={product.motif} palette={product.palette} title={product.name} /></div>
        <div className="min-w-0 flex-1 basis-36">
          <p className="text-sm text-muted-foreground">{product.count} planned layouts · {product.license}</p>
          <a href={download} download={product.slug + "-sample-guide.txt"} className="inline-link mt-3"><Download size={16} aria-hidden /> Download sample guide</a>
        </div>
      </div>
    ) : <Link to="/checkout/status" search={{order:order.checkoutId ?? order.id}} className="inline-link mt-3">Open order details <ArrowRight size={16} aria-hidden /></Link>}
  </Panel>;
}
