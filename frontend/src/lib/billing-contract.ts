import { productMutation } from "./template-products";
import { billingContact, type PaymentProof } from "./payment-contract";
import { z } from "zod";
const key = { requestKey: z.uuid() };
const invoice = { ...key, invoice: z.uuid() };
const amount = z.number().int().min(100).max(100000000);
const reason = z.string().trim().min(5).max(500);
const slug = z.string().regex(/^[a-z0-9-]{2,80}$/);
const bankReference = z.string().trim().toUpperCase().transform(s => s.replace(/\s/g, "")).pipe(z.string().regex(/^[A-Z0-9-]{6,80}$/));
const date = z.iso.date().refine(value => value <= new Date().toISOString().slice(0, 10), "Bank date cannot be in the future.");
const delivery = z.union([z.literal(""), z.url().refine(value => { const url = new URL(value); return url.protocol === "https:" && ["canva.com", "www.canva.com"].includes(url.hostname) && url.pathname.startsWith("/design/") && !url.username && !url.password; }, "Use a Canva template delivery link.")]);
const legacyBillingAction = z.discriminatedUnion("action", [
  z.strictObject({ ...key, action: z.literal("checkout"), slugs: z.array(slug).min(1).max(12).refine(items=>new Set(items).size===items.length), expected_prices: z.record(slug, amount), expected_licenses: z.record(slug,z.strictObject({license_version:z.string().max(100),terms:z.string().max(4000)})).optional(), billing: billingContact.optional() }),
  z.strictObject({ ...invoice, action: z.literal("submit"), reference: z.union([z.literal(""), bankReference.pipe(z.string().max(40))]).optional(), proof: z.uuid().optional(), confirmed: z.literal(true) }).refine(value => !!value.reference || !!value.proof, "Enter a reference or attach a screenshot."),
  z.strictObject({ ...key, action: z.literal("offer_quote"), organization: z.uuid(), project_id: z.uuid(), revision: z.number().int().positive(), description: z.string().trim().min(3).max(1000), amount_paise: amount, terms: z.string().trim().min(10).max(4000) }),
  z.strictObject({ ...key, action: z.literal("accept_quote"), organization: z.uuid(), quote_id: z.uuid(), confirmed: z.literal(true) }),
  z.strictObject({ ...invoice, action: z.literal("verify"), credit_id: bankReference, amount_paise: amount, currency: z.literal("INR"), recipient_vpa: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]+@[a-z0-9.-]+$/), credited_at: date, bank_confirmed: z.literal(true), late_confirmed: z.boolean(), reason }),
  z.strictObject({ ...invoice, action: z.literal("reject"), reason }),
  z.strictObject({ ...invoice, action: z.literal("record_reference"), reference: bankReference.pipe(z.string().max(40)), reason }),
  z.strictObject({ ...invoice, action: z.literal("expire"), reason }),
  z.strictObject({ ...invoice, action: z.literal("refund"), bank_reference: bankReference, amount_paise: amount, refunded_at: date, bank_confirmed: z.literal(true), reason, slugs: z.array(slug).max(12) }),
  z.strictObject({ ...key, action: z.literal("configure_product"), slug, price_paise: amount, published: z.boolean(), sale_enabled: z.boolean(), license_version: z.string().trim().max(100), terms: z.string().trim().max(4000), rights_note: z.string().trim().max(1000), rights_confirmed: z.boolean(), delivery_url: delivery }),
]);
export const billingAction = z.union([legacyBillingAction, productMutation]);
export const money = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100);
export function parseRupees(value: string) {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value.trim())) return NaN;
  const [whole, fraction = ""] = value.trim().split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export type BillingProduct = { slug: string; title: string; price_paise: number; sale_enabled: boolean; published?: boolean; license_version: string; terms: string; rights_note?: string };
export type Invoice = { id: string; number: string; kind: "market" | "project" | "subscription"; buyer_id: string | null; organization_id: string | null; amount_paise: number; refunded_paise: number; status: string; overdue: boolean; payment_enabled: boolean; created_at: string; expires_at: string; billing_snapshot?: { full_name?: string; business_name?: string; email?: string; phone?: string; city?: string }; organization_name?: string; current_customer?: { full_name?: string; business_name?: string; email?: string; phone?: string } | null; lines: { slug?: string; title: string; amount_paise: number; license_version?: string; terms: string }[]; merchant: { vpa: string; recipient: string; qr_url: string; intent_enabled: boolean } };
export type BillingData = {
  invoices: Invoice[];
  attempts: { id: string; invoice_id: string; reference: string | null; proof_id?: string | null; status: string; reason: string; created_at: string }[];
  proofs?: PaymentProof[];
  total?: number;
  refunds: { id: string; invoice_id: string; amount_paise: number; slugs: string[]; reason: string; refunded_at: string }[];
  quotes: { id: string; organization_id: string; project_id: string; revision: number; description: string; amount_paise: number; terms: string; status: string; expires_at: string }[];
  library: { slug: string; title: string; license_version: string; terms: string }[];
  products: BillingProduct[];
  merchant: Invoice["merchant"] | null;
  events: { id: string; invoice_id: string | null; event: string; actor_id: string; created_at: string }[];
};
