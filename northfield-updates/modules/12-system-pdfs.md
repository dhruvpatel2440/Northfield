# Module 12 — Branded system-generated invoices, receipts and subscription documents

**Dependencies:** 05, 06, 07. Implement with master and shared contracts.

## Objective
Generate professional, authentic Northfield PDF documents from authoritative server records, downloadable inside existing Client Billing, Subscription, Template Orders and Founder Payment Verification. Do not generate decorative mock documents as actual receipts.

## Core document types and rules
| Type | Trigger / source | Access |
|---|---|---|
| Invoice | Created checkout or accepted quote; immutable invoice snapshot | Invoice buyer/authorized org owner and founder MFA |
| Payment receipt | Independently verified bank credit and invoice fulfillment | Same authorized parties |
| Subscription confirmation | Verified activation / renewal paid term | Eligible client and founder MFA |
| Template purchase receipt | Verified market order and line/license snapshot | Buyer and founder MFA |

Optional later documents: project quotation, published meeting summary and project completion report only if requested/approved. Keep existing Offer Project Quote behavior and data. Do not label an unpaid invoice as receipt or emit successful subscription confirmation before verification.

## Implementation
- Inspect existing package dependencies and any PDF utility. Reuse suitable server-side generator; otherwise select lightweight compatible dependency, pin lockfile and confirm Node build compatibility. No browser screenshot printing, external PDF generation service, unapproved paid tool or fabricated legal detail.
- Use current brand tokens and typography (Space Grotesk/Inter where embedding rights permit), compact Northfield wordmark, ivory/ink, restrained lime accent, readable tables and clear hierarchy. A4 document, sensible margins, page breaks, repeat headers for long lines, accessible text and high contrast. No unnecessary decorative redesign of website. Include unique invoice/document number, issue date/time, client billing snapshot, owner-approved studio identity, currency, line items, exact total, relevant paid/remaining amounts, status, plan start/end or template license as applicable, and masked reference where needed. Do not invent GSTIN, tax rate, legal address or business registration. Owner supplies required tax/business fields; mark missing compliance requirements as release blocker.
- Generate using immutable invoice/payment/term snapshots and safe server formatting. Use stable document type + source ID/version key to avoid duplicate records; either deterministic on-demand rendering or private stored artifact with metadata/checksum. Preserve original issued document on later plan/product price changes and reflect refunds with separate current status/credit documentation as appropriate; do not silently rewrite paid history.
- Secure document endpoint or existing billing route download: authenticate, resolve source and enforce buyer/org permission or founder MFA every time; no guessed-ID access, no public bucket, no raw storage key. Return correct PDF content-type/disposition, no-store private responses; safe filename and error/retry. Avoid exposing evidence screenshot or private notes in PDFs. For email attachment, use existing outbox only if approved; no automatic real sends during implementation.
- Add Download Invoice, Download Receipt and Download Subscription Confirmation to current UI where eligible. Show remaining days from Module 06. Founder can open allowed receipts from payment detail. Pending/rejected users can see invoice but never verified receipt; expired subscription user retains historical authorized documents.

## DB/API
Reuse invoice/credits/fulfillment/subscription/order records. If document metadata/storage table needed, add FK and unique type/version, checksum, issued timestamp and protected policy/RPC; avoid duplicating financial truth. Provide new migration and owner validation if needed. No hosted mutations.

## Acceptance
PDF exact amount/status matches database; unverified request cannot generate verified document; unauthorized guessed ID denied; repeated generation consistent; current price edit doesn't change old PDF; refund history preserved. Test long names, Unicode, multi-page line items, correct page breaks, PDF text extraction and rendered-page visual check. Confirm no private reference or secrets. Mobile and desktop download actions work in existing UI. Local fixtures only.

**Deliver:** example synthetic PDFs clearly labeled test, generation tests, rendering evidence, security checks and any owner-supplied legal field blockers.
