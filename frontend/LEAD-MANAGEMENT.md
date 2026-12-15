# Founder lead management

Route: `/console?tab=leads`. This implements the focused CRM section of `development-prompts/modules/05-admin-console.md`, using the existing console theme and retained workspace views.

New Start a project briefs enter the private lead inbox. Booking requests remain in Meetings. Search by contact, email, business or service; filter stages or overdue follow-ups. The current inbox loads the newest 200 briefs and states that limit and total explicitly. Full pagination, reporting cohorts and CRM exports are separate future work.

Stages: new â†’ contacted â†’ qualified â†’ accepted â†’ converted. Active leads may be closed; closed leads reopen to contacted. Stage changes require a reason. Notes and follow-up dates remain private to founders. Qualified, accepted and first verified payment timestamps are separate; acceptance is a founder-recorded proposal decision with a reference/reason, not automatic client contract acceptance.

Accepted proposals can be converted after reviewing the original brief email, new/selected organisation, scope, project title, optional milestone and intended access. A new contact receives organisation owner access when their matching account is email verified, through the existing client management flow. Existing contacts keep their role. No invitation is dispatched by conversion. New projects are private drafts; publish explicitly in Projects to make them visible to Client Space members.

Conversion uses existing founder operations inside one database transaction. Failure rolls back contacts, organisations, projects, milestones and audit operations together. Version checks prevent stale changes; identical retry keys return the original result. Reusing a key with different details fails. Conflicting new-client emails require choosing the existing organisation rather than silently creating duplicates.

`first_paid_at` is the time the linked project's first independently verified billing credit is recorded. Quote acceptance, a submitted payment reference, other projects in the same organisation, and template/subscription purchases do not qualify. It is a historical event, not a net cash metric; later refunds do not erase it. Existing paid records are not retrospectively inferred by migration.

Production reads/writes require a verified assigned founder and MFA. The existing server-only guarded local adapter supports these operations without weakening production checks. Private tables deny direct client reads/writes; helper functions have empty search paths and revoked browser execution. The API checks origin, body size and strict request schemas. No secrets are exposed.

Forms use a review step, stable retry key and revision captured when editing begins. Drafts survive refresh, failed saves, filters and existing retained console tab navigation. Auth denial clears protected rows. Loading the latest values after a stale edit requires explicit draft discard. Full browser reload is not persistent draft storage.

## Owner-run database steps

Status: **owner reported applied and metadata validation passed**, based on the supplied file 08 result. Pending wording in historical steps/results below is superseded; do not rerun the migration. Website SQL 05/06 already has owner-reported successful application/validation. Do not repeat it.

1. Open the intended Supabase project `tgwcsdqpfmgvciyophmy` â†’ SQL Editor â†’ New query.
2. Copy the entire `manual-sql/07-lead-management.sql` from the project root. Review its header, then Run once.
3. Expected: `Lead management migration committed. Run file 08 to validate.` On an error, stop and share the exact error; do not rerun blindly.
4. In a new query, run the entire read-only `manual-sql/08-lead-management-validation.sql` and share `northfield_leads_check`.
5. Expected: three private tables, each RLS true and all direct client grants false; two founder RPCs, authenticated true/anonymous false, security definer true, empty search paths; both trigger helpers deny browser execution, two enabled triggers (`O`), both invalid-backfill counts zero and local adapter true.
6. After validation, restart the current app using the fresh build, open Founder Console â†’ Leads and test with an authorised real enquiry. Creating a client/project grants access, so review recipient, organisation and role before confirming. The agent has not created hosted QA records or sent emails for this feature.

Canonical migration: `supabase/migrations/20261215051037_lead_management.sql`. Manual SQL Editor application and migration-ledger registration are separate; a missing ledger row is not a reason to rerun applied SQL.

## Local validation

PGlite replays the prerequisite schema and checks founder/MFA gates, private grants, brief/booking separation, stage transitions, dates, revision conflicts, retry deduplication, atomic rollback, existing-role preservation, private projects, no conversion emails and payment verification timing. API tests cover authentication, CSRF, strict inputs and migration errors. Component tests cover reviewed conversion, unchanged retry payloads and draft retention. Responsive browser checks use synthetic data and block application API calls to hosted services.

Hosted authenticated acceptance remains pending the owner's SQL results and authorised runtime testing. This feature does not complete the broader custom-design, publishing, analytics or launch modules.

Final local results, 15 December 2026: typecheck, lint, 166 tests across 32 files and production build passed. Synthetic browser checks at 390/768/1440px passed overflow, refresh/filter draft retention, conversion review and failed-save retention. The isolated helper/browser were stopped. The existing port 4173 preview was preserved pending owner SQL validation; restart it with the fresh build after that checkpoint.


Owner-result update, 15 December 2026: file 08 returned every expected table/grant/trigger/backfill/local-adapter value. Manual application and metadata validation are owner-reported complete. The local preview was restarted with the fresh build. Health returns 200; signed-out API access is 401 and Founder Console redirects signed-out visitors (303). Use /console?tab=leads after founder sign-in. No further SQL is needed for this checkpoint; authenticated hosted workflow acceptance remains separate and not yet verified.
