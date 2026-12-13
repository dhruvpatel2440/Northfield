import { Link } from "@tanstack/react-router";
import { ArrowRight, CreditCard, IndianRupee, ShoppingBag, Users } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { EmptyState, primaryAction, secondaryAction } from "@/components/site/Content";
import { DemoNote } from "@/components/site/DemoNote";
import { demoActions, groupCheckouts, orderAmount, reviewReference, useDemoData, type DemoRequest } from "@/lib/demo-session";
import { consoleData, formatInr, getProduct } from "@/lib/mock/adapter";
import type { InvoiceStatus, Lead } from "@/lib/mock/types";
import { Count } from "@/components/ui/corbel-sales-dashboard";
import { BillingStatus, Panel, Status } from "./Workspace";

export function FounderOverview() {
  const data = useDemoData();
  const checkouts = groupCheckouts(data.orders).map(({id,items}) => ({
    id, status: items[0]!.status, amountInr: items.reduce((sum, item) => sum + orderAmount(item), 0),
  }));
  const payments = [...data.invoices, ...checkouts];
  const due = payments.filter((item) => item.status === "submitted").length;
  const received = payments.reduce((sum, item) => sum + (item.status === "verified" ? item.amountInr : 0), 0);
  const metrics = [
    {label:"Verified receipts", value:received, format:formatInr, icon:IndianRupee, tone:"lime", tab:"billing"},
    {label:"Payment reviews", value:due, format:Math.round, icon:CreditCard, tone:"glass", tab:"billing"},
    {label:"Checkouts", value:checkouts.length, format:Math.round, icon:ShoppingBag, tone:"lavender", tab:"orders"},
    {label:"New leads", value:data.leads.filter((lead) => lead.stage === "New").length, format:Math.round, icon:Users, tone:"glass", tab:"leads"},
  ] as const;
  return (
    <>
      <dl className="corbel-metrics">
        {metrics.map(({label,value,format,icon:Icon,tone,tab}, index) => <motion.div key={label}
          className="corbel-metric" data-tone={tone}
          initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} transition={{duration:.4,delay:index*.045}}>
          <dt>{label}</dt>
          <dd><Count value={value} format={format} /></dd>
          <Link to="/console" search={{tab}} className="corbel-metric-link" aria-label={`Open ${label.toLowerCase()}`}><Icon size={19} aria-hidden /></Link>
        </motion.div>)}
      </dl>
      <div className="corbel-overview-grid">
        <PaymentBreakdown orders={checkouts} invoices={data.invoices} />
        <Panel title="Today’s queue">
          <ul className="divide-y divide-rule">
            <li className="flex flex-wrap items-center justify-between gap-3 py-3"><span>Review new project briefs</span><Link to="/console" search={{ tab: "leads" }} className="inline-link">Open leads <ArrowRight size={16} aria-hidden /></Link></li>
            <li className="flex flex-wrap items-center justify-between gap-3 py-3"><span>Reconcile sample references</span><Link to="/console" search={{ tab: "billing" }} className="inline-link">Open billing <ArrowRight size={16} aria-hidden /></Link></li>
          </ul>
        </Panel>
        <Panel title="Upcoming meetings" className="corbel-upcoming">
          <p className="text-sm text-muted-foreground">{data.bookings.filter((booking) => booking.status === "Requested").length} new requests to schedule.</p>
          <ul className="my-3 space-y-2">{consoleData.meetings.slice(0, 1).map((meeting) => <li key={meeting.id} className="rounded-md bg-background p-3 text-sm">{meeting.title}<span className="ml-2 text-muted-foreground">{meeting.when} IST</span></li>)}</ul>
          <Link to="/console" search={{ tab: "meetings" }} className="inline-link">Review schedule <ArrowRight size={16} aria-hidden /></Link>
        </Panel>
      </div>
    </>
  );
}

