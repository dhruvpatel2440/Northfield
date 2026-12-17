import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ArrowRight } from "lucide-react";
import { useState } from "react";
import { pageMeta, primaryAction, secondaryAction } from "@/components/site/Content";
import { PageIntro } from "@/components/site/PageIntro";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { formatInr } from "@/lib/mock/adapter";
import { type Billing } from "@/lib/pricing";
import { getPublishedPlans } from "@/lib/portfolio";

const questions = [
  ["How do setup and recurring fees work?", "Setup covers the initial build. The recurring price is the website care charge for the monthly or annual billing cycle."],
  ["What does annual billing include?", "The annual amount and included features follow the selected published plan version. Review its terms before creating an invoice."],
  ["Can I request more pages or revisions?", "Yes. Additional pages, features and revision rounds can be scoped separately in the project quote."],
  ["Are the domain and paid integrations included?", "Custom domains, ecommerce, major redesigns and paid third party services are quoted separately."],
  ["Can I get graphics without a website?", "Yes. Request a single project or a monthly design package with agreed formats and revision limits."],
  ["How do renewal and cancellation work?", "The scope and quote set the billing period, renewal date and cancellation terms before work begins."],
];

export const Route = createFileRoute("/pricing")({
  head: () => pageMeta("Pricing", "Compare illustrative website setup fees, monthly and annual plans, and custom design packages."),
  loader:()=>getPublishedPlans(),staleTime:0,component: Pricing,
});

function Pricing() {
  const plans=Route.useLoaderData();
  const [billing, setBilling] = useState<Billing>("monthly");
  return (
    <>
      <PageIntro eyebrow="Pricing" title={<><HeadingReveal text="Simple plans." /><br /><span className="kit-highlight"><HeadingReveal text="Real growth." accent delay={.2} /></span></>}>One setup fee and a separate care plan. Setup is confirmed in a project quote; care follows the published plan and accepted terms.</PageIntro>
      <section className="container-x section-space" aria-label="Website plans">
        <fieldset className="mb-7">
          <legend className="mb-3 text-sm font-semibold">Billing cycle</legend>
          <div className="flex flex-wrap gap-2">
            {(["monthly", "yearly"] as const).map((cycle) => <label key={cycle} className="toggle-label">
              <input type="radio" name="billing" checked={billing === cycle} onChange={() => setBilling(cycle)} /> {cycle === "monthly" ? "Monthly" : "Annual"}
            </label>)}
          </div>
        </fieldset>
        {!plans.length&&<p className="mb-6 text-muted-foreground">No care plans are currently published. Contact the studio for a reviewed scope.</p>}
        <div className="grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => <article key={plan.id} className="plan-card flex flex-col p-5 sm:p-6" data-featured={plan.id === "growth"}>
            <h2 className="font-display text-2xl font-medium">{plan.name}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{plan.description}</p>
            <p className="mt-6 font-display text-4xl tracking-tight" aria-live="polite"><span key={billing}>{formatInr((billing==="monthly"?plan.monthly_paise:plan.yearly_paise)/100)}</span><span className="ml-1 text-sm tracking-normal text-muted-foreground">/ {billing === "monthly" ? "month" : "year"}</span></p>
            <p className="mt-2 text-sm text-muted-foreground">{formatInr(plan.setup_paise/100)} indicative one time setup</p>
            {billing === "yearly" && plan.monthly_paise*12>plan.yearly_paise && <p className="mt-2 text-sm text-primary">Save {formatInr((plan.monthly_paise*12-plan.yearly_paise)/100)} per year at this rate.</p>}
            <ul className="my-6 space-y-3 border-t border-rule pt-5">{plan.features.map((feature) => <li key={feature} className="flex gap-2 text-sm"><Check size={17} className="shrink-0 text-primary" aria-hidden /> {feature}</li>)}</ul>
            {plan.intervals.includes(billing==="monthly"?1:12)?<Link to="/space" search={{ tab:"subscription",action:"subscribe",plan:plan.id,period:billing }} className={(plan.id === "growth" ? primaryAction : secondaryAction) + " mt-auto self-start"}>Choose {plan.name} <ArrowRight size={17} aria-hidden /></Link>:<p className="mt-auto text-sm">This billing period is unavailable.</p>}
          </article>)}
        </div>
        <div className="mt-7 grid gap-5 md:grid-cols-2">
          <article className="workspace-panel"><h2 className="font-display text-xl">Design packages</h2><p className="mt-2 text-muted-foreground">Illustrative ₹999 to ₹3,999 per month. Scope by formats, creative count and revision rounds.</p><Link to="/services/design" className="inline-link mt-3">View design services <ArrowRight size={16} aria-hidden /></Link></article>
          <article className="workspace-panel"><h2 className="font-display text-xl">Café Growth bundle</h2><p className="mt-2 text-muted-foreground">Illustrative ₹2,999 setup and ₹1,499 per month for website care and up to eight simple graphics within an agreed scope.</p><Link to="/book" className="inline-link mt-3">Discuss the bundle <ArrowRight size={16} aria-hidden /></Link></article>
        </div>
      </section>
      <section className="container-x border-t border-rule pb-16 pt-10">
        <h2 className="display-md mb-6">Common questions</h2>
        <div className="max-w-3xl space-y-3">{questions.map(([question, answer]) => <details key={question} className="rounded-lg border border-rule p-4">
          <summary className="cursor-pointer font-medium">{question}</summary><p className="mt-3 text-sm text-muted-foreground">{answer}</p>
        </details>)}</div>
      </section>
    </>
  );
}
