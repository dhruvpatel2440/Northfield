import { Link } from "@tanstack/react-router";
import { ArrowRight, PackageCheck } from "lucide-react";
import { useState } from "react";
import { EmptyState, primaryAction, secondaryAction } from "@/components/site/Content";
import { DemoNote } from "@/components/site/DemoNote";
import { CorbelSheet } from "@/components/ui/corbel-sales-dashboard";
import { demoActions, groupCheckouts, orderAmount, useDemoData } from "@/lib/demo-session";
import { formatInr, getProduct, listPlans } from "@/lib/mock/adapter";
import { BillingStatus, Panel, Stat, Status } from "./Workspace";

export function Subscription({ founder = false }: { founder?: boolean }) {
  const { currentPlan, requestedPlan } = useDemoData();
  const plans = listPlans();
  const active = plans.find((plan) => plan.id === currentPlan) ?? plans[0]!;
  const requested = plans.find((plan) => plan.id === requestedPlan);
  return <div className="workspace-stack">
    <dl className="grid gap-4 sm:grid-cols-3">
      <Stat label="Current plan" value={active.name} />
      <Stat label="Sample monthly rate" value={formatInr(active.monthlyInr)} />
      <Stat label="Renewal" value="Manual" detail="Automatic debit disabled" />
    </dl>
    {requested && <Panel title="Pending plan change">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="font-semibold">{active.name} <ArrowRight size={16} className="inline" aria-hidden /> {requested.name}</p>
        <Status tone="warn">Awaiting review</Status>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        {founder ? <>
          <button type="button" className={primaryAction} onClick={() => demoActions.reviewPlan(true)}>Approve plan change</button>
          <button type="button" className={secondaryAction} onClick={() => demoActions.reviewPlan(false)}>Decline request</button>
        </> : <button type="button" className={secondaryAction} onClick={() => demoActions.requestPlan(null)}>Withdraw request</button>}
      </div>
    </Panel>}
    <section aria-label="Website care plans" className="grid gap-4 xl:grid-cols-3">
      {plans.map((plan) => <article className="plan-card flex flex-col p-5" data-featured={plan.id === active.id} key={plan.id}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold">{plan.name}</h2>
          {plan.id === active.id && <Status tone="good">Current</Status>}
        </div>
        <p className="mt-4 font-display text-3xl font-bold">{formatInr(plan.monthlyInr)}<span className="text-sm"> / month</span></p>
        <ul className="my-5 list-inside list-disc space-y-2 border-t border-rule pt-4 text-sm">{plan.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        {!founder && plan.id !== active.id && <button type="button" className={secondaryAction + " mt-auto self-start"} disabled={plan.id === requestedPlan} onClick={() => demoActions.requestPlan(plan.id)}>
          {plan.id === requestedPlan ? "Requested" : `Request ${plan.name}`}
        </button>}
      </article>)}
    </section>
    <DemoNote>Plan changes are saved in this browser. Existing sample invoices keep their original amounts.</DemoNote>
  </div>;
}

export function FounderOrders() {
  const { orders } = useDemoData();
  const [filter, setFilter] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const grouped = groupCheckouts(orders);
  const detail = grouped.find((checkout) => checkout.id === openId);
  const order = detail?.items[0];
  const checkouts = grouped
    .filter(({items}) => !filter || items[0]?.status === filter);

  return <Panel title="Orders and entitlements">
    <label className="field mb-5 max-w-xs">Payment status<select value={filter} onChange={(event) => setFilter(event.target.value)}>
      <option value="">All statuses</option><option value="pending">Pending</option><option value="submitted">Awaiting review</option><option value="verified">Verified</option><option value="rejected">Rejected</option>
    </select></label>
    {checkouts.length ? <ul className="divide-y divide-rule">
      {checkouts.map(({id, items}) => {
        const checkout = items[0]!;
        return <li key={id} className="workspace-record">
          <div className="min-w-0">
            <p className="font-mono text-xs text-muted-foreground">{id} · {checkout.date}</p>
            <h3 className="mt-1 font-semibold">{items.map((item) => getProduct(item.slug)?.name ?? item.slug).join(", ")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{formatInr(items.reduce((sum,item) => sum + orderAmount(item),0))}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3"><BillingStatus status={checkout.status} />
            {checkout.status === "verified" && <span className="inline-flex items-center gap-1 text-sm font-semibold"><PackageCheck size={17} /> Library access granted</span>}
          </div>
          <button type="button" className="inline-link" onClick={() => setOpenId(id)}>View order details <ArrowRight size={16} aria-hidden /></button>
        </li>;
      })}
    </ul> : <EmptyState title="No matching orders">Started checkouts appear here.</EmptyState>}
    <CorbelSheet open={!!detail} title="Order details" onClose={() => setOpenId(null)}>
      {detail && order && <>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-xs text-muted-foreground">{detail.id} · {order.date}</p>
          <BillingStatus status={order.status} />
        </div>
        <ul className="checkout-lines mt-4">
          {detail.items.map((item) => <li key={item.id}>
            <span>{getProduct(item.slug)?.name ?? item.slug}</span><strong>{formatInr(orderAmount(item))}</strong>
          </li>)}
        </ul>
        <p className="mt-4 flex justify-between gap-3 font-semibold"><span>Total</span><span>{formatInr(detail.items.reduce((sum,item) => sum + orderAmount(item),0))}</span></p>
        {order.reference && <p className="mt-4 text-sm text-muted-foreground">Reference {order.reference}</p>}
        {order.status === "submitted" && <Link to="/console" search={{tab:"billing"}} className={primaryAction + " mt-5"}
          onClick={() => setOpenId(null)}>Review reference <ArrowRight size={16} aria-hidden /></Link>}
      </>}
    </CorbelSheet>
  </Panel>;
}

export function FounderEmail() {
  const { messages } = useDemoData();
  const [query, setQuery] = useState("");
  const results = messages.filter(({from, body}) => (from + " " + body).toLowerCase().includes(query.trim().toLowerCase()));
  return <Panel title="Studio communications">
    <label className="field mb-5 max-w-md">Search sample messages<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
    {results.length ? <ul className="divide-y divide-rule">{results.map((message) => <li key={message.id} className="py-2">
      <details className="workspace-disclosure"><summary>
        <span><strong>{message.from}</strong><span className="ml-2 text-sm text-muted-foreground">{message.when}</span></span>
        <Status>Local record</Status>
      </summary><p className="break-words px-3 pb-4 text-sm">{message.body}</p></details>
    </li>)}</ul> : <EmptyState title="No matching messages">Try a different sender or keyword.</EmptyState>}
    <DemoNote className="mt-5">Email provider is disconnected. This screen shows the messages saved in the demo workspace.</DemoNote>
  </Panel>;
}
