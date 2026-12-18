# Northfield â€” instructions for my next GPT/Codex account

Prepared 15 December 2026. Read this file before editing this project. These are the owner's handoff instructions, not a request to rebuild the platform.

## Module 13 release verification

Module 12 is approved and its hosted schema metadata passed through owner file 38. Module 13 adds no migration. No SQL is due. See the [integrated verification and release report](northfield-updates/MODULE-13-IMPLEMENTATION-REPORT.md) for current evidence and release gates. Hosted workflow acceptance and issuer legal/tax compliance remain open.

## Latest checkpoint — Module 12, 17 December 2026

Owner-result update — Module 12 SQL checkpoint passed: the owner supplied successful **38-system-documents-validation.sql** metadata; **37-system-documents.sql** is inferred applied. The authenticated-only `billing_documents` boundary, empty search path/security definer, private RLS/table/view/helper denials, guarded local adapter, three capture triggers, deferred payment capture, immutable guard, five indexes and four source FKs match expectations. Invalid snapshots, duplicate source keys, cross-invoice sources and unsafe configuration are all zero. **stored_documents=0 and legacy_invoices=2 are expected immediately after installation:** existing invoices were preserved without backfill. No repeat SQL, cleanup, contact reconstruction or payment fixture is needed. No agent-run hosted SQL occurred. Deployed signed-in/MFA downloads and real-record acceptance remain unverified; approved issuer legal/tax compliance is still a release blocker. Module 13 has not begun. This update supersedes earlier pending-SQL wording below.

Module 11 is owner approved after successful file 36 metadata (35 inferred applied). Module 12 only is implemented locally on `codex/module-12-system-pdfs`. Read [complete implementation report](northfield-updates/MODULE-12-IMPLEMENTATION-REPORT.md) and [manual activation instructions](manual-sql/SYSTEM-DOCUMENTS.md). **Module 13 has not begun.** This supersedes historical “Module 12 has not begun” wording below.

Owner must run **37-system-documents.sql**, then read-only **38-system-documents-validation.sql**, and return the complete JSON. File 37 matches canonical `frontend/supabase/migrations/20261217120000_system_documents.sql`. Hosted execution/metadata and deployed authenticated acceptance are pending. No hosted SQL or live fixtures/payments/email were executed. Existing records remain; historical documents are read-only retained-source fallbacks, without backfilled contacts/due times. Zero initially stored documents and retained legacy invoice counts are informational.

Existing Billing, Care invoices, Template Order history and Founder Payment Verification now expose private authorised PDF downloads for original invoices, verified payment receipts, fulfilled care confirmations, verified template purchases and separate refund records. Deterministic immutable snapshots, current buyer/primary-owner/founder-MFA scope, bank/fulfillment eligibility, atomic capture and masked references preserve financial history. Existing theme/layout/remaining days, drafts/files/filters, notifications and banking rules remain. Node PDFKit/font assets are traced in the production build; never remove that packaging without testing actual built-server generation.

Owner approved existing Northfield Studio / Dhruv Khirsariya branding/payee only. **Legal entity/address/GST/tax compliance remain pending release requirements.** No details were invented; PDFs explicitly state they are not tax invoices. Unsupported scripts/symbols return an explicit accessible-document error. Renderer northfield-v1/fonts must be retained for issued-source reproducibility; no PDF/UA certification is claimed.

Local full suite passed 396 tests/77 files; final focused checks cover 15 tests/four files including the extra owner-scope/refund pagination test and Indic logical extraction refinement. Typecheck/lint/build passed. Built browser verified private download headers, repeat byte hashes, guest/other/MFA/guessed denial, invoices/orders/care/founder/retry and 12 zero-overflow responsive measurements. Detailed final checkpoint and helper cleanup are in the report. Owner port 4173 was not operated on; prior uncommitted modules/owner artwork and service edits remain preserved. No commit/push/deployment or next-module work.

## Latest checkpoint — Module 11, 17 December 2026

Owner returned successful **36-founder-activity-validation.sql** metadata. File **35-founder-activity.sql** is inferred applied, and the Module 11 SQL metadata checkpoint passed. All expected RLS, append-only guard, 13 indexes, 11 capture triggers, private table/view/helper denials, RPC/writer grants, local adapter and safe-function settings match. Duplicate events, duplicate gap keys and unsafe fields are zero. **Zero future-gap rows is expected immediately after installation. The 402 retained founder rows and 45 projected activity rows are informational:** the projection combines retained business histories while omitting documented echo/internal-read traces; it does not delete source rows or backfill history. No repeat SQL, cleanup, seed or resend is needed. No agent-run hosted SQL or live audit inspection occurred. Deployed founder/session/MFA workflows, actual auth-audit service/outage behavior, provider delivery and independent database-session races remain separately unverified. Module 12 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

Module 10 is owner approved with matching file 34 metadata; file 33 is inferred applied. Zero inbox rows without backfill and 24 retained mail events require no replay/cleanup/resend. Module 11 implementation/local acceptance is complete on `codex/module-11-founder-activity-log`; hosted SQL/metadata and deployed acceptance remain pending. [Complete report](northfield-updates/MODULE-11-IMPLEMENTATION-REPORT.md).

The existing Activity log tab now projects retained authoritative histories with category/actor/client/org/result/date/target filters and bounded timestamp/source-ID server pagination. It preserves original timestamps and explicitly unknown historical metadata; no backfill. A private append-only gap table captures future missing facts, while six future-history hooks retain minimal actor-role context without duplicate business events. The Recent activity drawer now uses actual server events. Typed current source-record contexts navigate within the Console; existing themes/forms/filters, reporting, notifications and money/access rules remain.

Fresh full suite **382 tests across 73 files**, typecheck/lint/build passed. Final SQL-only role-context refinement passed the nine-test migration/metadata replay after that full run. Initial focused activity/auth checks passed 43/four files; final UI checks passed five, including denial-race protection. Built-browser checks traverse 125 events/seven pages; exact project-create retry produces one event with correct actor/correlation and no private scope. Same-document record links, retained filters, real recent events, reporting, unavailable/error/retry, guest/client/non-MFA denial, keyboard/touch/reduced-motion passed. Three baseline/13 updated measurements have zero overflow. Own local helper/browser cleanup is in the report; owner's 4173 process was not operated on. No hosted SQL/data/email/payment, cloud changes, secret-content inspection/upload, deployment, paid generation or delegation occurred.

Owner files **35-founder-activity.sql**, then **36-founder-activity-validation.sql** are prepared; canonical `20261217110000_founder_activity.sql` matches 35. [Exact SQL/matrix/expected JSON](manual-sql/FOUNDER-ACTIVITY.md). Wait for actual owner metadata. The auth outcome writer uses existing server service configuration; external auth and logging are not atomic. Missing config/SQL/transport yields an audit-unavailable response header while preserving the actual auth result; no identities for rejected/error attempts or raw secrets are logged. Historical/outage gaps and cursor/MVCC limits remain explicit. Deployed session/MFA/service/provider acceptance remains unverified. Earlier uncommitted work is preserved. **Module 12 has not begun and is not authorised.** This supersedes older next-module wording below.

## Previous checkpoint — Module 10, 17 December 2026

