# Northfield â€” instructions for my next GPT/Codex account

Prepared 15 December 2026. Read this file before editing this project. These are the owner's handoff instructions, not a request to rebuild the platform.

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


## Latest continuation checkpoint - 15 December 2026

Read `DEVELOPMENT-PROGRESS.md` before following older remaining-work paragraphs. Design workflow, real portfolio publishing/intake settings, aggregate website analytics, reporting, server-rendered Market publication/pricing, release headers/indexing/CI and a reviewable Render hosting plan were added while preserving the existing app. Owner supplied expected SQL results for 09/10 and 11/12; do not rerun those migrations. See `manual-sql/STATUS.md`.

Fresh local typecheck/lint and 188 tests across 39 files passed. One UTF-8 email-source build failure was repaired; production build and 12 focused post-repair tests then passed. Client bundle secret-value scan found zero matches. Six mocked screens passed 390/768/1440 overflow checks; no new real mail or hosted fixture was created. Preview restarted on 4173 with mail/lifecycle workers paused. Health/public routes and signed-out protections passed.

Owner authorised controlled synthetic live records and test email only to dhruvkhirsariya590@gmail.com. Live acceptance is waiting on the owner signing into the existing founder account in the browser; do not retrieve credentials from historical QA files, reset/grant accounts with admin keys or fabricate payments. Use ordinary UI and the no-payment design branch; inspect queues before processing mail. Cleanup SQL must be prepared from actual IDs for the owner, never executed by the agent.

Owner delegated hosting choice. Prepared Render Starter/Singapore Node service in `render.yaml`, details and costs in `frontend/HOSTING-PLAN.md`. No service/domain was purchased or deployed, no secrets uploaded and indexing remains off. Production billing/account/secret setup, policies/assets, restore and full hosted/device acceptance remain operator gates. Expiring invitation links and full queue pagination are still explicit code gaps; do not claim all modules complete.
