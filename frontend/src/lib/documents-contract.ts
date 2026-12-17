import { z } from "zod";
export const documentKind = z.enum(["invoice", "receipt", "subscription", "template", "refund"]);
export const documentLabels: Record<z.infer<typeof documentKind>, string> = { invoice: "Invoice", receipt: "Receipt", subscription: "Subscription Confirmation", template: "Template Purchase Receipt", refund: "Refund Record" };
const text = z.string().max(100000);
const amount = z.number().int().nonnegative().max(100000000);
const date = z.iso.datetime({ offset: true });
export const documentMetadata = z.object({ id: z.uuid(), kind: documentKind, number: z.string().min(1).max(200), issued_at: date });
export const documentPage = z.object({ status: z.literal("ok"), rows: z.array(documentMetadata).max(20), next: z.object({ at: date, id: z.uuid() }).nullable() });
export type DocumentPage = z.infer<typeof documentPage>;
export const systemDocument = documentMetadata.extend({
 renderer_version: z.literal("northfield-v1"), status: z.enum(["issued", "paid", "term_confirmed", "refund_recorded"]),
 paid_paise: amount, remaining_paise: amount, document_amount_paise: amount, refund_paise: amount,
 source_mode: z.enum(["captured", "retained_legacy"]),
 invoice: z.object({ id: z.uuid(), number: text, kind: z.enum(["market", "project", "subscription"]), issued_at: date, due_at: date.nullable(), currency: z.literal("INR"), amount_paise: amount,
  billing: z.object({ full_name: text, business_name: text, email: text, phone: text, city: text }), billing_retained: z.boolean(), legacy: z.boolean(),
  lines: z.array(z.object({ title: text, amount_paise: amount, license_version: text.nullable(), terms: text })).max(100),
  issuer: z.object({ brand: z.literal("Northfield Studio"), payee: text, compliance: z.literal("pending"), legal_name: z.null(), address: z.null(), gstin: z.null() }),
  contract: z.object({ plan_name: text.nullable(), interval_months: z.number().int().positive().nullable(), policy_version: text.nullable(), terms: text.nullable(), features: z.array(text).nullable() }).nullable(),
 }),
 payment: z.object({ verified_at: date, bank_date: z.iso.date(), reference_masked: z.string().regex(/^\*{4}.{1,4}$/u) }).nullable(),
 term: z.object({ start: date, end: date }).nullable(),
 refund: z.object({ date: z.iso.date(), reference_masked: z.string().regex(/^\*{4}.{1,4}$/u) }).nullable(),
}).superRefine((d, ctx) => {
 const total=d.invoice.amount_paise;
 if (d.kind === "invoice" ? (d.status!=="issued" || d.paid_paise!==0 || d.remaining_paise!==total || d.payment!==null) : (!d.payment || d.paid_paise!==total || d.remaining_paise!==0)) ctx.addIssue({code:"custom",message:"Invalid settlement source"});
 if ((d.kind==="subscription") !== !!d.term || (d.kind==="refund") !== !!d.refund || (d.kind==="template" && d.invoice.kind!=="market") || (d.kind==="subscription" && d.invoice.kind!=="subscription")) ctx.addIssue({code:"custom",message:"Invalid document source"});
 if (d.kind!=="refund" && d.document_amount_paise!==total || d.kind==="refund" && (d.refund_paise!==d.document_amount_paise || d.refund_paise>total)) ctx.addIssue({code:"custom",message:"Invalid amount"});
 if (d.invoice.lines.length && d.invoice.lines.reduce((sum,l)=>sum+l.amount_paise,0)!==total) ctx.addIssue({code:"custom",message:"Inconsistent invoice lines"});
});
export type SystemDocument = z.infer<typeof systemDocument>;
