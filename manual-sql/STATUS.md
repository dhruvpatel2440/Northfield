# Manual SQL execution record

## Retirement cleanup validation passed - 18 December 2026

Owner supplied successful file **45-retired-pages-validation.sql** metadata; file **44** is inferred owner applied. All seven boolean checks are true: dedicated tables removed, retired functions removed, no retired-table function references, local-adapter retired operations removed, shared tables/RLS preserved, and studio RPC grants safe.

Shared counts match the actual file 43 preflight exactly: projects=4, updates=1, files=6, inbox=6, invoices=3, documents=1, mail_events=28, mail_outbox=24. Shared records were retained. No repeat file 44, further cleanup or fixture creation is required. Frontend/backend retirement is deployed as dpl_AGnyqFUNnFjMR63neWvi3U1LT1hp; database retirement metadata is now owner-validated. No agent-run hosted SQL occurred. Signed-in post-cleanup workflow acceptance remains separate from schema validation. This supersedes all earlier pending-44/45 wording below.



## Retirement deployment/preflight update - 18 December 2026

**File 43 passed by actual owner result. File 44/45 remain pending.** Studio hashes and the six table-referencing functions match; no dependent views. The owner reported 1 website and 0 measurements. Shared baseline: 4 projects, 1 update, 6 files, 6 inbox items, 3 invoices, 1 document, 28 mail events and 24 outbox rows.

Compatible backend is now deployed as **dpl_AGnyqFUNnFjMR63neWvi3U1LT1hp** (READY). Live health/public catalogue pass; websites/site-metrics return 410 and retained APIs/workspaces remain auth protected. The deployment prerequisite is satisfied. Owner may run **44-retire-workspace-pages.sql** once after exporting the dedicated website if needed, then read-only **45-retired-pages-validation.sql**, returning complete JSON. File 44 is destructive only to the dedicated website/measurement tables; it preserves shared module data. No remote SQL or table deletion was executed by the agent. Earlier pending-preflight/deployment wording below is superseded.

## Retired workspace backend cleanup - 18 December 2026

**Prepared only; not applied.** Owner confirmed retaining remaining screens/features and shared records while separating the four retired pages. New read-only **43-retired-pages-preflight.sql**, destructive owner-run **44-retire-workspace-pages.sql**, and read-only **45-retired-pages-validation.sql** are prepared. File 44 matches canonical `frontend/supabase/migrations/20261218010000_retire_workspace_pages.sql`.

Run **43 only** first and return the complete JSON. Wait for preflight review and compatible backend deployment before 44. The existing frontend-only live release is not compatible with dropping the website table because its server still queries it. New local backend no longer makes that query. [Exact SQL Editor steps, dependencies, expected hashes/results, backup and validation](RETIRED-WORKSPACE-PAGES.md).

File 44 removes `public.space_websites`, `northfield_private.site_measurements`, dedicated website/analytics helpers and old email-console list/retry RPC. It does not delete shared attachments, updates, mail/inbox history, billing/fulfillment/documents or Storage objects. Existing shared services remain owned by Projects/Design/Notifications. Schema guards, explicit object drops without CASCADE, and transaction rollback protect unrelated dependencies. Local PGlite replay verifies row retention and preserved MFA/tenant boundaries; it is not hosted acceptance. No hosted SQL, remote data write, fixture, email or deployment has been performed for this backend cleanup.


## Vercel OTP limits — 17 December 2026

Owner supplied file 42 validation screenshot with RLS, security definer, empty search path and service execution true, and anonymous execution, authenticated execution and direct service table access false. File 41 is inferred owner applied. Do not repeat 41. No agent-run remote SQL occurred. Local SQL replay, typecheck, Vercel build and 29 focused auth tests passed. Hosted email delivery remains unverified.

Prepared 15 December 2026. No new remote SQL was executed to prepare this handoff.

## Owner Canva portfolio replacement

Owner-supplied file 40 result passed: `canva_published = 4` and `remaining_sample_slugs = []`. File 39 is inferred applied. The result confirms the database publication state. Hosted preview assets and page rendering have yet to be verified.

## Module 12 system documents — 17 December 2026