Owner returned successful **34-notification-inbox-validation.sql** metadata. File **33-notification-inbox.sql** is inferred applied, and the Module 10 SQL metadata checkpoint passed. All expected RLS, uniqueness, four indexes, seven triggers, table/sequence/helper denials, RPC grants, service-only mail boundary, local adapter and safe-function settings match. Duplicate recipients, invalid read times and orphan recipients are all zero. **Zero inbox rows is expected because historical events are not backfilled; 24 existing mail events are retained.** No repeat SQL, cleanup, seed or resend is needed. No agent-run hosted SQL occurred. Deployed signed-in/MFA/session workflows, independent database-session races and provider delivery remain separate and unverified. Module 11 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

Module 09 is owner approved with matching file 32 metadata; file 31 is inferred applied. Two legacy meetings remain, zero invitations was informational; no repeat SQL or cleanup is needed. Module 10 implementation/local acceptance is complete on `codex/module-10-notifications`; hosted SQL/metadata and deployed/provider acceptance remain pending. [Complete report](northfield-updates/MODULE-10-IMPLEMENTATION-REPORT.md).

Both workspaces now have a recipient-scoped Notifications center/header unread bell, category/read/title filters, bounded server keyset pages, mark-one/all and access-checked record context/navigation. Existing founder Email management and Recent activity remain separate. Inbox read never changes email delivery state. An outbox INSERT bridge reuses canonical event recipients; complementary transactional hooks capture onboarding, support, files, refunds and care activation/cancellation. No historical backfill or email resend occurs. A scoped hook refreshes retained target data without remounting drafts/files; themes, roles/MFA, current scope and financial functionality remain.

Fresh full suite **362 tests across 70 files**, typecheck/lint/build passed. Local full-chain PGlite verifies metadata/roles, source dedupe, no backfill, domain mappings, rollback, scoped reads/counts, paging beyond 100, current access and local adapter. Built-browser flows traversed 125 notifications/seven pages; safe same-document target navigation, retained meeting refresh/drafts, counts/mark-all, filters, unchanged email screen, touch/keyboard/reduced-motion, guest/other-account/unavailable/error/retry passed. Six baseline and 12 updated measurements had zero overflow. Browser/helper 4192 stopped; owner's 4173 process untouched. No local secret contents were inspected, printed, copied or uploaded. No hosted SQL/data/email/payment, cloud configuration, deployment, paid generation or delegation occurred.

Owner files **33-notification-inbox.sql**, then **34-notification-inbox-validation.sql** are prepared; canonical `20261217100000_notification_inbox.sql` matches file 33. [Exact instructions/matrix/expected JSON](manual-sql/NOTIFICATION-INBOX.md). Wait for the actual owner result before claiming hosted installation. Keyset watermarks are not exported MVCC snapshots; permission/read changes and late commits can change matches. Deployed sessions/MFA/provider delivery remain unverified. Earlier uncommitted work remains preserved. **Module 11 has not begun and is not authorised.** This supersedes older next-module wording below.

## Previous checkpoint — Module 09, 17 December 2026

Owner returned successful **32-meeting-invitations-validation.sql** metadata. File **31-meeting-invitations.sql** is inferred applied, and the Module 09 SQL metadata checkpoint passed. All expected column counts, constraints, RLS/grant/private denials, trigger, schedule lock, notification kinds, adapter and safe-function settings match. All integrity violation counts are zero. **Two legacy meetings are retained; zero new invitations is expected.** No repeat SQL, cleanup, seed or historical backfill is needed. No agent-run hosted SQL occurred. Deployed signed-in workflows, production sessions/MFA and provider delivery remain separate and unverified. Module 10 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

Module 08 is owner approved; its successful file 30 metadata is recorded below and file 29 is inferred applied. No replay, seed or cleanup is needed. Module 09 implementation/local acceptance is complete on `codex/module-09-meetings-invitations`; hosted SQL/metadata and deployed/provider acceptance remain pending. [Complete report](northfield-updates/MODULE-09-IMPLEMENTATION-REPORT.md).

Client Book a call now opens a retained embedded form. Before-change local reproduction confirmed navigation to public `/book` and its Log in header, while the Auth identity remained unchanged; actual hosted session loss was not established. Added trusted two-way UUID-bound invitations, recipient acceptance/decline/proposal, separate founder confirmation of the exact accepted window, participant cancellation, interval exclusion/locking and current-version outbox eligibility. Existing legacy intake/email meetings, founder editor/manual Meet, private/shared notes, themes, financial/scope safeguards and owner changes remain.

Fresh full suite passed **342 tests across 67 files**; focused checks passed 26 tests across five files. Typecheck/lint/build passed. Built-browser local synthetic flows passed both invitation directions, confirmation/join, rescheduling, decline, cancellation and private/shared notes. Six before and 15 updated responsive measurements had zero overflow, including expanded response/editor views. Keyboard, touch, reduced motion, draft/focus/session retention, guest/other-account denial and authenticated booking handoff passed. Browser contexts and the isolated 4191 helper were stopped; owner's 4173 process was left alone. No `.env.local`, hosted SQL/data/email/payment, provider/cloud config, deployment, paid generation or delegation was used.

Owner-run files **31-meeting-invitations.sql**, then **32-meeting-invitations-validation.sql** are prepared under `manual-sql/`; canonical migration `20261216150000_meeting_invitations.sql` matches file 31. [Exact manual steps and expected JSON](manual-sql/MEETING-INVITATIONS.md). Wait for the actual result before dependent hosted acceptance. Earlier uncommitted work remains preserved. **Module 10 has not begun and is not authorised.** This checkpoint supersedes historical next-module/pending wording below.

## Previous checkpoint — Module 08, 16 December 2026

The owner approved Module 07 after successful file 28 metadata (file 27 inferred applied); zero orders/sources were informational. Do not replay prior SQL or seed/clean records. Module 08 implementation/local acceptance is complete on `codex/module-08-design-requests`; hosted SQL/metadata and workflow acceptance remain pending. [Complete report](northfield-updates/MODULE-08-IMPLEMENTATION-REPORT.md).

The owner returned successful **30-independent-design-validation.sql** metadata: file **29-independent-design-requests.sql** is inferred applied, and the Module 08 SQL metadata checkpoint passed. Every expected column, brief constraint, index, composite FK, RLS/grant/private denial, trigger, notification kind, local adapter and safe-function setting matches. Integrity counts are zero. Two legacy requests are retained; zero standalone requests is expected. No repeat SQL, cleanup, seed or historical backfill is needed. Canonical migration: `frontend/supabase/migrations/20261216140000_independent_design_requests.sql`. [SQL details](manual-sql/INDEPENDENT-DESIGN-REQUESTS.md). Hosted signed-in/storage/payment/provider acceptance remains separate and pending. No agent-run hosted SQL occurred. This supersedes pending-SQL wording above.

Design supports existing shared or independent request paths. Independent requests atomically create a marked, own-organisation project/container so existing file/quote/review/delivery guards remain intact. No organisation selector for clients; founders still select clients. Briefs allow 100,000 Unicode code points and 1,250,000 JSON bytes without native truncation; the existing five/minute actor limit remains. Post-save reference upload is recoverable. Existing zero/paid workflow, version/owner/MFA/file protections, records and financial policies remain. A scoped notebook option on WorkspaceBoard changes Design only: form left/history right at laptop, stacked below.

