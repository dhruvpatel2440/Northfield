# Module 12 — manual system document activation

Status: **owner-reported file 38 metadata passed; file 37 inferred applied**. All expected controls match, integrity errors are zero, and zero stored documents/two legacy invoices require no backfill or cleanup. Do not repeat files 13–38. The instructions below remain the historical activation procedure; deployed workflow and legal/tax release approval remain separate checks.

## Owner SQL Editor steps

1. Open the existing Northfield Supabase project → SQL Editor → New query. Check the project before running anything.
2. Paste the complete contents of **37-system-documents.sql** and click Run once. This is the exact copy of `frontend/supabase/migrations/20261217120000_system_documents.sql`. It contains its own transaction. Expected result: **Success. No rows returned.**
3. Only after 37 succeeds, open a separate query, paste complete **38-system-documents-validation.sql**, and Run. This query is read-only. Return the complete `northfield_system_documents_check` JSON.
4. Do not seed test payments/accounts, replay previous SQL, backfill contacts, or delete records. On any SQL error, stop and send its full text. If execution has an uncertain outcome, inspect it through owner-run read-only SQL before repeating a migration.

## What 37 changes

- Adds one private RLS table of immutable document snapshots, deterministic source/version identities, source FKs and uniqueness, a private eligibility view and five private helpers.
- Captures future invoice issuance immediately, successful payment/fulfillment documents at transaction end, and separate reconciled refunds. An abort rolls back the associated snapshots.
- Adds authenticated `billing_documents`, which enforces current verified identity and buyer/primary organisation owner or founder MFA. Direct table/view/helper and anonymous/service direct RPC access are denied. Existing guarded local founder adapter is extended.
- Adds five supporting indexes and composite unique keys on credit/cycle/refund source tables. Existing rows and financial values are preserved. No historical backfill, storage bucket, scheduler, mail, secret, payment or provider change.
- Old invoices use read-only retained financial records at download. Missing original contact/due information stays explicitly missing. Current profile/catalog values are never substituted. Old paid documents require exact verified credit plus fulfillment; care additionally needs its fulfilled cycle, template purchases their buyer/order and line sources.

## Expected validation

| Field | Expected |
|---|---|
| function | `billing_documents`, security_definer `true`, configuration `["search_path=\"\""]` |
| documents_rls | true |
| anonymous_documents / service_direct_documents | false / false |
| authenticated_documents | true |
| direct_private_access / private_execution / unsafe_private_configuration | 0 / 0 / 0 |
| capture_triggers / document_indexes / source_foreign_keys | 3 / 5 / 4 |
| deferred_payment_capture / immutable_trigger / local_adapter | true / true / true |
| duplicate_source_keys / invalid_snapshots / cross_invoice_sources | 0 / 0 / 0 |
| stored_documents | Informational; normally 0 immediately after installation, then grows on future business transactions |
| legacy_invoices | Informational; existing invoices deliberately have no new issue snapshot; do not clean up or reconstruct them |

## Application acceptance after SQL

Rebuild/run the existing Node application normally after metadata passes. This work does not deploy or restart the owner's preview. Open Documents inside Client Billing, Care invoices, Template Orders → Order history, or Founder Billing / Payment Verification. Download Invoice is available for pending/rejected invoices; receipts and confirmations appear only for eligible verified sources. A repeated download of the same source must match its SHA-256 ETag. New refunds add separate Refund Record actions without changing original receipt bytes.

Test production sessions/MFA and real authorised downloads using existing records. Do not fabricate a bank verification for acceptance. Owner-provided metadata establishes schema/grant checks, not deployed workflow or bank/provider acceptance.

## Identity approval and release gate

Owner approved existing **Northfield Studio / Dhruv Khirsariya** branding/payee only. Legal entity name, registered address, GST/tax treatment and legal/tax compliance approval are **pending release requirements**. The PDFs explicitly state they are not tax invoices and make no GST/address/registration claim. Do not market these as compliant tax documents. No real email attachments are sent.

The renderer supports embedded Latin/Greek/Cyrillic, Devanagari and Gujarati coverage. Unsupported glyphs produce an explicit accessible-document error instead of silent missing boxes. Input/page size limits are explicit; failed generation can be retried without any financial mutation.