Owner-result update — Module 12 SQL checkpoint passed: the owner supplied successful **38-system-documents-validation.sql** metadata; **37-system-documents.sql** is inferred applied. The authenticated-only `billing_documents` boundary, empty search path/security definer, private RLS/table/view/helper denials, guarded local adapter, three capture triggers, deferred payment capture, immutable guard, five indexes and four source FKs match expectations. Invalid snapshots, duplicate source keys, cross-invoice sources and unsafe configuration are all zero. **stored_documents=0 and legacy_invoices=2 are expected immediately after installation:** existing invoices were preserved without backfill. No repeat SQL, cleanup, contact reconstruction or payment fixture is needed. No agent-run hosted SQL occurred. Deployed signed-in/MFA downloads and real-record acceptance remain unverified; approved issuer legal/tax compliance is still a release blocker. Module 13 has not begun. This update supersedes earlier pending-SQL wording below.

Prepared **37-system-documents.sql** and read-only **38-system-documents-validation.sql**; **not owner reported applied**. File 37 matches canonical `frontend/supabase/migrations/20261217120000_system_documents.sql`. Run 37 once (Success / No rows returned), then 38, returning complete JSON. [Dependencies, expected metadata and SQL Editor steps](SYSTEM-DOCUMENTS.md). Local full-chain schema/role/rollback/atomic capture/legacy read/paging tests passed; hosted installation is unverified. No previous SQL needs repeating: Module 11 file 36 passed by owner result, 35 inferred applied.

Existing invoices/payments/care/orders are preserved; no historical snapshot/contact backfill, record cleanup, mail/storage/job/provider or secret changes. Initial stored_documents=0 and nonzero legacy_invoices are informational. Expected private RLS/denials, authenticated-only RPC, safe configuration, three capture triggers, deferred payment capture, immutable guard, five indexes, four source FKs and zero duplicate/invalid/cross-invoice sources are detailed in the linked instructions. Owner approved existing branding/payee, with legal/tax compliance still a release blocker. Module 13 has not begun. No agent-run hosted SQL/data/payment/email occurred.

## Module 11 founder centralized activity — 17 December 2026

Owner returned successful **36-founder-activity-validation.sql** metadata. File **35-founder-activity.sql** is inferred applied, and the Module 11 SQL metadata checkpoint passed. All expected RLS, append-only guard, 13 indexes, 11 capture triggers, private table/view/helper denials, RPC/writer grants, local adapter and safe-function settings match. Duplicate events, duplicate gap keys and unsafe fields are zero. **Zero future-gap rows is expected immediately after installation. The 402 retained founder rows and 45 projected activity rows are informational:** the projection combines retained business histories while omitting documented echo/internal-read traces; it does not delete source rows or backfill history. No repeat SQL, cleanup, seed or resend is needed. No agent-run hosted SQL or live audit inspection occurred. Deployed founder/session/MFA workflows, actual auth-audit service/outage behavior, provider delivery and independent database-session races remain separately unverified. Module 12 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

Files **35-founder-activity.sql** and **36-founder-activity-validation.sql** are **prepared, not owner reported applied**. Run 35 once in the existing SQL Editor (Success/No rows returned), then read-only 36 and return complete JSON. Canonical `frontend/supabase/migrations/20261217110000_founder_activity.sql` matches 35. [Dependencies, matrix, expected values and forward-fix instructions](FOUNDER-ACTIVITY.md). Expected five gap plus six role-context capture triggers, append-only guard, 13 indexes, narrow founder read/service-only auth writer grants, no direct table/view/private helper access, no duplicates/unsafe fields. Source/gap counts are informational; no historical backfill, source deletion or old email resend is included. All SQL/schema testing was local PGlite. Module 10 file 34 passed by owner report (33 inferred applied); don't repeat prior SQL. No agent-run hosted SQL or live log inspection occurred. Module 12 has not begun.

## Module 10 notification inbox — 17 December 2026

Owner returned successful **34-notification-inbox-validation.sql** metadata. File **33-notification-inbox.sql** is inferred applied, and the Module 10 SQL metadata checkpoint passed. All expected RLS, uniqueness, four indexes, seven triggers, table/sequence/helper denials, RPC grants, service-only mail boundary, local adapter and safe-function settings match. Duplicate recipients, invalid read times and orphan recipients are all zero. **Zero inbox rows is expected because historical events are not backfilled; 24 existing mail events are retained.** No repeat SQL, cleanup, seed or resend is needed. No agent-run hosted SQL occurred. Deployed signed-in/MFA/session workflows, independent database-session races and provider delivery remain separate and unverified. Module 11 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

