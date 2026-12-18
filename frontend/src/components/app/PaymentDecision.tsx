import { useRef, useState } from "react";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import { money, type BillingData, type Invoice } from "@/lib/billing-contract";

type Props = { invoice: Invoice; attempts: BillingData["attempts"]; refresh: () => Promise<void> };

export function PaymentDecision({ invoice, attempts, refresh }: Props) {
  const attempt = attempts.find(a => a.invoice_id === invoice.id && a.status === "submitted" && a.reference);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const retry = useRef({ payload: "", key: "" });
  const creditInput = useRef<HTMLInputElement>(null);
  const dateInput = useRef<HTMLInputElement>(null);
  const canApprove = !!attempt || !attempts.some(a => a.invoice_id === invoice.id && a.proof_id);
  const date = attempt && new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date(attempt.created_at));

  async function decide(approve: boolean) {
    if (pending) return;
    const late = approve && (invoice.status === "expired" || Date.parse(invoice.expires_at) <= Date.now());
    const credit = creditInput.current;
    const bankDate = dateInput.current;
    if (approve && (!canApprove || !credit?.reportValidity() || !bankDate?.reportValidity())) return;
    const reason = !approve ? window.prompt("Why are you rejecting payment for " + invoice.number + "?")
      : late ? window.prompt("This invoice has expired. Why should this late credit be approved?")
      : "Founder confirmed the matching credit in the merchant bank account.";
    if (reason === null) return;
    if (reason.trim().length < 5 || reason.trim().length > 500) {
      setMessage("Enter a reason between 5 and 500 characters.");
      return;
    }
    const body = {
      invoice: invoice.id, reason: reason.trim(),
      ...(approve ? {
        action: "verify", credit_id: credit?.value, credited_at: bankDate?.value,
        amount_paise: invoice.amount_paise, currency: "INR", recipient_vpa: invoice.merchant.vpa,
        bank_confirmed: true, late_confirmed: late,
      } : { action: "reject" }),
    };
    const payload = JSON.stringify(body);
    if (retry.current.payload !== payload) retry.current = { payload, key: crypto.randomUUID() };
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/billing", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, requestKey: retry.current.key }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Payment decision could not be saved.");
      setMessage(approve ? "Payment approved." : "Payment rejected.");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Refresh records to check the payment status.");
    } finally { setPending(false); }
  }

  return <div className="mt-4 grid min-w-0 gap-3 border-t border-rule pt-4">
    {canApprove && <fieldset key={attempt?.id ?? invoice.id} disabled={pending} className="grid min-w-0 gap-3">
      <legend className="mb-2 break-words font-semibold">{money(invoice.amount_paise)} · {invoice.merchant.vpa}</legend>
      <div className="flex flex-wrap gap-3">
        <label className="field min-w-0 flex-1 basis-40">Bank reference / UTR
          <input ref={creditInput} name="credit_id" required pattern="[A-Za-z0-9\-]{6,80}" defaultValue={attempt?.reference ?? ""} />
        </label>
        <label className="field min-w-0 flex-1 basis-36">Bank credit date
          <input ref={dateInput} name="credited_at" type="date" required defaultValue={date} />
        </label>
      </div>
      <p className="text-sm text-muted-foreground">Check the amount, UPI ID, reference and date in your bank. Correct any prefilled details before you approve and fulfil this invoice.</p>
    </fieldset>}
    <div className="flex flex-wrap gap-3">
      <button type="button" className={primaryAction} disabled={pending || !canApprove} onClick={() => void decide(true)}>Approve</button>
      {invoice.status === "submitted" && <button type="button" className={secondaryAction} disabled={pending} onClick={() => void decide(false)}>Reject</button>}
    </div>
    <p role="status" className="text-sm empty:hidden">{pending ? "Saving…" : message}</p>
  </div>;
}