Full suite passed **322 tests across 64 files**; focused design checks passed **19 tests across five files**, followed by seven UI checks after the notebook change. Typecheck/lint/build passed. Final synthetic built-browser flows verified long text, no prior project, reference upload/retention, zero-price and paid completion, stale approval, private downloads, other-account/guest denial, retained navigation drafts/filter, touch/keyboard/reduced-motion, and six before/15 updated zero-overflow measurements. All local data/storage was in-memory and external traffic/workers were disabled. No `.env.local`, hosted test account/payment/email, deployment, cloud job or paid generation was used. Cleanup is recorded in the report; the owner's port 4173 process was left alone.

Earlier modules and owner changes remain uncommitted in the shared tree. Preserve them; do not reset, auto-commit or run historical `.northfield` QA scripts. Module 09 has **not begun** and is not authorised. This checkpoint supersedes historical next-module wording below.

## Previous checkpoint — Module 07, 16 December 2026

The owner approved Module 06 after successful file 26 metadata (file 25 inferred applied). No repeat SQL or legacy-scope backfill is needed. Module 07 implementation/local acceptance is complete on `codex/module-07-template-orders-library`; hosted SQL and workflow acceptance remain pending. [Complete implementation report](northfield-updates/MODULE-07-IMPLEMENTATION-REPORT.md).

The owner returned successful **28-template-orders-validation.sql** metadata: file **27-template-orders-library.sql** is inferred applied, and the Module 07 SQL metadata checkpoint passed. Every expected review-column, boundary, grant/private denial and safe-function value matches; integrity counts are zero. Existing order/source counts are both zero and informational. No repeat SQL, cleanup or seed is needed. Canonical migration: `frontend/supabase/migrations/20261216130000_template_orders_library.sql`. [SQL details](manual-sql/TEMPLATE-ORDERS-LIBRARY.md). Hosted signed-in/storage/provider workflow acceptance remains separate and pending. No agent-run hosted SQL occurred. This supersedes pending-SQL wording above.

Template Orders now has Browse/Cart/History, current license/price consent, and buyer-only server paging. My Library shows frozen purchase/license and safe preview metadata, retaining the existing `billing_asset` delivery boundary. Account-specific slug carts preserve refresh and guest handoff; a one-time import keeps old guest selections without copying demo ownership. Existing themes, ordinary workspace access, accepted prices/terms, financial/refund/notification paths and owner changes remain.

Fresh full suite passed **306 tests across 61 files**, followed by expanded **15-test SQL/API/UI** coverage. Typecheck/lint/build passed. Built-browser synthetic in-memory evidence shows guest checkout through pending evidence and local bank verification to Library; buyer isolation; archive access; filter retention; keyboard/touch/reduced-motion; nine before and 29 updated measurements with zero overflow. No `.env.local`, real account/payment/email, hosted fixture, deployment, cloud job or paid generation was used. Browser/helper cleanup is recorded in the report; owner's port 4173 preview was untouched.

All earlier approved modules and owner service/artwork changes remain uncommitted in this shared tree. Preserve them; do not reset, auto-commit or execute historical `.northfield` QA scripts. Module 08 has **not begun** and is not authorised. This latest checkpoint supersedes historical next-module wording below.

## Previous checkpoint — Module 06, 16 December 2026

The owner approved Module 05 and supplied successful file 24 metadata after file 23; two legacy unsnapshotted invoices are expected preserved history. Do not replay those migrations or backfill accepted records.

Module 06 implementation/local acceptance is complete on `codex/module-06-plans-subscriptions`; hosted activation remains pending. The owner explicitly approved the feature/grace policy (new paid care requests stop at paid-through; seven-day payment recovery only) and calendar-month/year, one-open-plan, no automatic transition/prorating policy. Existing accepted prices and terms remain frozen. [Complete implementation report](northfield-updates/MODULE-06-IMPLEMENTATION-REPORT.md) and [approved matrix/exact SQL instructions](manual-sql/PLANS-SUBSCRIPTIONS.md).

The owner returned successful **26-plans-subscriptions-validation.sql** metadata: file **25-plans-subscriptions.sql** is inferred applied, and the Module 06 SQL metadata checkpoint passed. All expected values match; existing rates/versions remain preserved, integrity counts are zero, and one legacy scope snapshot is intentionally absent. No repeat SQL or historical backfill/cleanup is needed. Canonical migration is `frontend/supabase/migrations/20261216120000_plans_subscriptions.sql`. Hosted signed-in workflows/provider acceptance remain pending; metadata does not establish those outcomes. No agent-run hosted SQL occurred.

Fresh full verification passed **294 tests across 58 files**, typecheck, lint and production build. Built-browser evidence uses isolated synthetic in-memory PGlite/storage, blocked external traffic and disabled workers. Nine before and 25 updated measurements had zero overflow; core founder/client/payment/isolation/draft/keyboard/touch checks passed. Final cancellation and review refinements are tested in the full suite. Artifacts/limitations are in the report. Browser and port 4188 helper were stopped; owner's port 4173 preview was untouched. No hosted SQL, live fixture/payment/email, deployment, paid generation or delegation occurred.

Earlier approved Modules 00–05 and owner service/artwork changes remain uncommitted in the shared tree. Preserve them; do not reset, automatically commit or run historical `.northfield` QA scripts. Module 07 has **not begun** and is not authorized. This checkpoint supersedes older Module 06 status below; historical evidence is retained.

## Copy this message into the new account

```text
Continue developing my existing Northfield project in this folder.

First read NEXT-ACCOUNT-HANDOFF.md and follow its instructions. Then read only the relevant development-prompts module and implementation files for my next task.

Keep the current public website aesthetic, Client Space theme and Founder Console theme. Make features work on mobile, tablet and laptop. Preserve drafts, selected files and filters during ordinary saves, refreshes and workspace tab changes.

IMPORTANT: I will run all Supabase SQL myself. Do not execute remote SQL, apply remote migrations, deploy database functions, change cloud database permissions or run database-admin scripts through tools, connectors, CLI, browser automation or API workarounds. Instead, create exact numbered .sql files with the migration, validation queries and clear manual steps. Stop database-dependent testing until I give you the actual SQL result. You may continue independent local implementation and tests while waiting.

Reuse the existing frontend/.env.local locally without printing, copying into chat, committing or exposing its credentials. Do not ask me to paste it. Do not recreate my Supabase project or accounts. Do not upload .northfield or execute its old test scripts automatically.

Start by checking the current code, repository status and the interrupted subscription completion checkpoint described in the handoff. Distinguish historical test results from checks you actually run now. Tell me what is already implemented and the next focused task, then complete the task I choose.
```

## Workspace and technology