Files **33-notification-inbox.sql** and **34-notification-inbox-validation.sql** are **prepared, not owner reported applied**. Run 33 once in the existing SQL Editor (expected Success/No rows returned), then read-only 34 and return complete JSON. Canonical `frontend/supabase/migrations/20261217100000_notification_inbox.sql` matches file 33. [Exact dependencies, expected fields, recipient matrix and forward-fix instructions](NOTIFICATION-INBOX.md). Local PGlite/schema/API/UI and regression tests passed; they do not establish hosted installation. No agent-run hosted queries/migrations, account/payment/email data, policies, jobs or secrets were used. No historical inbox backfill/resend or record cleanup is included. Module 09 file 32 passed by owner report (31 inferred applied), with two legacy meetings retained; do not repeat prior SQL.

## Module 09 meetings and invitations — 17 December 2026

Owner returned successful **32-meeting-invitations-validation.sql** metadata. File **31-meeting-invitations.sql** is inferred applied, and the Module 09 SQL metadata checkpoint passed. All expected column counts, constraints, RLS/grant/private denials, trigger, schedule lock, notification kinds, adapter and safe-function settings match. All integrity violation counts are zero. **Two legacy meetings are retained; zero new invitations is expected.** No repeat SQL, cleanup, seed or historical backfill is needed. No agent-run hosted SQL occurred. Deployed signed-in workflows, production sessions/MFA and provider delivery remain separate and unverified. Module 10 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

Files **31-meeting-invitations.sql** and **32-meeting-invitations-validation.sql** are **prepared, not owner reported applied**. No hosted queries/migrations were run by the agent. Run 31 once, expect Success/No rows returned; only then run read-only 32 and return complete JSON. Canonical migration `frontend/supabase/migrations/20261216150000_meeting_invitations.sql` and file 31 have identical SHA-256. [Dependencies, complete expected values, failure/recovery instructions](MEETING-INVITATIONS.md). Local full-chain PGlite and application tests passed; they do not establish hosted installation. Existing records are retained, no seed/backfill/cleanup is included. Module 08 file 30 passed by owner report (29 inferred applied); do not repeat earlier SQL.

## Module 08 independent design requests — 16 December 2026

File **29-independent-design-requests.sql** is **owner reported applied**, inferred from the supplied successful post-migration metadata. File **30-independent-design-validation.sql** is **owner reported metadata validation passed**. Every expected column, brief constraint, unique index, composite FK, RLS/grant, preserved-boundary denial, trigger, notification kind, local adapter and safe-function value matches. All integrity, private-access and preserved-execution counts are zero. Two legacy requests are retained and zero standalone requests is expected at this checkpoint. No repeat files 29/30, cleanup, seed or historical backfill is needed. SQL Editor application remains distinct from migration-history registration. Canonical migration: `20261216140000_independent_design_requests.sql`. [SQL details](INDEPENDENT-DESIGN-REQUESTS.md).

The additive change marks dedicated design containers, adds request mode and a larger brief constraint, preserves the original composite FK and wraps the existing RPCs. New containers are created only by an authorised ordinary request, atomically with its request/history/events. No accounts, memberships, prices, licenses, invoices, accepted scope/history, files, jobs, buckets or secrets are seeded or rewritten. Clients resolve their primary organisation server-side; founder MFA and owner-only commitments remain.

Full suite passed 322 tests across 64 files, focused design checks passed 19 tests across five files, and final notebook UI checks passed seven tests across two files. Typecheck/lint/build passed. Synthetic built-browser flows completed independent zero-price and existing-project paid designs, cross-account denial, private downloads and retained text/files. Six before and 15 updated responsive measurements had zero overflow. [Complete report](../northfield-updates/MODULE-08-IMPLEMENTATION-REPORT.md). No agent-run hosted SQL, live record/payment/email, cloud change or deployment occurred. Hosted acceptance remains pending. Module 09 has not begun; this supersedes older next-module wording below.

## Module 07 template orders and Library — 16 December 2026

File **27-template-orders-library.sql** is **owner reported applied**, inferred from the supplied successful post-migration metadata. File **28-template-orders-validation.sql** is **owner reported metadata validation passed**. Every expected review-column, buyer/billing-lock boundary, execution grant/private denial and safe-function value matches. `invalid_active_sources`, direct commercial access and preserved-boundary execution are zero. `existing_orders=0` and `existing_active_sources=0` are informational retained-data counts, not errors. No repeat files 27/28 or cleanup/seed is needed. SQL Editor application remains distinct from migration-history registration. Canonical migration: `20261216130000_template_orders_library.sql`. [SQL details](TEMPLATE-ORDERS-LIBRARY.md).

