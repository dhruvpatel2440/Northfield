# Module 06 manual SQL and approved policy

Prepared 16 December 2026. Owner result received: file 25 is inferred applied from successful file 26 metadata; every expected value matches. Existing rates/versions are preserved, integrity counts are zero, and `legacy_scope_snapshots=1` is expected retained history. No repeat SQL or historical backfill/cleanup is needed. Hosted workflow acceptance remains pending. The agent has executed no hosted SQL, jobs, live fixture, payment or email. The rollout steps below are retained for reference.

## Approved commercial boundary

The owner explicitly approved both policy questions in this conversation on 16 December 2026:

- Retain existing plan rates, descriptions and allowances. New care-update request capability on all plans, priority care requests on Premium. These new paid capabilities close at the end-exclusive paid-through timestamp. Seven-day grace remains for payment recovery. Account access, existing workspace tools, independent packs, files and invoice history remain accessible.
- Retain calendar-month/year periods and one open care plan per organisation. No overlapping purchase, automatic upgrade/downgrade or prorating. A different plan requires closing the previous agreement and fresh consent. Existing accepted prices/terms remain frozen.

File 25 records this approval as private `care_policy` version `care-access-v1`, approved date 2026-12-16, `feature_grace=false`. Running the migration activates the approved policy for the new capabilities; it does not alter old paid terms or disable a website. No exact-day duration, new grace length, rate or automatic debit was approved or implemented.

| Existing plan | Monthly / annual INR | Existing included scope | New server-enforced capability |
| --- | --- | --- | --- |
| Starter | ₹499 / ₹4,990 | One website page; contact/WhatsApp; basic maintenance; one minor update/month | Care-update requests |
| Growth | ₹999 / ₹9,990 | Up to five pages; catalogue; basic SEO/analytics; three minor updates/month | Care-update requests |
| Premium | ₹1,999 / ₹19,990 | Custom scope; enquiry/booking; CMS; priority support; five minor updates/month | Care-update and priority care requests |

Capability access requires the eligible current organisation owner, accepted feature snapshot and an actually fulfilled paid term with start ≤ server time < end. Reminder/scheduler delay cannot extend access. A request is not a completed minor update; scope and allowance fulfillment remain founder-reviewed under the accepted terms. Existing analytics/CMS/project/file/support access is not newly locked by these care flags.

Historical subscriptions without an accepted feature version keep their original scope/terms, rather than inheriting today's edited features. Their newly introduced capability flags remain empty. New offers/purchases receive frozen features. Existing generic support remains available for historical agreements; no historical feature snapshot is fabricated by this migration.

## SQL Editor steps

Dependencies: the existing billing/notification/subscription/scheduler chain, primary-workspace scope, and Module 05 files 23/24. Their expected metadata was already supplied by the owner. Do not rerun completed migrations or reinstall/run the scheduler.

1. In the existing Northfield Supabase project's SQL Editor, create a new query using the administrative role. Paste all of [25-plans-subscriptions.sql](25-plans-subscriptions.sql), including `begin;` and `commit;`.
2. Run once. Expect successful completion, normally **Success. No rows returned**. This is one transaction. If it errors, send the exact error before retrying or running file 26. Do not run selected fragments or replay a successfully committed migration.
3. After success, create a separate query with all of [26-plans-subscriptions-validation.sql](26-plans-subscriptions-validation.sql). This is read-only and returns `northfield_plans_check` JSON.
4. Send the complete JSON result. It selects metadata, counts and the three existing public plan rates; it excludes private customer/offer text, bank references, files and secrets.

Canonical migration: [20261216120000_plans_subscriptions.sql](../frontend/supabase/migrations/20261216120000_plans_subscriptions.sql), identical to file 25. Run only one copy. SQL Editor execution is distinct from migration-history registration.

## Expected validation

| Field | Expected |
| --- | --- |
| private_tables | 2 |
| direct_private_access | 0 |
| plan_columns | 9 |
| subscription_columns | 6 |
| care_request_column | true |
| anonymous_catalog | true |
| anonymous_subscription_action | false |
| authenticated_subscription_action | true, with internal owner/founder/MFA checks |
| anonymous_capability | false |
| authenticated_capability | true, with internal scope/owner/term checks |
| direct_private_capability | false |
| preserved_boundary_execution | 0 |
| billing_lock_boundary | true |
| policy | approved true; version care-access-v1; feature_grace false; approved_on 2026-12-16 |
| incomplete_published_plans | 0 for the existing three known plans |
| missing_current_plan_versions | 0 |
| overlapping_open_plans | 0 |
| legacy_scope_snapshots | Informational count of historical subscriptions without a feature version; retained intentionally |
| existing_plans | Existing monthly/annual paise: starter 49900/499000, growth 99900/999000, premium 199900/1999000; existing enabled/version values retained |
| functions | Seven functions, all security_definer true and configuration containing search_path="" |

An owner-created historical plan outside the three known IDs may need its real presentation completed before publication. If an integrity/publication count is nonzero or a preserved value differs, send the result for a focused forward correction. Do not seed over, delete, backfill accepted contracts or automatically enable unknown plans.

## Affected objects and preservation

The additive transaction extends existing `subscription_plans` with description, existing indicative setup presentation, feature definitions, capabilities, allowed calendar intervals, terms, revisions and archive metadata. Only the three known plans receive presentation copied from existing source. Existing IDs, names, care prices, enabled/version values, agreements, paid dates, invoices and entitlements are retained.

It adds private RLS-protected policy/version history and frozen subscription offer/feature metadata. Existing subscriptions receive empty new feature fields and no invented accepted version. It wraps existing subscription and Client Space RPCs, adds a safe public plan projection and scoped capability helper, and adds `care_capability` to existing support tickets. Direct browser access to private tables/helpers remains denied. Definer functions use empty search paths; existing guarded local MFA behavior remains intact.

The billing wrapper takes the existing subscription financial advisory lock before the invoice row lock, retaining the current reconciliation/fulfillment behavior and matching renewal lock order. The founder workspace wrapper adds care markers only to already-authorised support rows. Both preserved implementations deny direct browser/service execution; file 26 checks all five preserved boundaries and the billing lock wrapper.

New self-service owner purchase creates one accepted pending subscription and its authoritative invoice in the same transaction. It does not activate service. Existing independent bank verification, credit uniqueness, paid-cycle fulfillment, calendar anchors, renewal/reissue, cancellation, refunds and notification dedup remain on their existing paths. Active subscription rates do not follow future catalog edits. Archive removes future public purchase/offer availability while existing accepted renewals retain their snapshots.

Custom offers explicitly bind a verified eligible owner and a founder-selected expiry. Rejection/withdrawal closes an unaccepted offer without payment effects. No offer or new purchase is created over an existing open agreement. Uncancelled expired agreements and unaccepted offers must be explicitly closed before replacement. A previously approved end-of-term cancellation becomes effective at request time once paid-through has passed, even if the scheduler is late. Expiry alone does not silently cancel an agreement.

No storage bucket, cloud job, secret, provider hook, automatic debit or new reminder schedule is installed. Existing scheduler configuration is left untouched. The migration does not run a renewal check. No destructive rollback is provided: preserve history and prepare a targeted forward fix if a hosted mismatch occurs.

Apply/validate SQL before activating the new app build against hosted Supabase. The current port 4173 preview is left untouched. Hosted plan CRUD, private-offer isolation, storage/payment checkout and real-device/provider acceptance remain separate ordinary application checks after the owner returns file 26. Do not fabricate a hosted bank credit to test activation.