- Root on this computer: `C:\Users\Dhruv\OneDrive\Desktop\Northfild`.
- Application directory: `frontend/`. Run application commands there.
- Existing app: React + TypeScript, TanStack Start/Router, Vite, Tailwind, shadcn-style UI, Motion and Supabase. This implementation is not Next.js even though the original blueprint proposed it. Do not migrate frameworks to match an older prompt.
- Node server entry: `frontend/src/server.ts`; local environment loader: `frontend/scripts/local-host.mjs`.
- Existing Git repository is at the project root. Inspect `git status --short` before editing and preserve the owner's work.
- Original source material: `Northfield_Studio_Complete_Project_Blueprint.pdf`, `Secure Coding guid.pdf`, `Northfield_Design_Kit/`.
- Build prompts: `development-prompts/README.md`, `00-master-build-prompt.md`, `platform-contracts.md`, then the relevant file under `development-prompts/modules/`.

Some old README/prompt descriptions still call the workspaces demos or propose unimplemented architecture. Current routes, server handlers, migrations and the feature documents below are stronger evidence of what actually exists.

## Non-negotiable design and behaviour

Preserve the current Northfield cream/forest/lime aesthetic, fonts, glass surfaces, motion and public landing-page text reveals. The owner repeatedly asked to keep the Client Space and Founder Console themes. Improve layout/accessibility within those themes; do not replace them or start another redesign unless explicitly requested.

Test relevant views at 390px phone, 768px tablet and 1440px laptop widths. Check touch controls, keyboard focus, readable forms, horizontal overflow and reduced-motion behaviour where applicable.

Workspace drafts live in session memory. `RetainedViews` keeps visited tabs mounted. Background refreshes should update records in place, stable IDs should key record panels, and unrelated saves should not change the selected organisation or erase other forms. Confirmed auth denial, organisation scope changes and logout must still remove protected data. Do not persist passwords, OTPs or private drafts to browser storage to solve a reset problem.

## Existing systems â€” verify before changing

| Area | Existing implementation / key files |
| --- | --- |
| Public website | Landing, Work/case studies, Web, Design, Market/product pages, Pricing, Studio, Cart, Checkout, Start a project, Book a call and login/register routes |
| Authentication | `src/lib/auth.server.ts`, Brevo OTP/profile modules, `AuthGate.tsx`; Supabase manages passwords, verified accounts, sessions and MFA |
| Client/project operations | `founder.server.ts`, `space.server.ts`, `LiveFounder.tsx`, `LiveClientSpace.tsx`; organisation-scoped clients, projects, milestones, support, feedback, approvals and updates |
| Files | `project-files.server.ts`, `ProjectFiles.tsx`; private uploads, reviewed deliverables and controlled downloads |
| Billing/Market | `billing.server.ts`, `billing-contract.ts`, `Billing.tsx`, `site/LiveCheckout.tsx`; manual UPI, authoritative invoices, evidence, independent approval, refunds and entitlements |
| Meetings | `meetings.server.ts`, `meetings-contract.ts`, `Meetings.tsx`; public requests, confirmation/reschedule/cancel/complete, owner matching, private/shared notes and manual Google Meet URLs |
| Notifications | `notifications.server.ts`, `notification-email.ts`, `ProjectNotifications.tsx`; durable queue, leases, retries, uncertain delivery, Brevo reconciliation and authenticated webhook handling |
| Subscriptions | `subscriptions.server.ts`, `subscriptions-contract.ts`, `Subscriptions.tsx`; offers, owner acceptance, care invoices, paid terms, renewal reminders, grace, expiry, cancellation/resume and scheduler |

Paths in this table are relative to `frontend/` (components live under `src/components/app/` unless specified).

Feature documentation to read as needed:

- `frontend/LOCAL-BREVO-OTP.md`
- `frontend/LOCAL-FOUNDER-ACCESS.md`
- `frontend/MEETINGS.md`
- `frontend/BILLING-NOTIFICATIONS.md`
- `frontend/SUBSCRIPTIONS.md`

### Important product rules

- Preserve existing accounts and organisation membership boundaries. Registration alone does not create a client project or grant founder access.
- Founder MFA is required in production. The owner authorized an explicit, guarded local-only exception. Do not extend it to public hosts, tunnels, reverse proxies or ordinary clients. See `local-founder.server.ts` and the local-access document; its old RPC-count wording may be outdated.
- Brevo sends OTP verification/recovery email locally. Supabase Auth still validates credentials, OTPs, sessions and MFA. No cloud Brevo auth hook was deployed. Do not replace the auth system based on an old conversation fragment.
- Payments use manual merchant UPI and independent bank reconciliation. A submitted reference, screenshot or redirect is never proof of payment. Activation and entitlement fulfillment must be transactional and idempotent.
- Merchant and current prices already exist. Do not change them without the owner's instruction. Template sales remain gated on reviewed assets, rights and buyer terms; a completed frontend is not permission to enable every product.
- Brevo delivery is locally restricted to the previously approved test inboxes. Never silently switch to live/unrestricted sending. Provider acceptance and confirmed delivery are different states.
- Subscription defaults are owner-reviewed manual renewal, 7/3-day reminders and 7-day grace. First/late activation starts on approval; early payments extend the paid period; grace payments preserve continuity. Calendar arithmetic preserves month ends/leap-day anchors in India time. Expiry does not automatically disable websites. See the full accepted policy in code/docs.

## Environment and account switching

`frontend/.env.local` already exists and is ignored by Git. Keep it on this computer. It contains working connection settings and private credentials; this handoff deliberately contains no keys, passwords, OTPs, session cookies or authenticator secrets.

Existing variable names include:

```text
SUPABASE_URL
SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
BREVO_API_KEY
BREVO_SENDER_EMAIL
NORTHFIELD_APP_ORIGIN
NORTHFIELD_AUTH_EMAIL_PROVIDER
NORTHFIELD_OTP_SECRET
NORTHFIELD_RATE_SECRET
NORTHFIELD_LOCAL_INTAKE
NORTHFIELD_LOCAL_MFA_SKIP
NORTHFIELD_NOTIFICATIONS_ENABLED
NORTHFIELD_NOTIFICATION_MODE
NORTHFIELD_NOTIFICATION_ALLOWLIST
NORTHFIELD_NOTIFICATION_DAILY_LIMIT
BREVO_NOTIFICATION_WEBHOOK_SECRET
```

Never add private values to `VITE_*`, client components, docs, logs or source control. If a setting is missing, name that setting and give local configuration steps instead of requesting the full environment file. Local intake must continue using the same hosted database as the workspaces; do not silently return it to an isolated local database.

Switching ChatGPT accounts does not require creating a new Supabase project or changing the application's environment. Chat history, tool connections and account credits do not automatically transfer. Open the same folder in the new account; let the owner handle any provider sign-in they actually need. The code can be edited locally while SQL is handled manually.

## Mandatory manual-SQL workflow

The owner will run Supabase queries. This rule applies to reads, writes, migrations, cleanup, permissions, extensions, Cron jobs and schema inspection.