The additive transaction adds private checkout-review metadata and wraps the existing billing boundary for bounded buyer-only order/Library reads and current-license checks. Existing prices, licenses, product flags, orders, fulfillment, refunds and notifications are preserved. No hosted SQL, cloud job, fixture, actual payment/email or deployment was executed by the agent. Full local suite passed 306 tests across 61 files; expanded final module checks passed 15 tests across three files. Typecheck/lint/build and isolated synthetic browser flows passed. Nine before and 29 updated responsive measurements had zero overflow. [Complete Module 07 report](../northfield-updates/MODULE-07-IMPLEMENTATION-REPORT.md). Hosted workflow acceptance remains pending; Module 08 has not begun. This checkpoint supersedes earlier next-module wording below.

## Module 06 plans and subscriptions — 16 December 2026

File **25-plans-subscriptions.sql** is **owner reported applied**, inferred from the supplied successful post-migration metadata. File **26-plans-subscriptions-validation.sql** is **owner reported metadata validation passed**. All expected policy, columns, grants, private-access denials, billing lock and seven safe-function settings match. Integrity counts are zero. Existing Starter/Growth/Premium rates, enabled flags and `care-v1` versions are preserved. `legacy_scope_snapshots=1` is expected retained historical scope; no cleanup/backfill is needed. No repeat files 25/26 are required. SQL Editor application remains distinct from migration-history registration. Canonical migration: `20261216120000_plans_subscriptions.sql`. [SQL details](PLANS-SUBSCRIPTIONS.md).

The owner explicitly approved the feature/grace and calendar-duration/transition policies. New paid care requests stop at paid-through; seven-day grace remains recovery-only. Existing accepted prices/terms, records, independent purchases and ordinary workspace access remain. Local acceptance passed 294 tests across 58 files, typecheck, lint, build and isolated synthetic browser workflows. These results do not establish hosted acceptance. No hosted SQL, job, real payment/email, fixture or deployment was executed. [Complete report](../northfield-updates/MODULE-06-IMPLEMENTATION-REPORT.md). Module 07 has not begun. This checkpoint supersedes earlier Module 06 status below.

## Module 05 shared payment engine — 16 December 2026

File **23-shared-payment-engine.sql** is **owner reported applied**, inferred from the supplied successful post-migration metadata. File **24-shared-payment-validation.sql** is **owner reported metadata validation passed**. All expected function/search-path, RLS, grant, snapshot trigger, evidence constraint and private-storage checks match. Cross-invoice evidence, invalid evidence, linked deleted proofs and preserved-boundary execution are zero. Screenshot-only attempts are zero; two legacy unsnapshotted invoices are retained as expected and require no backfill or cleanup.

This completes the Module 05 SQL metadata checkpoint. No repeat files 23/24 are required. SQL Editor application remains distinct from migration-history registration. File 23 matches canonical migration `20261216110000_shared_payment_engine.sql`. [SQL details and rollout](SHARED-PAYMENT-ENGINE.md).

The additive change freezes future invoice billing contacts, protects snapshots, adds private screenshot reservations and attempt/invoice constraints, extends the existing payment boundary and provides a filtered/paged founder queue. Existing invoices, amounts, recipients, prices, merchant settings, credit/refund/fulfillment history and subscription policies remain intact. Historical contact snapshots stay empty. No hosted payment, fixture, job, secret upload or email was created.

Local PGlite/API/UI/QR and isolated built-browser acceptance passed, including private screenshot-only pending status, reference append without verification, expired QR removal, entitlement/refund/term invariants, draft/file retention and responsive layouts. These do not establish hosted storage/role/workflow acceptance. No hosted SQL was executed by the agent. Module 06 has not begun.

## Module 04 template products — 16 December 2026

File **21-template-products.sql** is **owner reported applied**, inferred from the supplied successful post-migration metadata. File **22-template-products-validation.sql** is **owner reported metadata validation passed**. All expected checks match: 17 columns, operations RLS, denied direct browser product/asset/operation access, denied anonymous mutations and preserved-function execution, allowed authenticated mutation boundary/public catalog, and both definer functions with empty search paths. Public projection leaks, hidden products, incomplete published products and invalid sale gates are zero. The public preview bucket has its expected 5 MiB limit and one restrictive policy.

All six returned packs are published with sale disabled. Reported prices in paise are bakery-specials 24900, cafe-collection 29900, campus-collection 34900, festival-edition 49900, night-market 44900 and wedding-edit 39900. This completes the Module 04 SQL metadata checkpoint. No repeat files 21/22 are required. SQL Editor application remains distinct from migration-history registration. [SQL details and rollout](TEMPLATE-PRODUCTS.md).

