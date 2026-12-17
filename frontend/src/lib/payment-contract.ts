import { z } from "zod";
import type { Invoice } from "./billing-contract";
import { profileSchema } from "./profile-contract";

export const billingContact = profileSchema;
export const PROOF_LIMIT = 5 * 1024 * 1024;
export const proofMetadata = z.strictObject({
  invoice: z.uuid(), requestKey: z.uuid(),
  name: z.string().min(1).max(160).refine(value => Array.from(value).every(char => char.charCodeAt(0) > 31 && char.charCodeAt(0) !== 127 && char !== "/" && char !== "\\")),
});
export function invoiceUpiIntent(invoice: Invoice) {
  return "upi://pay?" + new URLSearchParams({ pa: invoice.merchant.vpa, pn: invoice.merchant.recipient, am: (invoice.amount_paise / 100).toFixed(2), cu: "INR", tr: invoice.number });
}
export function paymentOpen(invoice: Invoice, now = Date.now()) {
  return invoice.payment_enabled && ["pending", "rejected"].includes(invoice.status) && !invoice.overdue && Date.parse(invoice.expires_at) > now;
}
export type PaymentProof = { id: string; invoice_id: string; name: string; mime: string; size: number };