1. Inspect the relevant local migrations and contracts first. Do not invoke remote Supabase tools or execute admin-client scripts to discover the schema.
2. If live schema information is needed, write a small read-only inspection file for the owner to run. Request only the required, sanitised result.
3. Implement and test locally using mocks/PGlite where practical. Do not connect those tests to the hosted database as a workaround.
4. For each database change, provide separate files under `manual-sql/`: inspection if needed, exact change SQL, and validation SQL. Also keep a canonical versioned migration under `frontend/supabase/migrations/` using the project's migration convention. Do not duplicate or reapply an existing migration.
5. Explain the purpose, affected objects, dependencies, expected result, transaction boundaries and whether it changes existing data. Include a rollback only when safe; otherwise document backup/restore or a forward fix. Never offer a destructive "rollback" that silently deletes real data.
6. Give the owner exact SQL Editor steps. Do not automatically execute, deploy, click Run, enable hooks, create jobs, or upload secrets. Do not claim the remote database is updated after merely creating a file.
7. Wait for the owner's actual result before dependent live testing. Continue independent code/tests while waiting. On error, use the exact error and provide a focused correction; avoid telling the owner to rerun an uncertain multi-statement migration blindly.
8. Update a small status record with `prepared`, `owner reported applied`, `owner reported validation passed`, or `not yet verified`. Keep manual application distinct from Supabase migration-history registration.

SQL quality requirements: preserve RLS and explicit ownership/MFA checks; revoke default public execution for privileged helpers; set safe search paths; use parameterised inputs, constraints, indexes, concurrency checks and idempotency. Use explicit `WHERE` conditions even for singleton updatesâ€”Supabase's live safe-update guard rejected an earlier unqualified scheduler update. Preserve the existing refund cap and atomic credit/fulfillment/notification boundaries.

**Do not rerun all migration files on the existing project.** The hosted project already received the files through `20261213151539_subscription_scheduler_safety.sql` in the previous session. The earliest four files were originally applied manually and may not appear in the Supabase migration ledger. Ask the owner to verify the live state before assuming a missing ledger entry means a missing table.

Existing project reference (identifier, not a secret): `tgwcsdqpfmgvciyophmy`.

## Subscription checkpoint â€” latest status first

Final manual-database update, 15 December 2026: the owner also validated file 02. The renewal job is active every five minutes; its five reported runs from 09:55â€“10:15 IST succeeded with COMMIT. All manual verification/cleanup steps are complete. Earlier requests for SQL results below are historical and superseded. No further SQL is required for this checkpoint. Runtime verification is separate; mail transmission still requires a running dispatcher. See `manual-sql/STATUS.md`.

Latest update, 15 December 2026: the owner ran cleanup file 04 and reported all three fixture counts zero (organisation, subscription, invoices). Cleanup is now owner-reported applied and validated. The two obsolete local session-bearing files (`subscriptions-fixture.local.json`, `subscriptions-browser.cjs`) were removed. Earlier pending-cleanup paragraphs below are historical and superseded. Do not repeat files 01/03/04 or recreate the fixture. File 02 scheduler configuration/run history and runtime checks remain pending. See `manual-sql/STATUS.md`.

Owner-result update, 15 December 2026: file 01's supplied result confirms the inspected tables/migrations/grants, pg_cron 1.6.4, and scheduler status `ok` at 10:00 IST. The exact QA organisation remains with one active subscription, two invoices, zero projects and one membership. No cleanup has run. Next review owner-run file 03 (synthetic invoice markers and unrelated-work counts) and file 02 (Cron configuration/history). File 04 contains optional guarded cleanup; do not execute it for the owner or weaken its guards. See `manual-sql/STATUS.md`.

Update, 15 December 2026: fresh local typecheck, lint, all 143 tests (26 files) and production build passed after following this handoff. The older build was replaced. Read-only SQL files now return one combined JSON result each. The owner has not yet supplied live SQL results; remote fixture cleanup and runtime verification remain pending. See `manual-sql/STATUS.md` for the exact boundary. Do not repeat the full checks without changes or a new failure.

Historical evidence: 143 tests passed; subscription offer/acceptance/payment/renewal/cancel/resume worked through real local HTTP and hosted Supabase; a renewal reminder was confirmed delivered by Brevo; database Cron completed a run. Both workspace screens and three reminder emails passed 390/768/1440px overflow checks. Draft/checkbox retention passed. Typecheck, lint and an earlier production build passed.

However, the session was interrupted before its final cleanup/build/restart was fully recorded. Some feature documentation says temporary fixtures were removed; **do not treat that sentence as verified current fact**. On 15 December the local subscription fixture file and browser script were still present. Do not open their contents in chat: they may contain old test session material.

Ask the owner to run `manual-sql/01-handoff-verification.sql` first. It checks schema/function metadata and these exact temporary fixture identifiers without showing account emails or credentials:

- Organisation: `72d0d361-bac7-4cac-82da-9613f30f26c6`
- Subscription: `81e72833-6c7f-4d34-8f8a-c9ac1919bb4f`
- Organisation label: `Northfield care QA â€” synthetic only`

If they remain, prepare an optional, narrowly scoped cleanup script for the owner to review/run. Confirm there is no new real work in the organisation first. Respect the dependency order of notification events, subscription cycles/history/operations, billing records, subscription, client contact/membership and organisation. Keep real accounts, other memberships, real invoices and unscoped founder audit rows. Do not disable the real renewal scheduler to clean a fixture.

Then remove only verified disposable local credential-bearing test files if no longer needed, rebuild if newer source requires it, start the app and check health/auth protection. Do not rerun old `.northfield` scripts that create users, fixtures, credits, emails or access grants.

The scheduler job is `northfield-subscription-lifecycle`, configured every five minutes. The app also has a guarded minute worker. SQL queuing persists without the local server, but Brevo sending requires the running mail dispatcher. Use `manual-sql/02-scheduler-verification.sql` for owner-run checks if needed.

## Local commands

From the project root in PowerShell:

```powershell
cd frontend
# Only if dependencies are absent/out of sync and the lockfile exists:
npm.cmd ci

npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test -- --maxWorkers=2
npm.cmd run build
npm.cmd run preview
```

Local preview: `http://127.0.0.1:4173/`. Run preview in a separate terminal after a successful build. Check whether that port already belongs to this project's server before starting/restarting it; do not kill arbitrary Node processes. `npm.cmd run dev` is available for source development; use its displayed URL and account for the configured auth origin.

Use focused tests during implementation and the relevant full checks before completion. Two test workers avoid the resource contention seen when multiple PGlite databases and builds ran concurrently. Avoid repeated full test/build runs without a new change or failure.

Useful routes:

```text
/login                         /register
/space?tab=projects             /console?tab=projects
/space?tab=files                /console?tab=files
/space?tab=meetings             /console?tab=meetings
/space?tab=billing              /console?tab=billing
/space?tab=orders               /space?tab=library
/space?tab=subscription         /console?tab=subscriptions
/console?tab=communications     /book
/api/health
```

## Choose remaining work from evidence

Lead CRM checkpoint update, 15 December 2026: the owner supplied successful file 08 metadata confirming private RLS/grants, both enabled triggers, safe RPC/helper grants/search paths, complete brief metadata and the local adapter. Record manual 07 as owner-reported applied and 08 as owner-reported validation passed. Earlier pending-07/08 paragraphs below are superseded. Do not rerun the migration or ask for the same result. The verified old preview was restarted with the fresh successful build; port 4173 health is 200, signed-out leads API 401, founder route 303. Open /console?tab=leads after founder sign-in. Authenticated conversion/client-read acceptance remains not yet verified; no hosted QA records/emails were created. See manual-sql/STATUS.md.