Local PGlite replay covers lifecycle/rights/revision/idempotency, private/public grants, invoice snapshot and retained entitlement behavior, and the file 22 expected metadata. Built-browser local CRUD and catalog/cart tests passed using synthetic identities and in-memory SQL. Hosted upload/storage behavior and signed-in workflow acceptance remain separate and pending. No hosted SQL, live fixture or email was executed by the agent. Module 05 has not begun.

## Module 03 public action gates — 16 December 2026

File 19 is **owner reported applied**, inferred from the supplied successful post-migration metadata. File 20 is **owner reported metadata validation passed**. Both inspected functions are SECURITY DEFINER with empty search paths. Ownership RLS is enabled. Anonymous intake/checkout, authenticated direct intake, direct ownership/request inserts, legacy/pre-Studio service intake and authenticated preserved checkout execution are denied. Service verified-intake execution and authenticated checkout execution are allowed.

Ownership rows are zero and unlinked legacy requests are three. These match the expected pre-submission state and retained historical intake. The result provides no reason to link, delete or recreate those legacy requests. This completes the Module 03 SQL metadata checkpoint. No repeat files 19/20 are required. SQL Editor application remains distinct from migration-history registration.

Local PGlite verifies ownership/retry, pause/booking linkage and price review separately. Hosted signed-in/provider workflow acceptance remains pending. The agent executed no hosted SQL, real email or live fixture.

## Module 02 Client Space scope — 16 December 2026

File 15 is **owner reported applied**, inferred from the supplied successful post-migration metadata result. File 16 is **owner reported metadata validation passed**. Boundary count is 11 and preserved implementation count is 9. All 11 boundaries permit authenticated execution. Anonymous boundary execution, authenticated/service preserved implementation execution and unsafe boundary configuration are zero. Invalid mappings are zero.

The owner result reports one account with multiple memberships and no primary mapping. This count includes founders. Optional read-only file 17 identifies the account's founder flag and legitimate memberships for owner review. A client requires an owner-approved primary assignment before entering a scoped workspace. Founder Console access retains its existing privileged path. No primary assignment or membership change has been performed.

This supersedes pending-15/16 wording. No repeat migration or validation is required for this checkpoint. File 17 is **owner reported validation result received**. It identifies verified non-founder client 03217a55-7f6b-437c-a922-111983b91326 with owner memberships in dhruv and the synthetic workflow QA organisation.

The owner explicitly approved dhruv (e1ee2b9b-3609-4955-aab0-0f904bfeb1c2) as primary. File 18 is **owner reported applied and validation passed**, confirmed by the supplied northfield_primary_assignment_check. The primary mapping matches the approved organisation, membership_count is 2, qa_owner_membership_retained is true, assignment_audit_count is 1, audit_rls is true and direct_audit_insert is false. This completes the approved primary assignment checkpoint. No repeat file 18 or separate audit-table migration is required on this project. Canonical schema-only migration 20261216080000_workspace_assignment_audit.sql corresponds to file 18's audit DDL. SQL Editor application remains distinct from migration-history registration.

Local PGlite mapping/private-grant/changed-role/rollback checks remain local evidence. Hosted signed-in workflow acceptance remains pending. The agent executed no hosted SQL.

## Module 01 identity onboarding — 16 December 2026

File 13 is **owner reported applied**. File 14 is **owner reported metadata validation passed**. The owner supplied successful execution followed by the expected JSON. Both private tables have RLS, both functions are SECURITY DEFINER with empty search paths, anonymous execution is denied, authenticated onboarding execution is allowed, direct authenticated mapping inserts are denied, and invalid_mappings is zero. These results cover the checks in file 14. They do not establish complete policy or hosted workflow acceptance.

This supersedes the earlier pending-13/14 status. No repeat SQL is required for this checkpoint. SQL Editor application remains distinct from migration-history registration. Hosted signed-in onboarding, provider recovery and delivery acceptance remain pending. No remote SQL or real email was executed by the agent.

| File | Purpose | Status |
| --- | --- | --- |
| 01-handoff-verification.sql | Read-only schema, grants, fixture and scheduler checks | Owner reported validation result, 15 December 2026; see below |
| 02-scheduler-verification.sql | Read-only Cron job/run checks | Owner reported validation passed: active five-minute job, five successful runs |
| 03-subscription-fixture-review.sql | Read-only confirmation that remaining records are synthetic | Owner reported validation result: exact synthetic records match; see below |
| 04-clean-synthetic-subscription.sql | Guarded operational deletion of the exact QA fixture | Owner reported applied and validation passed: all three fixture counts zero |

Update each status from actual owner results. Do not mark future migrations applied or validated based on a local file or an older chat statement.