const breakdownLabels = [
  {key:"verified", label:"Verified"}, {key:"submitted", label:"Awaiting review"},
  {key:"pending", label:"Pending"}, {key:"rejected", label:"Rejected"},
] as const;
type PaymentRow = {status: InvoiceStatus; amountInr: number};

function PaymentBreakdown({ orders, invoices }: {orders: PaymentRow[]; invoices: PaymentRow[]}) {
  const [scope, setScope] = useState<"all" | "orders" | "invoices">("all");
  const reduced = useReducedMotion();
  const records = scope === "orders" ? orders : scope === "invoices" ? invoices : [...orders, ...invoices];
  return <Panel title="Payment breakdown" className="corbel-breakdown">
    <div role="group" aria-label="Payment breakdown scope" className="corbel-segmented">
      {([["all","All"], ["orders","Orders"], ["invoices","Invoices"]] as const).map(([key,label]) => <button type="button"
        key={key} aria-pressed={scope === key} onClick={() => setScope(key)}>{label}</button>)}
    </div>
    <div className="mt-4">
      {records.length ? <ul className="corbel-bars">
        {breakdownLabels.map(({key,label}) => {
          const count = records.filter((record) => record.status === key).length;
          return <li key={key} data-status={key}>
            <span>{label}</span>
            <span aria-hidden className="corbel-bar-track"><motion.span initial={false}
              animate={{scaleX:count / records.length}} transition={reduced ? {duration:0} : {type:"spring",stiffness:220,damping:28}} /></span>
            <strong>{count}</strong>
          </li>;
        })}
      </ul> : <EmptyState title="No orders yet">Checkouts from Northfield Market will appear here.</EmptyState>}
    </div>
  </Panel>;
}

const stages: Lead["stage"][] = ["New", "Contacted", "Call booked", "Proposal"];
export function FounderLeads() {
  const { leads } = useDemoData();
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("");
  const results = leads.filter((lead) => (!stage || stage === lead.stage) &&
    [lead.name, lead.business, lead.interest].some((text) => text.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <Panel title="Lead pipeline">
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <label className="field">Search leads<input type="search" value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} /></label>
        <label className="field">Filter by stage<select value={stage} onChange={(event) => setStage(event.target.value)}><option value="">All stages</option>{stages.map((item) => <option key={item}>{item}</option>)}</select></label>
      </div>
      {results.length ? <div className="workflow-grid">{stages.filter((lane) => !stage || lane === stage).map((lane) => {
        const leadsInStage = results.filter((lead) => lead.stage === lane);
        return <section className="workflow-lane" key={lane} aria-label={lane}>
        <h3 className="workflow-heading"><span>{lane}</span><span aria-label={`${leadsInStage.length} leads`}>{leadsInStage.length}</span></h3>
        {leadsInStage.length ? <ul className="grid gap-2">{leadsInStage.map((lead) => (
        <li key={lead.id} className="workflow-card">
          <div className="min-w-0"><h3 className="break-words font-medium">{lead.business}</h3><p className="mt-1 break-words text-sm text-muted-foreground">{lead.name} · {lead.age}</p></div>
          <div><p className="text-sm">{lead.interest}</p><p className="mt-1 text-sm text-muted-foreground">{lead.nextStep}</p></div>
          <label className="field">Stage<span className="sr-only"> for {lead.business}</span><select value={lead.stage} onChange={(event) => {
            const next = stages.find((item) => item === event.target.value);
            if (next) demoActions.assignLead(lead.id, next);
          }}>{stages.map((item) => <option key={item}>{item}</option>)}</select></label>
          {lead.brief && <details className="rounded-md bg-background px-3 py-2 text-sm md:col-span-full">
            <summary className="min-h-9 cursor-pointer py-2 text-primary">Read sample brief</summary>
            <p className="break-words pb-2 text-muted-foreground">{lead.brief.details}</p>
            <p className="pb-2 text-muted-foreground">{[lead.brief.budget, lead.brief.targetDate].filter(Boolean).join(" · ")}</p>
          </details>}
        </li>
        ))}</ul> : <p className="p-2 text-sm text-muted-foreground">No leads</p>}
        </section>;
      })}</div> : <EmptyState title="No matching leads">Try a different search or stage.</EmptyState>}
    </Panel>
  );
}

