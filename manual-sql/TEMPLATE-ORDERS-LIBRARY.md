# Module 07 — manual SQL and acceptance

Prepared 16 December 2026. Owner file 28 metadata received and passed; file 27 is inferred applied from that successful result. All expected values match and integrity/private-access counts are zero. Zero existing orders and active sources are informational. No repeat files 27/28, cleanup or seed is needed. Hosted workflow acceptance remains pending. No hosted SQL was executed by the agent. The execution steps below are retained for reference.

## Run in SQL Editor

Dependencies: the existing billing/order/entitlement/notification chain and completed Modules 03–06, including the owner-validated files 25/26. Do not replay those migrations, reinstall the scheduler or enable product sales to test this change.

1. Open the existing Northfield Supabase project's SQL Editor. In a new query using the administrative role, paste **all** of [27-template-orders-library.sql](27-template-orders-library.sql), including `begin;` and `commit;`. Run once.
2. Expect **Success. No rows returned**. The migration is one transaction. If it errors, send the exact error before retrying or running file 28. Do not execute selected fragments or rerun a successfully committed migration.
3. After success, run all of [28-template-orders-validation.sql](28-template-orders-validation.sql) in a separate query. It is read-only and returns `northfield_template_orders_check` JSON.
4. Send that complete JSON. It contains metadata and counts; no customer records, bank reference, proof object key or private delivery URL is selected.

Canonical migration: [20261216130000_template_orders_library.sql](../frontend/supabase/migrations/20261216130000_template_orders_library.sql). File 27 is identical; run only one copy. SQL Editor execution does not automatically register a Supabase migration-history entry.

Both copies have SHA-256 `F20D2F8F113646C71C2378C2913991B323CBBD780C5CE78AC3ADAA65325DA473`.

## Expected file 28 result

| Field | Expected |
| --- | --- |
| checkout_review_column | true |
| anonymous_billing_action | false |
| authenticated_billing_action | true; internal verified-buyer/founder checks remain |
| anonymous_delivery | false |
| authenticated_delivery | true; existing buyer entitlement check remains |
| preserved_boundary_execution | 0 |
| direct_commercial_access | 0 |
| buyer_read_boundary | true |
| billing_lock_boundary | true |
| invalid_active_sources | 0 |
| existing_orders | Informational count of retained orders; no expected fixed number |
| existing_active_sources | Informational count of retained unrevoked grants; no expected fixed number |
| functions | Four functions, each security_definer true and configuration containing search_path="" |

A nonzero integrity count or unexpected privilege is a reason for a focused forward correction. Do not delete historical orders or invent fulfillment/source rows to make a count pass.

## Affected objects and preservation

The additive transaction adds nullable `checkout_review jsonb` to the existing private `billing_operations` table. Historical operations remain null. It moves the current `billing_action` implementation behind a denied private alias, then installs the same public signature with:

- `list_orders`: verified buyer only, market invoices filtered by `auth.uid()` before search/count/paging; deterministic newest/date/UUID order; 12 records per application batch, SQL capped at 40. Attempts, proof metadata and refunds are limited to those authorised invoice IDs.
- `list_library`: verified buyer's unrevoked sources joined to actual fulfillment and frozen invoice line/title/license; purchase date and safe preview metadata. Published/archive/subscription status does not remove legitimate purchased access. No delivery URL is projected.
- New checkout review: unique 1–12 slugs, current published/sale/archive flags, current license version and exact terms, then the existing authoritative price/buyer-ownership checks and frozen invoice creation. A changed price/license requires review again. Confirmed retries return their original invoice, including pre-module operations; new operations bind the reviewed license to the actor/request key.

The wrapper uses the existing global financial lock before request/cart/invoice locks. All non-checkout mutations delegate unchanged: evidence submission, independent bank credit, atomic fulfillment, refunds, founder catalog management, care billing and notification deduplication. The existing `billing_asset` RPC remains the only delivery lookup; the HTTP boundary additionally validates HTTPS, exact Canva host, no credentials and `/design/` path.

No prices, licenses, merchant settings, product flags, accepted snapshots, financial records, grants, buckets, jobs or provider hooks are seeded or rewritten. Direct commercial table access remains denied. New wrappers use empty search paths and qualified relations; the preserved function denies browser/service execution. Production founder MFA and its existing guarded local adapter remain intact.

The new application sends `expected_licenses` with reviewed checkout. The HTTP field remains optional solely for compatibility with already-confirmed pre-module retry requests; SQL rejects a new checkout without it. Public `/cart` and `/checkout*` links continue handing off to the existing authorised workspace context. Slug-only cart persistence is independent from old demo records and separates accounts; private billing/proof/form values are never stored there.

Apply/validate before activating the new application build against hosted Supabase. No destructive rollback is supplied: it would discard operations or financial history. Preserve records and use a targeted forward fix. Hosted signed-in buyer isolation, proof storage, actual provider delivery and real-device checks remain separate acceptance after the owner's result. No fabricated hosted payment or test account is authorised by this SQL handoff.
