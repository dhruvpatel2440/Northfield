import { useState, type FormEvent } from "react";
import { submitReference } from "@/lib/demo-session";
import { primaryAction } from "./Content";

export function ReferenceForm({ kind, id, onSubmitted }: { kind: "orders" | "invoices"; id: string; onSubmitted?: () => void }) {
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [receiptName, setReceiptName] = useState("");
  const errorId = "reference-" + id + "-error";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = submitReference(kind, id, reference, receiptName || undefined);
    setMessage(error ?? "");
    if (!error) onSubmitted?.();
  }
  return (
    <form onSubmit={submit} className={kind === "orders" ? "receipt-form mt-4 grid gap-4" : "mt-4 flex flex-wrap items-end gap-3"}>
      <label className="field min-w-0 flex-1 basis-44">
        Sample payment reference
        <input value={reference} onChange={(event) => { setReference(event.target.value); setMessage(""); }} placeholder="DEMO-1234" autoComplete="off" maxLength={29}
          aria-invalid={!!message} aria-describedby={message ? errorId : undefined} />
      </label>
      {kind === "orders" && <label className="field">
        Sample receipt (optional)
        <input type="file" accept="image/png,image/jpeg,application/pdf" aria-describedby="receipt-preview-note"
          onChange={(event) => setReceiptName(event.target.files?.[0]?.name ?? "")} />
        <span id="receipt-preview-note" className="text-xs font-normal text-muted-foreground">Use a fictional receipt. The demo saves the filename in this browser.</span>
      </label>}
      {message && <p className="field-error w-full" id={errorId} role="alert">{message}</p>}
      <button className={primaryAction} type="submit">Submit sample reference</button>
    </form>
  );
}
