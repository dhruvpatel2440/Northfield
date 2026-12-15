# Custom design workflow

The Design tabs in Console and Client Space use `/api/design`. Members submit briefs against a published project, using that project's private asset library. Owners accept exact versioned scope, request included revision rounds and approve the current draft. Founder actions require production MFA or the existing guarded local adapter.

An offer freezes scope, rights/source/export terms, delivery date, price in paise and included review rounds. Accepting a paid scope creates an authoritative invoice through existing atomic billing; evidence submission does not start work. The founder starts paid work only after the invoice has an independent verified credit and no refund. Zero-price scope starts after owner acceptance. Extra work requires another explicitly accepted scope; the new offer amount is an **additional charge**, and earlier invoices and offer snapshots remain in history.

Upload studio drafts/finals through Project files and explicitly share them. Choose the shared deliverable by name in the design draft/final selector; refresh its list after uploading. Each design draft gets its own version; approval binds to that version and revision. Files referenced by design history cannot be silently removed, made private or replaced; upload a new file to supersede one. Project withdrawal or membership revocation still blocks access. Supporting assets retain existing size, signature and scope protections. Previews download through the authenticated file endpoint.

Revision feedback consumes one agreed round once, using the existing actor/request-key pattern. A stale version or exhausted allowance cannot silently add billable work. Cancellation records a reason and stops the design workflow; it does not move money, void invoices or imply a refund. Finance reconciliation remains in Billing. Approved work proceeds to delivery and then closure. Every scope, acceptance, review and delivery has immutable history and a transactional, recipient-deduplicated notification event. Email links contain no private asset paths or design feedback. The current dispatcher also checks live recipient eligibility.

Forms require a review step, retain drafts across refresh/filter/tab changes and refuse silently rebasing edits onto a newer record. Lists show the latest 100 records and total count; cursor pagination is a separate remaining improvement. Draft/final review currently uses authenticated downloads and text feedback rather than an annotation editor.

## Owner SQL steps

Prerequisite: website files 05/06 and lead files 07/08, already owner reported validated. Do not repeat them.

1. In the existing Supabase project's SQL Editor, review and run `manual-sql/09-design-workflow.sql` once. It runs in a transaction with lock/statement timeouts. On error, stop and return the exact error; do not rerun blindly.
2. After a successful commit, run `manual-sql/10-design-workflow-validation.sql` and return `northfield_design_check`.
3. Expect three RLS-enabled private tables with no authenticated table grants; two authenticated-only founder/member RPCs with security-definer/empty search paths; private helpers denied to browser roles; file-history trigger `O`; two design notification kinds; local adapter true.
4. Only after actual results, restart the app with the tested build and perform separately authorised signed-in acceptance. No live records or test mail are created automatically.

Canonical migration: `supabase/migrations/20261215103000_design_workflow.sql`. No existing data is rewritten or deleted; existing merchant/pricing/memberships remain unchanged. It adds private records, RPCs, one file-protection trigger and notification kinds/eligibility. No emails are sent by applying the migration. SQL Editor application is distinct from migration-ledger registration.

Transaction failure rolls back automatically. After real history exists, use a forward correction or a reviewed backup/restore; dropping the tables would destroy evidence, so no destructive rollback is provided. Owner supplied file 10 metadata on 15 December 2026: migration application and expected grants/RLS/helper/trigger/adapter configuration are confirmed. Signed-in hosted acceptance remains unverified. Do not rerun file 09.