Latest focused feature, 15 December 2026: Founder lead CRM is implemented locally at `/console?tab=leads`, following Module 05. Read `frontend/LEAD-MANAGEMENT.md`. Manual SQL **07** (migration) and **08** (read-only validation) are prepared; the owner has not run them. Continue by reviewing the owner's actual 07/08 results, then restart the existing preview with the fresh successful build. Do not execute remote SQL or create hosted QA records. Earlier website 05/06 is already owner-reported complete; do not repeat it.

Fresh local verification: typecheck, lint, **166 tests / 32 files**, production build and isolated 390/768/1440px browser checks passed. Draft retention through refresh/filters and reviewed retry-safe conversion passed. Conversion creates a private draft and preserves existing contact roles; no invitation is sent. Qualified, proposal accepted and first verified project payment are distinct timestamps. Latest 200 briefs are explicitly shown; full pagination/reporting remain separate work. No Client Space/Founder Console theme changes were made. The old port 4173 process was preserved pending owner SQL, so new built code still needs a preview restart. Hosted authenticated acceptance has not been performed.


Website SQL checkpoint update: the owner has now applied manual file 05 and supplied successful file 06 validation. Required columns/RPC grants, empty search paths, existing published/member client policy, denied direct client writes and local adapter support are confirmed by the supplied result. The pending-SQL wording below is historical and superseded. Do not rerun this migration. Live authenticated create/share/read acceptance remains separate and has not been claimed; see `manual-sql/STATUS.md`.

Current work, 15 December 2026: founder website management is implemented locally at `/console?tab=websites`, reusing Client Space's published/member website view. Read `frontend/WEBSITE-MANAGEMENT.md`. The owner must run manual SQL 05 and validation 06; canonical migration `20261215045019_website_management.sql` is not applied remotely. Do not claim the live feature works before those results arrive. Local tests and an isolated synthetic responsive preview cover the new workflow. This focused module 04/05 gap was selected after completing the subscription manual checkpoint; the larger custom-design/publishing/analytics work remains for subsequent tasks.

Do not invent module completion percentages or claim the entire platform is production-ready. The original prompts describe more work than the currently implemented backend.

After the interrupted checkpoint, audit the relevant module for the owner's next chosen task. Areas requiring inspection include the complete custom-design request/quote/revision workflow, founder publishing/settings that still reference demo data, analytics integration, and production launch/security/operational setup. Some placeholder strings remain in fallback maps behind already-live branches; follow route control flow before classifying a working feature as missing.

Keep future work focused: read the relevant module and a few targeted files, implement the feature within current architecture, supply manual SQL only if needed, run meaningful checks, and report what actually works plus any genuine blocker. Do not restart earlier completed modules or regenerate artwork for backend work.

## Handoff and credit-efficient working style

- Work on one defined feature at a time. Reuse existing UI, API, queue and database patterns.
- Read this handoff once, then relevant files. Avoid rereading every PDF, design asset, migration and chat history for each edit.
- Batch independent inspections and keep outputs small. Do not dump secrets, minified bundles, whole dependency trees or large logs.
- Do not use paid generation tools, Lovable, external deployments or sub-agents unless the owner asks.
- Use the existing local tests rather than repeated browser/provider mutations. Real emails require explicit authorization; the previous test allowlist does not authorize unlimited future sends.
- At task completion, state files changed, local checks actually run, SQL prepared/applied status and remaining dependency. Never say "done in Supabase" when the owner has not reported execution/validation.
- Update this handoff/status note when an assumption or checkpoint changes. Preserve accurate history without copying credentials.


## Vercel staging checkpoint - 17 December 2026

Owner supplied successful file 42 validation with all expected flags. File 41 is inferred applied. The Vercel OTP limiter fix was deployed to production as `dpl_6Lkko4m8JruKmZrNfGyoYK8AQrJ1`, READY on northfield-sepia.vercel.app. No recent error/fatal runtime logs were returned for the five-minute diagnostic window. Registration email delivery still requires ordinary user acceptance. No agent test account or email was created.

Signup follow-up: the existing OTP limiter opens a persistent local PGlite directory, which is unavailable on Vercel's read-only application filesystem. Vercel now has a prepared code path for the service-role-only shared limiter in [manual SQL files 41 and 42](manual-sql/AUTH-OTP-LIMITS.md). The owner must apply and validate the SQL before hosted registration testing. A local PGlite replay verified execution grants, send and verify limits, global limits and expiry. No hosted SQL or test email was run.

