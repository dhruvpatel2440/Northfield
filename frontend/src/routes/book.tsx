import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { pageMeta, primaryAction } from "@/components/site/Content";
import { Field, InputField, IntakeConsent, RequestLayout } from "@/components/site/RequestLayout";
import { useIntake } from "@/components/site/use-intake";
import { bookingTimes, studioDate } from "@/lib/intake-contract";
import { validateBooking, type BookingInput, type Errors } from "@/lib/validation";

export const Route = createFileRoute("/book")({
  head: () => pageMeta("Book a discovery call", "Choose a preferred time for a Northfield Studio discovery call."),
  component: Booking,
});

function Booking() {
  const [values, setValues] = useState<BookingInput>({ name: "", email: "", phone: "", date: "", slot: "" });
  const [errors, setErrors] = useState<Errors<BookingInput>>({});
  const intake = useIntake("booking");
  const change = (field: keyof BookingInput, value: string) => {
    const next = { ...values, [field]: value };
    setValues(next);
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const updated = { ...previous };
      const message = validateBooking(next, new Date(today + "T00:00:00"))[field];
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
      event.currentTarget.querySelector<HTMLElement>("#book-" + Object.keys(validation)[0])?.focus();
      return;
    }
    const form = new FormData(event.currentTarget);
    if (!form.has("consent")) {
      event.currentTarget.querySelector<HTMLInputElement>('input[name="consent"]')?.reportValidity();
      return;
    }
    void intake.submit({ ...values, consent: form.has("consent") }, String(form.get("website") ?? ""));
  }

  return (
    <RequestLayout kind="booking">
      {intake.reference ? <div role="status">
        <h2 className="display-md">Booking request received.</h2>
        <p className="mt-3 break-words text-muted-foreground">Your preferred time is awaiting studio confirmation. Keep this reference for follow-up. {intake.reference}</p>
      </div> : (
        <form noValidate onSubmit={submit} className="grid gap-5 sm:grid-cols-2" aria-busy={intake.pending}>
          <InputField name="book-name" label="Your name" required autoComplete="off" maxLength={80} value={values.name} error={errors.name} onChange={(e) => change("name", e.target.value)} />
          <InputField name="book-email" label="Email address" required type="email" autoComplete="off" maxLength={160} value={values.email} error={errors.email} onChange={(e) => change("email", e.target.value)} />
          <InputField name="book-phone" label="Phone (optional)" type="tel" maxLength={18} value={values.phone} error={errors.phone} onChange={(e) => change("phone", e.target.value)} />
          <InputField name="book-date" label="Preferred date" type="date" required min={today} value={values.date} error={errors.date} onChange={(e) => change("date", e.target.value)} />
          <Field name="book-slot" label="Preferred time (India Standard Time)" error={errors.slot}>
            <select id="book-slot" required value={values.slot} onChange={(e) => change("slot", e.target.value)} aria-invalid={!!errors.slot} aria-describedby={errors.slot ? "book-slot-error" : undefined}>
              <option value="">Choose a time</option>{bookingTimes.map((time) => <option key={time} value={time}>{time} IST</option>)}
            </select>
          </Field>
          <IntakeConsent />
          {intake.error && <p className="field-error sm:col-span-2" role="alert">{intake.error}</p>}
          <div className="sm:col-span-2"><button type="submit" className={primaryAction} disabled={intake.pending}>{intake.pending ? "Sending…" : "Request a booking"}</button></div>
        </form>
      )}
    </RequestLayout>
  );
}
