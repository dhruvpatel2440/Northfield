# Manual SQL execution record

Prepared 15 December 2026. No new remote SQL was executed to prepare this handoff.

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