Historic subscription migrations were applied in the previous session through `20261213151539_subscription_scheduler_safety.sql`; current fixture cleanup and final source/build/runtime alignment still need verification after the interrupted session. See `../NEXT-ACCOUNT-HANDOFF.md`.

## Local checkpoint verified â€” 15 December 2026

- Read `AGENTS.md` and the handoff, inspected Git status and the current subscription implementation. Existing owner files were preserved.
- Fresh `npm.cmd run typecheck` and `npm.cmd run lint` passed.
- Fresh `npm.cmd run test -- --maxWorkers=2`: **26 test files, 143 tests passed**. SQL tests used local PGlite; API tests used mocks. This is not hosted-database verification.
- Fresh `npm.cmd run build` passed. It replaces the older build that predated the latest subscription UI source. Log: ignored `frontend/.northfield/handoff-build.log`.
- Updated `01` and `02` to return one combined JSON result each, making owner-run results easier to copy back. They remain read-only, prepared and not remotely executed.
- Corrected `frontend/SUBSCRIPTIONS.md` to remove the unsupported assertion that temporary database fixtures had already been removed.
- Historical credential-bearing local fixture/browser files remain untouched pending the owner-run database checkpoint. No historical QA scripts were executed, no real test emails sent and no remote SQL run.
- Runtime startup/live account testing is deferred. Server startup can launch renewal and mail workers; it must not be used to bypass the owner-run SQL checkpoint.

**Next owner action:** run `01-handoff-verification.sql` in the existing project's SQL Editor and return `northfield_handoff_check` (or the exact error). If it confirms `pg_cron` is installed, run `02-scheduler-verification.sql` and return `northfield_scheduler_check` too. Do not reapply existing migrations. Fixture cleanup will be scoped only after these results are reviewed.

## Owner-reported live result â€” 15 December 2026

The supplied `northfield_handoff_check` confirms all 12 inspected tables, the recorded migrations through `20261213151539`, and the expected execute grants for the six inspected functions. Anonymous execution is denied for all six. `notification_service` and `subscription_service` are service-only; workspace/action RPCs require authenticated execution and retain their internal authorization checks. This metadata check is not a complete security audit or proof of every internal policy.

`pg_cron` is installed (1.6.4). Scheduler status was `ok`, with no error and a last successful run at 15 December 2026 10:00 IST. Job configuration/run history still awaits file 02.

The exact temporary organisation remains: one active subscription, two invoices, zero projects and one membership. No cleanup is claimed. File 03 now checks invoice markers and unrelated work without exposing bank references or personal details. File 04 is an optional guarded transaction, not a schema migration; it refuses mismatched fixture records and keeps accounts, other organisations and the scheduler. Review 03 and confirm the organisation was not reused before considering it. Any failure requires inspection, not weakening the guards.

**Current next step:** owner runs 03 and returns `northfield_fixture_review`; file 02 may be run independently for `northfield_scheduler_check`. Do not rerun 01 or any historic migration merely because cleanup is pending.

### Fixture review result received

The owner supplied file 03's JSON. Organisation and subscription IDs/names match the original QA fixture. Invoices `NF-00000003` and `NF-00000004` are verified subscription invoices, each 49,900 paise, with zero refunds, synthetic line markers and QA-only credit markers. Subscription terms are marked synthetic. Projects, websites, tickets and quotes are all zero. The result supports proceeding to the optional guarded cleanup if the owner confirms this organisation was not repurposed.

File 04 was reviewed against these results and the local dependency definitions. It is still **not executed** and has not been tested on the hosted database. Remaining guards also check the expected membership, financial record counts and related records at execution time. If a guard fails, stop and report the error; the transaction must not be bypassed.

**Next step:** owner reviews/runs 04 to remove the confirmed synthetic records, then supplies `northfield_cleanup_result`. Expected: all three fixture counts zero. File 02 remains independently pending. No remote SQL, email or application mutation was performed while processing these results.


## Cleanup confirmed by owner â€” 15 December 2026

The owner ran file 04 and supplied `northfield_cleanup_result`: fixture_invoices = 0, fixture_organizations = 0, fixture_subscriptions = 0. This supersedes the earlier pending-cleanup entries. No remote SQL was executed by the agent. Do not rerun cleanup on an already absent fixture.

Removed only the obsolete local `.northfield/subscriptions-fixture.local.json` and `.northfield/subscriptions-browser.cjs`, which held QA session material. `.env.local`, source, migrations and the credential-free test report were preserved. Local file deletion does not itself revoke provider sessions; historical sign-out was recorded separately.

