# Module 05 manual SQL

Updated 16 December 2026. File 23 is owner reported applied and file 24 is owner reported metadata validation passed. All expected checks matched. Two historical invoices retain empty billing snapshots as intended; screenshot-only attempts are zero. No repeat SQL or historical backfill/cleanup is required. The run sequence below documents the original application steps. Hosted workflow/upload acceptance remains separate and pending. No hosted SQL was executed by the agent.

## Run sequence

Use the existing Northfield Supabase project. Existing billing, subscriptions, notifications, client scope and Module 04 files 21/22 are dependencies. The owner has already reported successful Module 04 metadata. Do not replay historical migrations or files 01–22.

1. Open Supabase SQL Editor with the project's administrative role. Create a new query and paste **all** of [23-shared-payment-engine.sql](23-shared-payment-engine.sql), including `begin;` and `commit;`.
2. Run once. Expect successful completion, normally **Success. No rows returned**. This is one transaction. If an error occurs, send its exact text before retrying or running file 24. Do not run selected fragments or repeat a successful commit.
3. After success, create a separate query containing all of [24-shared-payment-validation.sql](24-shared-payment-validation.sql). It is read-only and returns one JSON column, `northfield_shared_payment_check`.
4. Send that JSON result. It contains metadata/counts, with no private email, bank reference, screenshot path or credentials.

The canonical migration is [20261216110000_shared_payment_engine.sql](../frontend/supabase/migrations/20261216110000_shared_payment_engine.sql), identical to file 23. Run only one copy. Manual execution does not register a migration-history entry automatically.

## Expected validation

| Field | Expected |
| --- | --- |
| invoice_snapshot_column | true |
| operation_context_column | true |
| proof_table_rls | true |
| direct_proof_read / direct_proof_write | false / false |
| anonymous_billing_action / anonymous_billing_read | false / false |
| authenticated_billing_action | true; internal identity/scope/founder/MFA checks still apply |
| preserved_boundary_execution | 0 |
| snapshot_trigger | O |
| proof_invoice_fk / evidence_constraint | true / true |
| proof_bucket_private | true |
| proof_file_limit | 5242880 |
| proof_mime_types | image/png, image/jpeg, image/webp |
| restrictive_proof_policy | 1 |
| cross_invoice_evidence / invalid_evidence / linked_deleted_proofs | 0 / 0 / 0 |
| legacy_unsnapshotted_invoices | Existing invoice count at migration time, retained with an empty historical contact snapshot |
| screenshot_only_attempts | Normally 0 before first new submission; later nonzero values are legitimate pending/history records |
| functions | billing_action and billing_read, each security_definer true and configuration containing search_path="" |

Legacy invoice count is informational, not a failure or a cleanup request. No historical contact details are invented or overwritten. Existing commercial records remain intact. If any integrity/grant/policy expectation differs, send the result for a focused correction rather than changing live records.

## Affected objects and data

The additive transaction adds `billing_snapshot` to existing invoices and `checkout_billing` to existing private operations. Existing invoices receive `{}` through the column default. A new trigger freezes contact information for future invoices and protects financial/customer snapshots against editing. Server-authorized subscription cancellation may still shorten expiry while marking the invoice expired. No existing amount, currency, line, recipient, expiry, paid term, entitlement or merchant configuration is rewritten.

It adds private RLS-protected `billing_proofs`, nullable attempt references for screenshot-only submissions, a composite proof/invoice foreign key, and a reference-or-proof check. Existing references/attempts stay intact. Existing public billing RPC signatures remain. Restricted preserved functions sit behind the new scope-checked wrappers; product/quote/refund/verification business actions delegate to the existing chain. New founder reference recording does not approve payment.

It creates a **private** `northfield-payment-proofs` bucket, capped at 5 MiB and PNG/JPEG/WebP. A restrictive policy denies direct anonymous/authenticated storage operations in that bucket, even if another broad permissive policy exists. Authenticated application endpoints authorize each invoice before server-side upload/download. No public screenshot URLs are produced. This is separate from Module 04's intentionally public preview-artwork bucket.

No bank credit, payment, invoice, order, fixture account, subscription or email is manufactured by this migration. No cloud job, email hook, provider QR or secret is installed. Invoice expiry remains the existing authoritative expiry; a saved manual QR can still transfer money after the UI session closes. Late transfers require the existing explicit founder reconciliation exception.

Unused uploads can be explicitly discarded through the application. On a later upload for the same invoice, the server removes only the current actor's unlinked reservations older than 24 hours, or previously discarded objects awaiting removal. SQL marks those reservations before deletion and linked evidence cannot be selected. Metadata remains for accountability. This opportunistic cleanup does not install or run a background cloud job.

## Activation, live checks and forward correction

Apply and validate file 23 before activating the updated app build against hosted Supabase. Existing public billing signatures remain, but private evidence and the new queue require the migration. The owner's existing port 4173 preview was not restarted and no deployment was performed.

After the owner returns file 24, ordinary hosted acceptance should cover profile-prefilled checkout, actual private storage upload/download, wrong-account denial, screenshot-only pending state, authorized reference correction and the existing bank review workflow. No real transfer or invented credit is needed for QR/proof checks; any genuine financial reconciliation must use actual independently verified bank data.

No destructive rollback is provided. Dropping contact/proof columns or deleting attempts would destroy history. For an unexpected hosted result, stop dependent operations, preserve the exact output and prepare a targeted forward correction. Keep backups under the existing operator process.
