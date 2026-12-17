import { useEffect, useState, type FormEvent } from "react";
import { primaryAction, secondaryAction } from "./Content";
import { Field, InputField, IntakeConsent } from "./RequestLayout";
import { useIntake } from "./use-intake";
import { useActionDraft } from "@/lib/action-drafts";
import { budgetRanges, bookingTimes, studioDate } from "@/lib/intake-contract";
import { listPlans } from "@/lib/mock/adapter";
import {
  validateBrief,
  validateBooking,
  type BriefInput,
  type BookingInput,
  type Errors,
} from "@/lib/validation";
import type { ClientProfile } from "@/lib/profile-contract";
const services = [
  { value: "web", label: "Website or digital menu" },
  { value: "design", label: "Custom graphic design" },
  { value: "both", label: "Website and design" },
] as const;
type FormIdentity = {
  accountId: string;
  profile: ClientProfile & { email: string };
};
export function IntakeEntry({
  kind,
  accountId,
  service,
  plan,
}: {
  kind: "brief" | "booking";
  accountId: string;
  service?: "web" | "design" | "both";
  plan?: string;
}) {
  const [profile, setProfile] = useState<FormIdentity["profile"]>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    fetch("/api/auth/profile", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.verified)
          throw new Error("Verify your account before submitting this form.");
        if (!controller.signal.aborted)
          setProfile({ ...result.profile, email: result.email });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            "Your profile could not be loaded. Retry loading your profile.",
          );
      });
    return () => controller.abort();
  }, [accountId, revision]);
  if (error) return <div className="grid gap-3"><p role="alert">{error}</p><button type="button" className={secondaryAction} onClick={()=>setRevision(value=>value+1)}>Retry profile</button></div>;
  if (!profile) return <p role="status">Loading your verified profile…</p>;
  return kind === "brief" ? (
    <BriefForm
      accountId={accountId}
      profile={profile}
      {...(service ? { service } : {})}
      {...(plan ? { plan } : {})}
    />
  ) : (
    <BookingForm accountId={accountId} profile={profile} />
  );
}
export function BriefForm({
  service,
  plan,
  accountId,
  profile,
}: FormIdentity & { service?: "web" | "design" | "both"; plan?: string }) {
  const selectedPlan = listPlans().find((item) => item.id === plan);
  const [values, setValues] = useActionDraft<
    BriefInput & { budget: string; targetDate: string }
  >(accountId, "brief", {
    name: profile.full_name.slice(0, 80),
    email: profile.email,
    business: profile.business_name,
    service: service ?? "",
    details: "",
    budget: "",
    targetDate: "",
  });
  const [errors, setErrors] = useState<Errors<BriefInput>>({});
  const intake = useIntake("brief", accountId);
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
      event.currentTarget
        .querySelector<HTMLElement>("#brief-" + first)
        ?.focus();
      return;
    }
    const optional = new FormData(event.currentTarget);
    if (!optional.has("consent")) {
      event.currentTarget
        .querySelector<HTMLInputElement>('input[name="consent"]')
        ?.reportValidity();
      return;
    }
    void intake.submit(
      {
        ...values,
        ...(selectedPlan && values.service === "web"
          ? { plan: selectedPlan.id }
          : {}),
        budget: String(optional.get("budget") ?? ""),
        targetDate: String(optional.get("targetDate") ?? ""),
        consent: optional.has("consent"),
      },
      String(optional.get("website") ?? ""),
    );
  }

  return (
    <>
      {intake.reference ? (
        <div role="status">
          <h2 className="display-md">Project brief received.</h2>
          <p className="mt-3 break-words text-muted-foreground">
            Keep your reference for follow-up. {intake.reference}
          </p>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={submit}
          className="grid gap-5 sm:grid-cols-2"
          aria-busy={intake.pending}
        >
          {selectedPlan && (
            <p className="rounded-md border border-rule p-3 text-sm text-primary sm:col-span-2">
              Selected plan · {selectedPlan.name}
            </p>
          )}
          <InputField
            name="brief-name"
            label="Your name"
            required
            autoComplete="off"
            maxLength={80}
            value={values.name}
            error={errors.name}
            onChange={(e) => change("name", e.target.value)}
          />
          <InputField
            name="brief-email"
            label="Email address"
            required
            type="email"
            readOnly
            autoComplete="off"
            maxLength={160}
            value={values.email}
            error={errors.email}
            onChange={(e) => change("email", e.target.value)}
          />
          <InputField
            name="brief-business"
            label="Business or organisation"
            required
            maxLength={100}
            value={values.business}
            error={errors.business}
            onChange={(e) => change("business", e.target.value)}
          />
          <Field name="brief-service" label="Service" error={errors.service}>
            <select
              id="brief-service"
              required
              value={values.service}
              onChange={(e) => change("service", e.target.value)}
              aria-invalid={!!errors.service}
              aria-describedby={
                errors.service ? "brief-service-error" : undefined
              }
            >
              <option value="">Choose a service</option>
              {services.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <label className="field">
            Budget range (optional)
            <select
              name="budget"
              value={values.budget}
              onChange={(event) =>
                setValues((previous) => ({
                  ...previous,
                  budget: event.target.value,
                }))
              }
            >
              <option value="">Choose a range</option>
              {budgetRanges.map((range) => (
                <option key={range}>{range}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Target date (optional)
            <input
              type="date"
              name="targetDate"
              value={values.targetDate}
              onChange={(event) =>
                setValues((previous) => ({
                  ...previous,
                  targetDate: event.target.value,
                }))
              }
            />
          </label>
          <div className="sm:col-span-2">
            <Field
              name="brief-details"
              label="What would you like to make?"
              error={errors.details}
            >
              <textarea
                id="brief-details"
                required
                rows={5}
                maxLength={2000}
                placeholder="Describe your goal, audience and deliverables."
                value={values.details}
                onChange={(e) => change("details", e.target.value)}
                aria-invalid={!!errors.details}
                aria-describedby={
                  errors.details ? "brief-details-error" : undefined
                }
              />
            </Field>
          </div>
          <IntakeConsent />
          {intake.error && (
            <p className="field-error sm:col-span-2" role="alert">
              {intake.error}
            </p>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              className={primaryAction}
              disabled={intake.pending}
            >
              {intake.pending ? "Sending…" : "Send project brief"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}

export function BookingForm({ accountId, profile }: FormIdentity) {
  const [values, setValues] = useActionDraft<BookingInput>(
    accountId,
    "booking",
    {
      name: profile.full_name.slice(0, 80),
      email: profile.email,
      phone: profile.phone,
      date: "",
      slot: "",
    },
  );
  const [errors, setErrors] = useState<Errors<BookingInput>>({});
  const intake = useIntake("booking", accountId);
  const change = (field: keyof BookingInput, value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const updated = { ...previous };
      const message = validateBooking(next, new Date(today + "T00:00:00"))[
        field
      ];
      if (message) updated[field] = message;
      else delete updated[field];
      return updated;
    });
  };
  const today = studioDate();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateBooking(values, new Date(today + "T00:00:00"));
    setErrors(validation);
    if (Object.keys(validation).length) {
      event.currentTarget
        .querySelector<HTMLElement>("#book-" + Object.keys(validation)[0])
        ?.focus();
      return;
    }
    const form = new FormData(event.currentTarget);
    if (!form.has("consent")) {
      event.currentTarget
        .querySelector<HTMLInputElement>('input[name="consent"]')
        ?.reportValidity();
      return;
    }
    void intake.submit(
      { ...values, consent: form.has("consent") },
      String(form.get("website") ?? ""),
    );
  }

  return (
    <>
      {intake.reference ? (
        <div role="status">
          <h2 className="display-md">Booking request received.</h2>
          <p className="mt-3 break-words text-muted-foreground">
            Your preferred time is awaiting studio confirmation. Keep this
            reference for follow-up. {intake.reference}
          </p>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={submit}
          className="grid gap-5 sm:grid-cols-2"
          aria-busy={intake.pending}
        >
          <InputField
            name="book-name"
            label="Your name"
            required
            autoComplete="off"
            maxLength={80}
            value={values.name}
            error={errors.name}
            onChange={(e) => change("name", e.target.value)}
          />
          <InputField
            name="book-email"
            label="Email address"
            required
            type="email"
            readOnly
            autoComplete="off"
            maxLength={160}
            value={values.email}
            error={errors.email}
            onChange={(e) => change("email", e.target.value)}
          />
          <InputField
            name="book-phone"
            label="Phone (optional)"
            type="tel"
            maxLength={18}
            value={values.phone}
            error={errors.phone}
            onChange={(e) => change("phone", e.target.value)}
          />
          <InputField
            name="book-date"
            label="Preferred date"
            type="date"
            required
            min={today}
            value={values.date}
            error={errors.date}
            onChange={(e) => change("date", e.target.value)}
          />
          <Field
            name="book-slot"
            label="Preferred time (India Standard Time)"
            error={errors.slot}
          >
            <select
              id="book-slot"
              required
              value={values.slot}
              onChange={(e) => change("slot", e.target.value)}
              aria-invalid={!!errors.slot}
              aria-describedby={errors.slot ? "book-slot-error" : undefined}
            >
              <option value="">Choose a time</option>
              {bookingTimes.map((time) => (
                <option key={time} value={time}>
                  {time} IST
                </option>
              ))}
            </select>
          </Field>
          <IntakeConsent />
          {intake.error && (
            <p className="field-error sm:col-span-2" role="alert">
              {intake.error}
            </p>
          )}
          <div className="sm:col-span-2">
            <button
              type="submit"
              className={primaryAction}
              disabled={intake.pending}
            >
              {intake.pending ? "Sending…" : "Request a booking"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