Remaining checkpoint: file 02's read-only scheduler configuration and run-history result, followed by normal runtime verification. Existing typecheck/lint/143 tests/production build results remain valid for unchanged application code; no repeat suite was needed for this documentation and fixture-file cleanup.

## Manual database checkpoint complete â€” 15 December 2026

The owner supplied file 02's result: `northfield-subscription-lifecycle` (job 1) is active with schedule `*/5 * * * *`. All five reported runs succeeded with `COMMIT`, from 09:55 through 10:15 IST on 15 December 2026. This supersedes the earlier pending-scheduler entries. These are owner-reported results, not remote queries executed by the agent.

Files 01/02/03 have owner-reported validation results; cleanup file 04 has owner-reported successful execution and zero remaining fixture counts. No additional SQL is needed for this checkpoint. Runtime verification remains a separate task; successful lifecycle scheduling does not by itself demonstrate Brevo transmission while the local mail dispatcher is stopped. Do not repeat migrations or test-data cleanup.

## Next feature: website management â€” 15 December 2026

| File | Purpose | Status |
| --- | --- | --- |
| 05-website-management.sql | Add founder website management and revision checks | Owner reported applied: migration committed successfully |
| 06-website-management-validation.sql | Read-only metadata/grants/RLS validation | Owner reported validation passed; details below |

Canonical migration: `frontend/supabase/migrations/20261215045019_website_management.sql`. Not applied remotely by the agent. Local schema replay and API/component tests passed. Synthetic browser preview checked 390/768/1440px and draft retention without using the hosted project. See `frontend/WEBSITE-MANAGEMENT.md`. Hosted feature availability remains pending owner-run SQL and live validation.

Final local verification for website management: typecheck, lint, **153 tests / 29 files**, and production build passed. Manual file 05 matches the canonical migration. No new live accounts/records/emails, remote SQL or production deployment were used. Next owner action is file 05; file 06 follows only after success.

### Website migration and metadata validation confirmed by owner

The owner supplied file 05's successful commit message followed by file 06's JSON. Both non-null columns are present (`revision` default 1, `updated_at` default now()). Both RPCs have empty search paths and authenticated execution with anonymous execution denied. Direct client insert/update remain denied; website RLS is enabled and the client SELECT policy is `published AND space_member(organization_id)`. The local adapter includes website management.

This supersedes the earlier pending-SQL entries. No more SQL is required for this feature's migration checkpoint. SQL Editor application is recorded separately from migration-ledger registration. An authenticated live founder-create/share/client-read round trip has not been performed in this stage; existing 153 local test results and synthetic responsive checks remain distinct from that live acceptance step. No remote SQL or new live data was created by the agent while reviewing these results.


## Next feature: founder lead CRM — 15 December 2026

| File | Purpose | Status |
| --- | --- | --- |
| 07-lead-management.sql | Private lead stages/follow-ups, accepted-proposal conversion and verified payment timestamp | Prepared locally; not applied remotely |
| 08-lead-management-validation.sql | Read-only grants/RLS/trigger/backfill/local-adapter verification | Prepared and replayed locally; waiting for owner result |

Canonical migration: `frontend/supabase/migrations/20261215051037_lead_management.sql`. Prerequisite website 05/06 is owner-reported complete; do not repeat it. Run 07 once, then 08 only after its success. SQL Editor execution does not automatically register a migration-ledger row.

Local checks passed: typecheck, lint, **166 tests / 32 files**, and production build. Synthetic browser checks at 390/768/1440px found no horizontal overflow; refresh/filter draft retention, conversion review and failed-save retention passed. Local PGlite tests cover atomic rollback, deduplication, founder/MFA gates, private records, existing-role preservation and independent verified payment timing. No remote SQL, hosted fixtures, emails, secrets or deployment were used.

The existing port 4173 preview was left running. The new build is prepared; restart that preview after the owner's SQL validation to activate the new CRM. The isolated synthetic preview/browser were stopped. Hosted authenticated acceptance remains **not yet verified**. Read `frontend/LEAD-MANAGEMENT.md` for owner-run steps, scope and limitations (latest 200 briefs, no conversion invitations, reporting/pagination separate).


### Lead database checkpoint confirmed by owner — 15 December 2026

The owner supplied file 08's northfield_leads_check. All three private tables have RLS and deny direct authenticated SELECT/INSERT/UPDATE. Both founder RPCs deny anonymous execution, permit authenticated execution, and use security-definer/empty-search-path configuration. Both trigger helpers deny browser execution with empty search paths; both triggers are enabled (O). Both brief-capture integrity counts are zero and the local adapter is enabled.