export function FounderOrganisations() {
  const [query, setQuery] = useState("");
  const results = consoleData.orgs.filter((org) => [org.name, org.sector, org.plan].some((field) => field.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <Panel title="Client organisations">
      <label className="field mb-5 max-w-md">Search organisations<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {results.length ? <ul className="divide-y divide-rule">{results.map((org) => (
        <li className="workspace-record" key={org.id}>
          <div><h3 className="font-medium">{org.name}</h3><p className="mt-1 text-sm text-muted-foreground">{org.sector} · {org.plan === "—" ? "No plan" : org.plan} · {org.projects} projects</p></div>
          <Status tone={org.status === "Active" ? "good" : "neutral"}>{org.status}</Status>
        </li>
      ))}</ul> : <EmptyState title="No matching organisations">Try a different name, sector or plan.</EmptyState>}
    </Panel>
  );
}

export function FounderProjects() {
  const { feedback, approved } = useDemoData();
  return <div className="grid gap-5 xl:grid-cols-2">{consoleData.projects.map((project) => (
    <Panel title={project.name} key={project.id}>
      <Status tone={approved.includes(project.id) ? "good" : "warn"}>{approved.includes(project.id) ? "Draft approved" : project.stage}</Status>
      <ul className="mt-4 space-y-2 text-sm">{project.milestones.map((milestone) => <li key={milestone.title}>{milestone.title} <span className="text-muted-foreground">· {milestone.date} · {milestone.done ? "Complete" : "Upcoming"}</span></li>)}</ul>
      {feedback[project.id]?.length ? <div className="mt-4 border-t border-rule pt-3"><h3 className="text-sm font-semibold">Client feedback</h3><ul className="mt-2 space-y-2 text-sm text-muted-foreground">{feedback[project.id]?.map((item, index) => <li className="break-words" key={index}>{item}</li>)}</ul></div> : null}
    </Panel>
  ))}</div>;
}

const nextDesign: Partial<Record<DemoRequest["status"], DemoRequest["status"]>> = { Requested: "In progress", "In progress": "Ready for review", "Revision requested": "In progress" };
const nextSupport: Partial<Record<DemoRequest["status"], DemoRequest["status"]>> = { Requested: "In progress", "In progress": "Resolved" };

const designLanes: { name: string; states: DemoRequest["status"][] }[] = [
  {name:"Requested", states:["Requested"]},
  {name:"In progress", states:["In progress", "Revision requested"]},
  {name:"Review", states:["Ready for review"]},
  {name:"Approved", states:["Approved"]},
];

export function FounderRequests({ kind }: { kind: DemoRequest["type"] }) {
  const { requests } = useDemoData();
  const filtered = requests.filter((item) => item.type === kind);
  if (kind === "Design") return <Panel title="Design workflow">
    <div className="workflow-grid">{designLanes.map(({name,states}) => {
      const inLane = filtered.filter((request) => states.includes(request.status));
      return <section className="workflow-lane" key={name} aria-label={name}>
        <h3 className="workflow-heading"><span>{name}</span><span>{inLane.length}</span></h3>
        {inLane.length ? <ul className="grid gap-2">{inLane.map((item) => <RequestCard key={item.id} item={item} />)}</ul>
          : <p className="p-2 text-sm text-muted-foreground">No requests</p>}
      </section>;
    })}</div>
  </Panel>;
  return (
    <Panel title="Support workflow">
      {filtered.length ? <ul className="divide-y divide-rule">
        {filtered.map((item) => <RequestCard key={item.id} item={item} />)}
      </ul> : <EmptyState title="Nothing in this queue">Requests submitted in Client Space appear here.</EmptyState>}
    </Panel>
  );
}

function RequestCard({item}: {item: DemoRequest}) {
  const next = (item.type === "Design" ? nextDesign : nextSupport)[item.status];
  return <li className={item.type === "Design" ? "workflow-card" : "space-y-2 py-4"}>
    <div className="flex flex-wrap justify-between gap-2"><h4 className="break-words font-semibold">{item.title}</h4><Status>{item.status}</Status></div>
    <p className="break-words text-sm text-muted-foreground">{item.details}</p>
    {next && <button type="button" className={secondaryAction + " justify-self-start"} onClick={() => demoActions.updateRequest(item.id, next)}>Mark {next.toLowerCase()}</button>}
  </li>;
}

export function FounderBilling() {
  const { invoices, orders } = useDemoData();
  return (
    <div className="grid gap-5">
      <DemoNote>Sample reconciliation. Verify or reject references to update the customer’s demo status.</DemoNote>
      <Panel title="Template order payments">
        {orders.length ? <ul className="divide-y divide-rule">{groupCheckouts(orders).map(({id,items}) => {
          const order = items[0]!;
          const total = items.reduce((sum,item) => sum + orderAmount(item),0);
          return <li key={id} className="space-y-3 py-4 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">{items.map((item) => getProduct(item.slug)?.name ?? item.slug).join(", ")}</h3><BillingStatus status={order.status} /></div>
            <p className="text-sm text-muted-foreground">{id} · {formatInr(total)} {order.reference && "· " + order.reference}</p>
            {order.receiptName && <p className="break-words text-sm text-muted-foreground">Sample receipt filename · {order.receiptName}</p>}
            {order.status === "submitted" && <ReviewButtons id={id} kind="orders" />}
          </li>;
        })}</ul> : <EmptyState title="No template orders">Submit a sample reference from the template checkout to try the review queue.</EmptyState>}
      </Panel>
      <Panel title="Service invoices">
        <ul className="divide-y divide-rule">{invoices.map((invoice) => <li key={invoice.id} className="space-y-2 py-4 first:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-medium">{invoice.item}</h3><BillingStatus status={invoice.status} /></div>
          <p className="text-sm text-muted-foreground">{invoice.org} · {invoice.id} · {formatInr(invoice.amountInr)}</p>
          {invoice.reference && <p className="break-all text-sm text-muted-foreground">Sample reference {invoice.reference}</p>}
          {invoice.status === "submitted" && <ReviewButtons id={invoice.id} kind="invoices" />}
        </li>)}</ul>
      </Panel>
    </div>
  );
}

function ReviewButtons({ kind, id }: { kind: "invoices" | "orders"; id: string }) {
  return <details className="workspace-disclosure">
    <summary className="font-semibold">Review sample reference</summary>
    <div className="flex flex-wrap gap-3 px-3 pb-3">
    <button type="button" className={primaryAction} onClick={() => reviewReference(kind, id, "verified")}>Verify sample reference</button>
    <button type="button" className={secondaryAction} onClick={() => reviewReference(kind, id, "rejected")}>Reject sample reference</button>
    </div>
  </details>;
}

export function FounderMeetings() {
  const { bookings } = useDemoData();
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Panel title="Discovery call requests">
        {bookings.length ? <ul className="divide-y divide-rule">{bookings.map((booking) => <li key={booking.id} className="space-y-2 py-4 first:pt-0">
          <div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{booking.date} · {booking.slot} IST</p><Status tone={booking.status === "Confirmed" ? "good" : "neutral"}>{booking.status}</Status></div>
          <p className="text-sm text-muted-foreground">{booking.id}</p>
          {booking.status === "Requested" && <div className="flex flex-wrap gap-2">
            <button type="button" className={primaryAction} onClick={() => demoActions.manageBooking(booking.id, "Confirmed")}>Confirm sample booking</button>
            <button type="button" className={secondaryAction} onClick={() => demoActions.manageBooking(booking.id, "Cancelled")}>Cancel request</button>
          </div>}
        </li>)}</ul> : <EmptyState title="No new booking requests">Requests from the booking form appear here.</EmptyState>}
      </Panel>
      <Panel title="Sample schedule"><ul className="divide-y divide-rule">{consoleData.meetings.map((meeting) => <li key={meeting.id} className="py-3">
        <h3 className="font-medium">{meeting.title}</h3><p className="mt-1 text-sm text-muted-foreground">{meeting.when} IST</p>
        {meeting.notes && <p className="mt-2 text-sm">{meeting.notes}</p>}
      </li>)}</ul></Panel>
    </div>
  );
}

