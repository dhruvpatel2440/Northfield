import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { pageMeta, primaryAction } from "@/components/site/Content";
import { Field, InputField, IntakeConsent, RequestLayout } from "@/components/site/RequestLayout";
import { useIntake } from "@/components/site/use-intake";
import { budgetRanges } from "@/lib/intake-contract";
import { listPlans } from "@/lib/mock/adapter";
import { validateBrief, type BriefInput, type Errors } from "@/lib/validation";

const services = [{ value: "web", label: "Website or digital menu" }, { value: "design", label: "Custom graphic design" }, { value: "both", label: "Website and design" }] as const;
type Service = typeof services[number]["value"];

export const Route = createFileRoute("/start")({
  validateSearch: ({ service, plan }): { service?: Service | undefined; plan?: string | undefined } => ({
    service: services.find((item) => item.value === service)?.value,
    plan: listPlans().find((item) => item.id === plan)?.id,
  }),
  head: () => pageMeta("Start a project brief", "Share your project goals, service needs, timeframe and budget."),
  component: Brief,
});

function Brief() {
  const { service, plan } = Route.useSearch();
  const selectedPlan = listPlans().find((item) => item.id === plan);
  const [values, setValues] = useState<BriefInput>({ name: "", email: "", business: "", service: service ?? "", details: "" });
  const [errors, setErrors] = useState<Errors<BriefInput>>({});
  const intake = useIntake("brief");
  const change = (field: keyof BriefInput, value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const updated = { ...previous };
      const message = validateBrief(next)[field];
      if (message) updated[field] = message;
      else delete updated[field];
      return updated;
    });
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateBrief(values);
    setErrors(validation);
    if (Object.keys(validation).length) {
      const first = Object.keys(validation)[0];
      event.currentTarget.querySelector<HTMLElement>("#brief-" + first)?.focus();
      return;
    }
    const optional = new FormData(event.currentTarget);
    if (!optional.has("consent")) {
      event.currentTarget.querySelector<HTMLInputElement>('input[name="consent"]')?.reportValidity();
      return;
    }
    void intake.submit({
      ...values,
      ...(selectedPlan && values.service === "web" ? { plan: selectedPlan.id } : {}),
      budget: String(optional.get("budget") ?? ""),
      targetDate: String(optional.get("targetDate") ?? ""),
      consent: optional.has("consent"),
    }, String(optional.get("website") ?? ""));
  }

  return (
    <RequestLayout kind="brief">
      {intake.reference ? <div role="status">
        <h2 className="display-md">Project brief received.</h2><p className="mt-3 break-words text-muted-foreground">Keep your reference for follow-up. {intake.reference}</p>
      </div> : (
        <form noValidate onSubmit={submit} className="grid gap-5 sm:grid-cols-2" aria-busy={intake.pending}>
          {selectedPlan && <p className="rounded-md border border-rule p-3 text-sm text-primary sm:col-span-2">Selected plan · {selectedPlan.name}</p>}
          <InputField name="brief-name" label="Your name" required autoComplete="off" maxLength={80} value={values.name} error={errors.name} onChange={(e) => change("name", e.target.value)} />
          <InputField name="brief-email" label="Email address" required type="email" autoComplete="off" maxLength={160} value={values.email} error={errors.email} onChange={(e) => change("email", e.target.value)} />
          <InputField name="brief-business" label="Business or organisation" required maxLength={100} value={values.business} error={errors.business} onChange={(e) => change("business", e.target.value)} />
          <Field name="brief-service" label="Service" error={errors.service}>
            <select id="brief-service" required value={values.service} onChange={(e) => change("service", e.target.value)} aria-invalid={!!errors.service} aria-describedby={errors.service ? "brief-service-error" : undefined}>
              <option value="">Choose a service</option>{services.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <label className="field">Budget range (optional)<select name="budget"><option value="">Choose a range</option>{budgetRanges.map((range) => <option key={range}>{range}</option>)}</select></label>
          <label className="field">Target date (optional)<input type="date" name="targetDate" /></label>
          <div className="sm:col-span-2"><Field name="brief-details" label="What would you like to make?" error={errors.details}>
            <textarea id="brief-details" required rows={5} maxLength={2000} placeholder="Describe your goal, audience and deliverables." value={values.details} onChange={(e) => change("details", e.target.value)}
              aria-invalid={!!errors.details} aria-describedby={errors.details ? "brief-details-error" : undefined} />
          </Field></div>
          <IntakeConsent />
          {intake.error && <p className="field-error sm:col-span-2" role="alert">{intake.error}</p>}
          <div className="sm:col-span-2"><button type="submit" className={primaryAction} disabled={intake.pending}>{intake.pending ? "Sending…" : "Send project brief"}</button></div>
        </form>
      )}
    </RequestLayout>
  );
}