Files 07/08 are now **owner reported applied / owner reported validation passed**, inferred from the supplied successful post-migration metadata result. This supersedes pending-SQL wording above. No repeat migration or additional SQL is needed for this checkpoint. Manual application does not establish a migration-ledger entry.

Restarted only the verified Northfield preview on port 4173 with the already-tested fresh build. HTTP checks: health 200, signed-out /api/leads 401 with private/no-store caching, /console?tab=leads redirects signed-out users (303). No hosted SQL, live QA records or test emails were created. Authenticated lead conversion/client visibility acceptance remains separate and not yet verified against hosted data. Existing 166 tests and responsive checks were not repeated for this documentation/restart-only step.


## Design workflow - 15 December 2026

Files 09/10: **owner reported applied / owner reported metadata validation passed**. All three private tables have RLS and deny browser SELECT/INSERT/UPDATE; both RPCs deny anonymous execution and use security-definer/empty search paths; helpers deny browser execution, file-history trigger is O, design notification kinds and local adapter are enabled. This is the owner supplied result, not agent-executed SQL. Signed-in hosted acceptance remains unverified. Focused local design tests: 9 passed across 3 files. Broader integration checks are in progress. Do not rerun 09.


## Studio publishing, settings and analytics - 15 December 2026

Files 11/12: **owner reported applied / owner reported metadata validation passed**. Five private RLS tables deny direct browser access; studio_catalog permits only public reads; workspace/action and site_metrics RPCs are authenticated with internal scope/MFA checks; intake submission remains service-only and the old wrapped function is denied even to service_role. All functions report empty search paths, local adapter is true, settings singleton is present, invalid portfolio records and cross-org measurements are both zero. No repeat SQL is needed. This records the actual owner result, not agent-executed SQL. Authenticated hosted mutation acceptance remains separate.


### Local runtime verification after 09-12

15 December 2026: fresh typecheck/lint and 188 local tests across 39 files passed. An email-source UTF-8 build error was corrected, production build then passed, and 12 focused post-repair tests passed. New preview restarted on port 4173; public pages/health and signed-out protected routes/APIs passed smoke checks. Published portfolio/catalogue reads went through ordinary application requests after owner metadata validation. No authenticated hosted write, real email or fixture creation is claimed. Owner has authorised controlled synthetic live acceptance and mail to the stated inbox; browser founder sign-in is pending. No more SQL is currently requested for 09-12.


## Founder registered-email verification - 18 December 2026

The owner chose registered-email OTP in place of founder QR/authenticator setup; client login and existing design/features remain. File 46 preflight matched the expected central guard hash and auth.sessions schema. Owner supplied file 48 validation with all seven protection booleans true, stored_session_rows=0 and active_email_proofs=0. File 47 is inferred owner-applied; do not rerun it. No agent remote SQL, native factor removal, secret upload, real email or live fixture was performed.

The implementation uses password plus an eight-digit five-minute email code, a signed browser/session-bound cookie, five guesses, 60-second resend cooldown and five sends/hour. A successful proof lasts at most one hour and is checked against the active Auth session, current founder role/email and password AMR by the central database guard. Native aal2 and guarded local-only bypass remain; this app proof does not mint native aal2 JWTs. See manual-sql/FOUNDER-EMAIL-VERIFICATION.md. The UI removes QR enrollment and offers resend/existing-code recovery. Existing transactional mail remains shared with retained workflows.

Local full suite: 435 tests / 80 files passed; final existing-code UI refinement additionally passed all 3 UI tests. Production application release is complete as recorded below; no live email delivery or signed-in founder acceptance has been claimed.

Final local release checks: typecheck, focused ESLint, Vercel-preset production build, PDFKit plus 11-dependency packaging and git diff --check passed. Production release dpl_AxkRybRhUNHYuvo5W5oANKCZQiFL is READY on northfield-sepia.vercel.app; secondary northfield-dhruvpatel2440s-projects.vercel.app is also assigned.

Production verification: homepage, health, catalogue and login return 200; signed-out Console and Client Space return 303 to /login; protected studio API returns 401; retired Websites and Site Metrics APIs return 410. Secondary alias health is 200. The deployed public login bundle contains founder email send/verify and existing-code recovery labels, with no old Setup key label. Vercel build logs confirm PDFKit plus 11 dependencies packaged. The five-minute deployment-scoped error/fatal runtime scan returned no entries. No real email, signed-in founder operation, Auth factor change or live fixture was performed. Owner should sign out and sign in with the founder password, request the email code and verify it to complete real-delivery acceptance.