export function FounderPublishing({ kind }: { kind: "market" | "portfolio" }) {
  const data = useDemoData();
  const [query, setQuery] = useState("");
  const isMarket = kind === "market";
  const hidden = isMarket ? data.hiddenProducts : data.hiddenProjects;
  const records = (isMarket
    ? consoleData.products.map((product) => ({ slug: product.slug, title: product.name, meta: formatInr(product.priceInr) + " · " + product.category }))
    : consoleData.caseStudies.map((project) => ({ slug: project.slug, title: project.title, meta: project.discipline + " · Concept work" })))
    .filter((record) => [record.title,record.meta].some((value) => value.toLowerCase().includes(query.trim().toLowerCase())));
  return (
    <Panel title={isMarket ? "Template catalogue" : "Case studies"}>
      <label className="field mb-5 max-w-md">Search {isMarket ? "templates" : "case studies"}<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      {records.length === 0 && <EmptyState title="No matching entries">Try a different title or category.</EmptyState>}
      <ul className="divide-y divide-rule">{records.map((record) => {
        const isHidden = hidden.includes(record.slug);
        return <li key={record.slug} className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0"><h3 className="font-medium">{record.title}</h3><p className="mt-1 text-sm text-muted-foreground">{record.meta}</p></div>
          <div className="flex flex-wrap items-center gap-3">
            <Status tone={isHidden ? "neutral" : "good"}>{isHidden ? "Hidden" : "Visible"}</Status>
            {!isHidden && (isMarket
              ? <Link to="/market/$slug" params={{slug:record.slug}} className="inline-link">Preview</Link>
              : <Link to="/work/$slug" params={{slug:record.slug}} className="inline-link">Preview</Link>)}
            <button className={secondaryAction} type="button" aria-label={(isHidden ? "Restore " : "Hide ") + record.title} onClick={() => demoActions.toggleVisibility(isMarket ? "hiddenProducts" : "hiddenProjects", record.slug)}>{isHidden ? "Restore" : "Hide"}</button>
          </div>
        </li>;
      })}</ul>
    </Panel>
  );
}

export function FounderSettings() {
  const { acceptingBriefs } = useDemoData();
  return <div className="grid gap-5">
    <Panel title="Project brief intake">
      <label className="toggle-label"><input type="checkbox" checked={acceptingBriefs} onChange={() => demoActions.toggleBriefs()} /> Accept sample project briefs</label>
    </Panel>
    <Panel title="Reset local demo">
      <details><summary className="cursor-pointer font-medium">Restore the original sample data</summary><p className="my-3 text-sm text-muted-foreground">This clears the sample requests, orders and changes saved in this browser.</p>
        <button type="button" className={secondaryAction} onClick={(event) => { demoActions.reset(); event.currentTarget.closest("details")?.removeAttribute("open"); }}>Reset demo data</button>
      </details>
    </Panel>
  </div>;
}

export function FounderAudit() {
  const { audit } = useDemoData();
  return <Panel title="Activity log"><ul className="divide-y divide-rule">
    {audit.map((entry) => <li className="py-3" key={entry.id}><p className="break-words font-medium">{entry.action}</p><p className="mt-1 text-sm text-muted-foreground">{entry.actor} · {entry.when}</p></li>)}
  </ul></Panel>;
}
