# Client website management

Local implementation for the website-management requirements in `development-prompts/modules/04-client-space.md` and `05-admin-console.md`. Existing workspace themes and public pages are preserved.

## Workflow

- Founder Console has a **Client websites** section at `/console?tab=websites`.
- Add a website to an existing client organisation, with a title, optional HTTPS live/preview links, domain status, hosting status and optional domain/hosting renewal date. New records start as private drafts.
- Review the exact details and organisation before saving. An explicit sharing checkbox controls visibility in Client Space's existing Websites section. Withdrawing sharing removes the record from client reads.
- Search/filter founder records by organisation and visibility. Refreshes retain unsaved forms. Newer record revisions require an explicit draft reset or a fresh review; stale submissions never silently overwrite newer data.
- Domain/hosting dates are informational records. They do not alter a subscription term, DNS configuration, deployment or hosting service. No new email flow is introduced by this feature.

## Security and database

`website_workspace` and `website_action` independently require a verified founder assignment and MFA (or the existing explicit guarded local adapter). Regular authenticated users cannot write websites. Client reads continue using the existing published/member RLS and do not expose other organisations' drafts.

Writes validate fields and secure URLs at the HTTP boundary and again in SQL. Review/save uses revision checks, row locking, transaction-scoped duplicate request protection and the existing founder audit/operation history. A retry of an identical successful request returns its original result; a changed payload using the same key conflicts. Website organisation is immutable during editing.

`safeWebsiteUrl` also suppresses legacy unsafe links when rendering Client Space's website links. It does not fetch or proxy a submitted URL. Private keys and access tokens must never be pasted into preview links; shared links are visible to authorised members.

The migration adds `revision` and `updated_at` to existing website records, two authenticated founder RPCs, a private URL validator and two allowlisted local adapter operations. It does not grant browser table writes, change existing visibility values, alter organisation memberships or deploy the database automatically.

## Owner-run SQL — pending

Update: the owner has applied file 05 and supplied file 06's expected metadata/grants/RLS result. The SQL checkpoint is complete; the instructions below are retained for reference, not a request to rerun. An actual signed-in founder/client round trip remains a separate acceptance check.

1. Open the existing project's Supabase SQL Editor.
2. Review and run `manual-sql/05-website-management.sql` once. It is an all-or-nothing transaction with lock/statement timeouts. Share the exact success message or error. If an error occurs, stop before running validation or rerunning the migration.
3. After success, run `manual-sql/06-website-management-validation.sql` and return `northfield_websites_check`. Expected: both new columns, both new RPCs with anonymous execution denied/authenticated execution enabled, direct browser insert/update denied, RLS enabled, the existing member/published policy preserved and local adapter support true.
4. After the owner reports application and validation, test an actual founder/client website workflow under explicit authorisation. Hosted application testing is not claimed yet.

Canonical migration: `supabase/migrations/20261215045019_website_management.sql`. SQL Editor execution does not automatically register the migration in Supabase's migration ledger. Record owner-reported application separately; never replay existing migrations to make the ledger match.

Rollback before transaction commit is automatic on error. After commit, prefer a reviewed forward correction. Do not drop the new columns to roll back after real website revisions exist; preserve records/audit and use a backup if restoration is necessary. No destructive rollback file is supplied.

## Local verification — 15 December 2026

- Fresh full suite: **153 tests across 29 files passed** with two workers. Typecheck, lint and production build passed. Build log: ignored `.northfield/websites-build.log`. Manual file 05 was checked to contain the exact canonical migration. These checks do not mean the owner has applied it to Supabase.

- Database tests replay the existing migration chain plus website management in local PGlite. Covered founder/MFA checks, private draft defaults, member visibility, wrong-org denial, idempotency, stale updates, sharing withdrawal, unsafe URLs, invalid dates, audit writes, browser grants and the verified-founder-only local adapter.
- API tests use mocks; no hosted SQL, account creation, database mutations or email sends were performed. Covered unauthenticated/non-founder rejection, same-origin enforcement, body size, HTTPS validation, scoped parameters and conflict responses.
- Component tests cover review-before-save, retained drafts after refresh/failure and refusal to silently rebase edits onto newer revisions.
- Isolated browser preview used synthetic data only with all component API requests mocked. Website forms/review were checked at 390, 768 and 1440 pixels with no horizontal overflow. A real browser check retained an edited title during refresh and displayed review before submit. This verifies the component layout, not a live authenticated database flow.

Source map: `src/components/app/Websites.tsx`, `src/lib/websites-contract.ts`, `src/lib/websites.server.ts`, console route/server wiring and the existing Client Space website renderer. Manual SQL status belongs in `manual-sql/STATUS.md`.
