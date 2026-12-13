import { Link } from "@tanstack/react-router";
import type { InputHTMLAttributes, ReactNode } from "react";
import { OrbitMark } from "./Mark";
import { secondaryAction } from "./Content";
import { HeadingReveal } from "@/components/ui/heading-reveal";

export function Field({ name, label, error, children }: { name: string; label: string; error?: string | undefined; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children}
      {error && <p id={name + "-error"} className="field-error" role="alert">{error}</p>}
    </div>
  );
}

export function InputField({ label, name, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { name: string; label: string; error?: string | undefined }) {
  return <Field name={name} label={label} error={error}>
    <input {...props} id={name} name={name} aria-invalid={!!error} aria-describedby={error ? name + "-error" : undefined} />
  </Field>;
}

export function IntakeConsent() {
  return <>
    <div hidden aria-hidden="true"><input name="website" tabIndex={-1} autoComplete="off" /></div>
    <label className="flex items-start gap-3 text-sm sm:col-span-2">
      <input type="checkbox" name="consent" required className="mt-1 size-4 shrink-0 accent-primary" />
      <span>I agree to be contacted about this request. <Link to="/legal" hash="privacy" className="underline underline-offset-4">Privacy information</Link></span>
    </label>
  </>;
}

export function RequestLayout({ kind, children }: { kind: "booking" | "brief"; children: ReactNode }) {
  const booking = kind === "booking";
  return (
    <section className="kit-split request-layout container-x section-space" data-kind={kind}>
      <div className="min-w-0">
        <p className="eyebrow mb-5">{booking ? "Book a meeting" : "Start a project"}</p>
        <h1 className="display-xl kit-heading"><HeadingReveal text={booking ? "Let’s" : "Tell us"} /><br /><span className="kit-highlight"><HeadingReveal text={booking ? "talk." : "your idea."} accent delay={.2} /></span></h1>
        <p className="mt-6 max-w-sm text-muted-foreground sm:text-lg">
          {booking ? "Choose a preferred time for a 20 minute conversation about your project." : "Tell us what you’d like to build, who it’s for, and what a good outcome looks like."}
        </p>
        <OrbitMark className="mt-6 hidden md:grid" />
        <div className="mt-4">
          {booking ? <Link to="/start" search={{}} className={secondaryAction + " mt-5"}>Send a written brief</Link> :
            <Link to="/book" className={secondaryAction + " mt-5"}>Book a call instead</Link>}
        </div>
      </div>
      <div className="workspace-panel request-panel min-w-0">
        {children}
      </div>
    </section>
  );
}