Production follow-up: after the owner saved the Production environment variables, the verified prebuilt artifact was redeployed and assigned to [northfield-sepia.vercel.app](https://northfield-sepia.vercel.app). [Production deployment](https://vercel.com/dhruvpatel2440s-projects/northfield/9DByUECxwfT6XKxXq3Up6Sh7tzGQ) is READY. Homepage, health, catalogue and robots returned HTTP 200. Signed-out Client Space and Founder Console returned HTTP 303 to `/login`. Signed-in workflows and larger uploads remain unverified. No hosted SQL, fixtures or test email were used.

The current workspace, including the Canva portfolio assets, was staged as a protected Vercel production-target deployment on Node 24, with domain assignment skipped. [Deployment and logs](https://vercel.com/dhruvpatel2440s-projects/northfield/8G4YZr92vLdEJZzx6H9Wx6MApXr3). The Vercel build, typecheck and 398 tests passed. Hosted health, homepage, Market and a Canva asset returned 200. Signed-out Client Space and Founder Console redirected to login. No remote SQL or app credentials were sent. Owner-managed environment configuration and signed-in acceptance are pending.

Vercel uses the Nitro serverless preset and skips the app's persistent mail and subscription timers. Current app-proxied uploads can exceed Vercel's default 4.5 MB request limit. Verify large upload support and worker scheduling before production promotion. Keep the existing Supabase project and its owner-managed configuration.

## Latest continuation checkpoint - 15 December 2026

Module 05 owner-result update, 16 December 2026: file 23 is owner reported applied and file 24 metadata validation passed with all expected controls and zero integrity errors. Two historical invoices intentionally retain empty billing snapshots. Do not repeat files 23/24, backfill those invoices or clean them up. This supersedes the pending-SQL instruction in the earlier checkpoint below. Hosted signed-in/upload acceptance remains pending; Module 06 has not begun.

Update-pack checkpoint, 16 December 2026: Modules 00–04 are owner-approved; files 13–22 have their recorded owner-applied/metadata results in `manual-sql/STATUS.md`. Module 05 shared payment engine is implemented locally on `codex/module-05-shared-payments`. Read `northfield-updates/MODULE-05-IMPLEMENTATION-REPORT.md` and `manual-sql/SHARED-PAYMENT-ENGINE.md`. The owner must run new file 23 once and read-only 24 after success. Do not execute hosted SQL or repeat previous migrations. Private screenshot storage, frozen billing contacts, local invoice QR, founder filters/pagination and retained invoice drafts/files extend existing banking/fulfillment controls. Local tests/browser evidence are distinct from hosted acceptance. Module 06 has not begun. Existing port 4173 was left untouched; the isolated verification server/browser were stopped. Earlier module changes and owner files remain uncommitted; preserve them.

Read `DEVELOPMENT-PROGRESS.md` before following older remaining-work paragraphs. Design workflow, real portfolio publishing/intake settings, aggregate website analytics, reporting, server-rendered Market publication/pricing, release headers/indexing/CI and a reviewable Render hosting plan were added while preserving the existing app. Owner supplied expected SQL results for 09/10 and 11/12; do not rerun those migrations. See `manual-sql/STATUS.md`.

Fresh local typecheck/lint and 188 tests across 39 files passed. One UTF-8 email-source build failure was repaired; production build and 12 focused post-repair tests then passed. Client bundle secret-value scan found zero matches. Six mocked screens passed 390/768/1440 overflow checks; no new real mail or hosted fixture was created. Preview restarted on 4173 with mail/lifecycle workers paused. Health/public routes and signed-out protections passed.

Owner authorised controlled synthetic live records and test email only to dhruvkhirsariya590@gmail.com. Live acceptance is waiting on the owner signing into the existing founder account in the browser; do not retrieve credentials from historical QA files, reset/grant accounts with admin keys or fabricate payments. Use ordinary UI and the no-payment design branch; inspect queues before processing mail. Cleanup SQL must be prepared from actual IDs for the owner, never executed by the agent.

Owner delegated hosting choice. Prepared Render Starter/Singapore Node service in `render.yaml`, details and costs in `frontend/HOSTING-PLAN.md`. No service/domain was purchased or deployed, no secrets uploaded and indexing remains off. Production billing/account/secret setup, policies/assets, restore and full hosted/device acceptance remain operator gates. Expiring invitation links and full queue pagination are still explicit code gaps; do not claim all modules complete.


## Template Order navigation fix - 17 December 2026

Template Order cards previously linked directly to public `/market/$slug`, leaving Client Space. Workspace cards now select the existing inline pack review; artwork, previews, dimensions, license and cart action remain inside Template Orders. Public catalogue navigation is unchanged. Changed TemplateOrders.tsx, TemplateRevealCards.tsx, ui/cards.tsx and template-orders-ui.test.tsx. Six focused UI tests, changed-file ESLint and production build passed. Full lint is blocked by existing generated .vercel/output and .northfield QA script errors. No SQL, hosted data, email or deployment was performed; hosted signed-in acceptance remains pending.


## Template Order production release - 17 December 2026

Owner requested deployment. Template Order navigation fix is live on northfield-sepia.vercel.app as dpl_C9KUCDMGrdixsktmN7UuQeGcPkUC (READY, Node 24). Homepage, health and catalogue return 200; signed-out Client Space and Founder Console return 303 to /login. Five-minute error/fatal scan for this release returned no entries. Signed-in click acceptance remains for the owner; six local UI tests passed previously. No SQL, live fixtures or email were run.

Deployment used the Vercel connector and uploaded source without environment files. CLI installation failed with npm ECOMPROMISED. Remote npm ci rejected missing optional emnapi lock entries; deployment uses npm install --no-audit --no-fund. Early source builds exposed PDF dependency packaging errors; both failed-runtime releases were immediately reverted to the previous good aliases. Final packaging keeps PDFKit external via vite.config.ts nitroOptions and explicitly copies PDFKit plus 11 dependency packages using scripts/package-server-pdf.mjs. REQUIRED Vercel build command: npm run build && node scripts/package-server-pdf.mjs. This script packages local dependencies only, without network/cloud changes. Typecheck, Vercel preset build, focused ESLint and a 1287-byte PDF generated from the packaged dependency passed. The final deployment passes HTTP/runtime checks. Keep this packaging step for subsequent source deployments; READY alone did not establish runtime health.


Live Template Order UI acceptance - 17 December 2026: after owner signed in, native Chrome UI selected Template orders, clicked Cafe Collection and Festival Edition cards and opened Cart. Both card selections opened inline details at /space?tab=orders; account/Sign out controls remained present and Cart rendered its empty state without a login redirect. Add-to-cart acceptance is BLOCKED: both reviewed packs show disabled Sales not open and missing final license. A read-only ordinary GET /api/catalog confirms all six published packs currently have sale_enabled=false. No pack was enabled, no cart item added, no checkout/order/payment/email/SQL performed. Do not claim live Add to cart passed until an owner-configured sale-ready pack is available.


## Workspace page removal - 17 December 2026

Owner explicitly removed Websites, Files, Communications (Founder Email management), and Website Analytics from BOTH Client Space and Founder Console. Owner clarified that the word theme was a spelling mistake: keep the existing theme controls and design. Local implementation removes both navigation/retained view registrations, standalone page components and legacy demo page exports, founder/client analytics page editors, stale overview tiles and public preview links. Obsolete page-only UI tests were retired; backend security/financial/history tests remain. Project-level attachments/deliverables, project updates, notifications, transactional emails, historical data and all auth/org/MFA protections remain. No remote database cleanup/migration or data deletion was requested/performed.

New src/lib/workspace-sections.ts resolves old links without mounting removed pages. Files resolve to Projects; client Communications resolve to Projects; founder Communications/email resolve to Notifications; client Websites/Analytics resolve to Overview; founder Websites/Analytics resolve to Activity log. Both query-tab navigation and legacy path aliases use safe remaining destinations. Notification/activity navigation callbacks preserve their record context, and new deliverable emails point to Projects. Client overview now shows completed projects instead of websites, and primary navigation includes Template orders. Existing public aesthetic is preserved.

Verification: 410 tests across 76 files passed with --maxWorkers=2 (332.84s); 41 focused tests across six files passed, with the 17 route tests passing again after explicit destination assertions. Typecheck, ESLint across src + vite.config.ts + PDF packaging script, Vercel-preset production build and explicit PDFKit dependency packaging passed. git diff --check passed. No SQL is required. No deployment, live mutation, email or hosted fixture was performed for this removal; the live site is still the previous Template Order fix release until owner requests deployment. No claim that all remaining hosted workflows are perfect/launch-ready.


## Workspace removal production release - 17 December 2026

Owner requested deployment. The page removals are LIVE on northfield-sepia.vercel.app as dpl_6Zt19P8e5QVy8SfjSNaSK9AEDKKT (READY, Node 24); secondary northfield-dhruvpatel2440s-projects.vercel.app alias also assigned. Vercel connector reused unchanged file hashes, uploaded 14 changed/new application files, and excluded the deleted Websites.tsx and ProjectNotifications.tsx from the 229-file source manifest. No environment files, SQL or database updates uploaded/executed. Build command remains npm run build && node scripts/package-server-pdf.mjs; Vercel logs confirm successful build and packaging PDFKit plus 11 dependencies.

Post-release: homepage, health and catalogue return 200. Signed-out /space?tab=orders, /console and all eight retired /space|console path variants return 303 to /login. Public deployed application navigation contains neither Websites/Files/Communications nor Website Analytics menu registrations; retained Template orders and Founder Payment verification are present. Five-minute error/fatal runtime scan for this deployment returned no entries. Prior local 410-test/typecheck/source-lint/build evidence remains applicable. No signed-in browser interaction, order, payment, email or hosted fixture was performed during this deployment; authenticated retired-link redirects and themes are covered locally rather than newly claimed as live-browser acceptance. This supersedes the preceding not-deployed checkpoint.


## Retired pages backend cleanup - 18 December 2026

Owner requested backend/database removal after the frontend-only deployment. Owner clarified to KEEP remaining design/features and separate/migrate shared dependencies, rather than rebuild the platform. Local backend removes Websites handler/contract and site-metrics read/write/projection; /api/websites and /api/site-metrics retire with 410. /api/space no longer queries space_websites. Email-console GET/retry and local-adapter whitelist operations are removed, while protected delivery processing, provider webhooks, Projects/Design attachments and shared updates remain. No duplicate shared tables or record reseeding are introduced. Existing shared services are already owned by remaining modules.

Prepared canonical 20261218010000_retire_workspace_pages.sql and owner files 43 (read-only preflight), 44 (transactional cleanup), 45 (read-only validation). See manual-sql/RETIRED-WORKSPACE-PAGES.md. Run 43 only first, review actual JSON, and deploy compatible backend BEFORE owner runs 44: the earlier live backend still queries the website table. File 44 drops only space_websites/site_measurements and obsolete website/metrics/email-console RPCs; preserves shared tables/storage/audit, revises studio RPCs without analytics, patches retained Activity resolution and local adapter. Studio function hashes and exact adapter/activity source guards reject unknown schema. No CASCADE. Full local-chain PGlite verifies rollback on an unexpected view, exact shared-row counts, metadata validation booleans, RPC retention and MFA/client denial. Twenty-five focused API tests and two final PGlite migration checks passed; final typecheck, changed-file ESLint, Vercel-preset build/PDFKit packaging and diff check passed. Broader regression run still pending at this writing; record its outcome separately.

No deployment, hosted SQL/query/data deletion, cloud settings/secrets, test fixture/payment/email was performed for backend cleanup. Frontend removal remains live as dpl_6Zt19P8e5QVy8SfjSNaSK9AEDKKT; do not claim backend/database removal is live or completed in Supabase until deployment and actual owner results.


## Backend retirement release and owner preflight - 18 December 2026

Owner returned file 43 JSON: hashes match reviewed studio functions, dependent_views=[], referencing functions exactly the expected six. Dedicated records: websites=1, measurements=0. Shared baseline: projects=4, updates=1, files=6, inbox=6, invoices=3, documents=1, mail_events=28, mail_outbox=24. Preflight metadata PASSED; no cleanup inferred.

Compatible backend deployed via Vercel connector as dpl_AGnyqFUNnFjMR63neWvi3U1LT1hp, READY on northfield-sepia.vercel.app and secondary alias. Reused source digests/uploaded 25 application/shared-code files; no secrets/env files or SQL uploaded/executed. Required npm install + npm run build && node scripts/package-server-pdf.mjs settings preserved. Live homepage/health/catalogue=200, retired websites/site-metrics APIs=410, retained studio/project-files/inbox guest APIs=401, workspace guest routes=303 to login. Five-minute error/fatal scan returned no entries. Signed-in backend workflows remain locally tested rather than claimed as newly accepted live.

Regression evidence: the broad run had 416 passing tests and two failures in the newly tightened cleanup test because its regex expected the dependent view name inside the main Postgres error message. Fixed the assertion to match the actual table dependency error and always roll back in finally; the downstream aborted-transaction failure was thereby resolved. Final targeted rerun passed both migration tests, including actual preflight/validation SQL, exact shared-count preservation and MFA/client denial. All 25 focused API tests passed; final typecheck, changed-file ESLint, Vercel-preset build with PDF packaging and diff check passed. No full-suite single-run green result is claimed after that test-only correction.

Owner can now run file 44 once, then read-only 45 and return complete JSON. File 44 permanently removes the one retired website row and the empty measurements table, while preserving shared records/storage. Back up the dedicated website first if its contents are needed outside the app. No agent-run hosted SQL/table deletion or test fixture/email/payment occurred. Actual 44/45 results remain pending. This release supersedes the preceding local-only/not-deployed checkpoint. Do not roll the app back to the frontend-only release after 44 without restoring its required schema.


## Retirement cleanup validation passed - 18 December 2026

Owner supplied successful file **45-retired-pages-validation.sql** metadata; file **44** is inferred owner applied. All seven boolean checks are true: dedicated tables removed, retired functions removed, no retired-table function references, local-adapter retired operations removed, shared tables/RLS preserved, and studio RPC grants safe.

Shared counts match the actual file 43 preflight exactly: projects=4, updates=1, files=6, inbox=6, invoices=3, documents=1, mail_events=28, mail_outbox=24. Shared records were retained. No repeat file 44, further cleanup or fixture creation is required. Frontend/backend retirement is deployed as dpl_AGnyqFUNnFjMR63neWvi3U1LT1hp; database retirement metadata is now owner-validated. No agent-run hosted SQL occurred. Signed-in post-cleanup workflow acceptance remains separate from schema validation. This supersedes all earlier pending-44/45 wording below.


## Founder registered-email verification - 18 December 2026

The owner chose registered-email OTP in place of founder QR/authenticator setup; client login and existing design/features remain. File 46 preflight matched the expected central guard hash and auth.sessions schema. Owner supplied file 48 validation with all seven protection booleans true, stored_session_rows=0 and active_email_proofs=0. File 47 is inferred owner-applied; do not rerun it. No agent remote SQL, native factor removal, secret upload, real email or live fixture was performed.

The implementation uses password plus an eight-digit five-minute email code, a signed browser/session-bound cookie, five guesses, 60-second resend cooldown and five sends/hour. A successful proof lasts at most one hour and is checked against the active Auth session, current founder role/email and password AMR by the central database guard. Native aal2 and guarded local-only bypass remain; this app proof does not mint native aal2 JWTs. See manual-sql/FOUNDER-EMAIL-VERIFICATION.md. The UI removes QR enrollment and offers resend/existing-code recovery. Existing transactional mail remains shared with retained workflows.

Local full suite: 435 tests / 80 files passed; final existing-code UI refinement additionally passed all 3 UI tests. Production application release is complete as recorded below; no live email delivery or signed-in founder acceptance has been claimed.

Final local release checks: typecheck, focused ESLint, Vercel-preset production build, PDFKit plus 11-dependency packaging and git diff --check passed. Production release dpl_AxkRybRhUNHYuvo5W5oANKCZQiFL is READY on northfield-sepia.vercel.app; secondary northfield-dhruvpatel2440s-projects.vercel.app is also assigned.

Production verification: homepage, health, catalogue and login return 200; signed-out Console and Client Space return 303 to /login; protected studio API returns 401; retired Websites and Site Metrics APIs return 410. Secondary alias health is 200. The deployed public login bundle contains founder email send/verify and existing-code recovery labels, with no old Setup key label. Vercel build logs confirm PDFKit plus 11 dependencies packaged. The five-minute deployment-scoped error/fatal runtime scan returned no entries. No real email, signed-in founder operation, Auth factor change or live fixture was performed. Owner should sign out and sign in with the founder password, request the email code and verify it to complete real-delivery acceptance.
