// @vitest-environment node
import { expect, it } from "vitest";
import { renderNotificationEmail, type NotificationEmail } from "../lib/notification-email";
const billing = { invoice_id: "4c2be76b-a939-4d9f-b315-3a37705bbf8d", number: "NF-00000042", kind: "market" as const, amount_paise: 29900, currency: "INR" as const, expires_at: "2027-01-05T18:30:00Z", items: ["Café <script>alert(1)</script>"] };
const base: NotificationEmail = { kind: "invoice_issued", project_title: "Invoice NF-00000042", revision: 1, occurred_at: "2026-12-13T10:00:00Z", app_origin: "http://127.0.0.1:4173", billing };
it("renders INR, due date, escaped line items and authenticated invoice links", () => {
 const email = renderNotificationEmail(base); expect(email.textContent).toContain("₹299.00"); expect(email.textContent).toContain("6 Jan 2027"); expect(email.textContent).toContain("/checkout?order="+billing.invoice_id); expect(email.htmlContent).toContain("&lt;script&gt;"); expect(email.htmlContent).not.toContain("<script>"); expect(email.textContent).toContain("does not confirm payment");
 expect(renderNotificationEmail({ ...base, kind: "payment_approved" }).textContent).toContain("/checkout/status?order="+billing.invoice_id);
 expect(renderNotificationEmail({ ...base, kind: "template_purchase" }).textContent).toContain("/space?tab=library");
 expect(renderNotificationEmail({ ...base, kind: "payment_submitted" }).textContent).toContain("/console?tab=billing");
});
it("refuses tampered references, currencies and unsafe totals", () => {
 for(const invalid of [{invoice_id:"../login?token=bad"},{number:"<img>"},{amount_paise:-100},{amount_paise:299.5},{currency:"USD"},{expires_at:"invalid"}]) expect(()=>renderNotificationEmail({...base,billing:{...billing,...invalid} as typeof billing})).toThrow();
});
