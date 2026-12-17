# Module 08 implementation report

Prepared 16 December 2026. Module 08 implementation, local acceptance and owner-reported SQL metadata checkpoint are complete. Hosted workflow acceptance remains pending. Module 09 has not begun.

Owner result received: file 29 is inferred applied from the successful file 30 metadata. Every expected value matches, including both new columns, the 100,000-character brief constraint, standalone unique index, original composite FK, three private RLS tables, execution grants/private denials, enabled file-history trigger, both notification kinds, existing local adapter and both definer functions with empty search paths. Integrity, direct private access and preserved-boundary execution counts are zero. Two legacy requests are retained and zero standalone requests is expected. No repeat files 29/30, cleanup, seed or historical backfill is needed. This supersedes pending-SQL wording in the original rollout steps below. No agent-run hosted SQL occurred.

## Scope and baseline

Read `AGENTS.md`, `NEXT-ACCOUNT-HANDOFF.md`, development/SQL evidence, update master/shared contracts and Module 08, the historical design-services prompt, `DESIGN-WORKFLOW.md`, active Design/file/billing/scope source, contracts, migrations and tests. Extended the existing implementation without rebuilding or changing frameworks.

Branch: `codex/module-08-design-requests`. HEAD: `9cfb03b919c0cf6839f865274c34d7152de5f06d`. All earlier approved modules and owner service/artwork changes remain uncommitted and preserved. No reset, automatic commit, push, deployment, dependency installation, paid generation or delegation occurred. Global themes, fonts, animation primitives, navigation, existing records and financial policies remain.

Module 07 is owner approved. Its file 28 metadata matches all expected values; file 27 is inferred applied. Zero existing orders and active sources are informational. No repeat prior SQL, seeding or cleanup is needed.

## Request paths and project strategy

The existing left-side Submit a design brief panel now offers **Existing shared project** and **New design request**. The existing path lists only authorised, published reusable projects. A client with no projects defaults to the independent path and can submit a poster/logo/social/other creative brief. Switching paths retains the objective and prior selected project. A withdrawn selected project remains visibly unavailable rather than silently changing the selection.

Clients have no organisation selector and omit organisation from the normal design API request/read. SQL derives the primary workspace from trusted mapping/membership and rejects a supplied conflicting organisation. Founders retain their existing client selector, assignment and production MFA requirements. Members may submit requests as before; accepting scope and approving/revising the delivered design remain owner-only. An unassigned/ambiguous account is not silently given unrelated access or a new organisation.

A standalone request atomically creates a dedicated project in that same organisation, then its request, history, notification event, operation and audit. This retains the existing required composite project/organisation FK and all downstream file/quote/review/delivery relations. The container is marked `project_kind='design'`, with a unique standalone request per project. It is excluded from the reusable shared-project picker.

Existing file and quote guards require a published project. The container is therefore shared only with its own client organisation, using the client's title/deadline and a neutral scope message. This is workspace publication, not public-site publication. It contains no founder-private content and does not purchase a website or hosting. The generic Projects surface can show this container; the design request's own lifecycle remains authoritative for design progress.

Existing projects receive default kind `client`; existing requests receive default mode `existing`. Historical briefs, statuses, dates, agreed scopes, invoices, assets and history are retained. No nullable-project cascade or substitute file store was introduced. New containers are created only by an authorised ordinary request, not by applying the migration.

## Long briefs and recovery

New briefs support **100,000 Unicode characters/code points** and **1,250,000 bytes for the complete request JSON**. Zod character counting and PostgreSQL length limits support supplementary characters without treating each emoji as two characters. Valid text is stored exactly, including leading/trailing whitespace, Unicode and line breaks. The objective textarea has no native maxlength/paste truncation or live length counter. Review gives an explicit technical-bound error and retains the draft. The request still needs at least twenty meaningful characters.

Other design actions retain their current 24,000-byte HTTP bound and existing scope/note limits. Supporting documents use the original guarded file library and its current signatures/types and 20 MiB per-file limit. No unlimited-upload claim is made.

The existing five new requests per actor per minute applies to both paths. Request-key/actor locking and exact canonical input comparison make retries repeat-safe. Invalid input and rate checks run before project creation. A failed request/event/history write rolls back the project too; no orphan container or asset reservation is required before committing the brief.

After success, **Add reference assets to saved request** opens that request's existing Project assets and deliverables area. Refreshing or retrying upload does not submit the brief again. A failed post-save refresh leaves a clear saved-request recovery step, with another read on the asset action. Request cards and visited file components stay mounted during normal refresh/filter/tab navigation; selected native files and unrelated drafts remain. Confirmed auth/scope denial still removes protected state. Private text is not persisted to browser storage.

## Existing lifecycle and layout

Non-request actions delegate to the installed design engine. Scope/versioned quote, owner acceptance, independent payment verification, actual bank-credit gate, zero-price acceptance, included revisions, current-version approval, immutable file references, final delivery, closure/cancellation and notification deduplication remain authoritative. There are no new rates, revision charges, refund rules, automatic transitions, provider hooks or paid-feature restrictions.

The Design view uses the existing `WorkspaceBoard`, `Panel`, `RecordPages`, review forms, status badges and project files. A scoped optional `notebook` layout on `WorkspaceBoard` places header/search and brief on the left and request history on the right at 1024/1440 px; mobile/tablet stack logically. Other board consumers keep their previous behavior. Design records use the existing single-column record option within the right side. Global CSS/tokens/fonts were not changed.

The initial browser inspection showed the older board arranging header and brief beside each other with history underneath. The final scoped layout implements Module 08's explicit notebook requirement while retaining those same panels, controls, colours and motion. Named project review replaces an internal project UUID in the new-request confirmation.

Final visual inspection also found a clipped date in the narrow founder quote panel. Its existing amount/revision fields now share two columns and the delivery date occupies a full row. Seven UI tests and the production build passed again, and the five expanded editable-form captures were repeated on that final build with zero overflow and a readable full date. Core lifecycle evidence precedes only this final field-layout adjustment; SQL and action behavior did not change.

## Exact owner-run SQL

1. Run all of [29-independent-design-requests.sql](../manual-sql/29-independent-design-requests.sql) **once**, including `begin;` and `commit;`. Expect **Success. No rows returned**.
2. After success, run [30-independent-design-validation.sql](../manual-sql/30-independent-design-validation.sql), which is read-only. Return `northfield_independent_design_check` JSON.

[Dependencies, every expected value, SQL Editor steps and forward-fix instructions](../manual-sql/INDEPENDENT-DESIGN-REQUESTS.md). Do not replay files 01–28 or the original design migration.

Canonical migration [20261216140000_independent_design_requests.sql](../frontend/supabase/migrations/20261216140000_independent_design_requests.sql) matches file 29. SHA-256 for both: `8256A7A96F2D41667123C502DE857B90A1665364AF66AEB4DCE65830FB7FF791`.

The additive transaction adds project kind, request mode, a larger brief constraint and a standalone-project unique index, then wraps the same design RPC signatures. Preserved implementations deny direct browser/service execution; public functions use qualified SQL/empty search paths with internal authorisation. Existing RLS, composite FK, file-history trigger, local adapter and design notification kinds remain. No record/history backfill, account grant, job, bucket, secret, merchant or price change is applied. SQL Editor application is distinct from migration-history registration. No destructive rollback is supplied; retain history and correct any mismatch forward.

File 30 expects two new columns, the 100,000-character brief check, unique standalone index, original composite FK, three RLS private tables, expected authenticated/anonymous grants, zero direct/private preserved execution, zero cross-org/invalid/orphan/brief integrity counts, enabled file-history trigger, two notification kinds, existing local adapter and two safe definer functions. Legacy request counts are informational; standalone count should initially be zero unless normal requests were submitted since application. The query selects no private brief, file path, feedback or bank/customer detail.

## Changed files

| Area | Active files |
| --- | --- |
| Typed paths, bounds and resolved context | `frontend/src/lib/design-contract.ts` |
| Existing authenticated API and byte limits | `frontend/src/lib/design.server.ts` |
| Request modes, review, recovery, retained file disclosure | `frontend/src/components/app/Design.tsx` |
| Design-only notebook option | `frontend/src/components/app/WorkspaceLayout.tsx` |
| SQL and owner validation | Canonical migration above; manual files 29/30 and `INDEPENDENT-DESIGN-REQUESTS.md` |
| New local evidence | `frontend/src/test/independent-design-migration.test.ts`, `independent-design-api.test.ts`, `independent-design-ui.test.tsx` |
| Updated original API test | `frontend/src/test/design-api.test.ts` now expects a server-resolved read without browser organisation |
| Feature/evidence/handoff | `frontend/DESIGN-WORKFLOW.md`, this report, development progress, next-account handoff, manual SQL status |

## Local verification and evidence

- `npm.cmd run test -- --maxWorkers=2`: **322 tests across 64 files passed**.
- Focused SQL/API/UI plus existing design API/UI: **19 tests across five files passed**. After the notebook-only change, the two relevant UI files passed **seven tests** again.
- `npm.cmd run typecheck`, `npm.cmd run lint` and `npm.cmd run build`: passed. Final lint/build also passed after the responsive notebook breakpoint adjustment. Logs: `frontend/.northfield/module-08-tests.log` and `module-08-build.log`.

The local SQL replay covers the relevant installed migration chain through Module 08 without applying hosted Cron. Both paths complete **both zero-price and paid** flows. Tests cover long Unicode/whitespace round trip, invalid/oversized input, atomic rollback with an injected insert failure, request-key conflict/dedup, no-prior-project request, founder MFA, member versus owner rules, wrong-organisation/private/managed project rejection, private/wrong-project draft files, unpaid start/delivery denial, duplicate verification, stale approval, included revision enforcement, protected file history, rate limiting without orphan projects, event/recipient deduplication, the guarded local adapter and owner validation metadata.

API/UI tests cover omitted client organisation, verified/founder/origin checks, actionable conflict/rate errors, max Unicode code points and byte rejection without RPC writes, exact raw-text preservation, no native truncation, mode/project/draft retention, named review, stable failed-save retry payloads, post-create reference recovery and selected-file retention during refresh. Existing financial, tenancy, notifications, library, care and file regressions passed in the full suite.

Built-browser checks used synthetic identities and in-memory PGlite/storage at loopback port 4190. External requests and background workers were disabled; `.env.local` was not loaded. No hosted record, real email, payment or cloud operation was created. Founder APIs for some draft/delivery/financial transitions operated only on this local database; buyer request, recovery/upload, quote review, acceptance, payment proof, revision and approval exercised the real built UI. Synthetic reconciliation is not evidence of actual bank settlement or provider acceptance.

The final notebook build repeated the core flow successfully:

- With no prior project and no client organisation selector, the client saved an independent brief longer than 10,000 characters. The server returned exactly the original whitespace/Unicode text and its committed project ID.
- A selected reference PNG survived Refresh requests, uploaded through the current file library and remained linked to the request. A founder issued a zero-price scope, the owner accepted, a shared draft went through revision and stale-version denial, and the current version was approved/delivered/closed.
- A new existing-project request accepted a paid scope and remained blocked before bank verification. UTR submission stayed pending; synthetic independent verification enabled start, draft/owner approval, final delivery and closure. Earlier design/file history remained.
- Another account received 403 for the first organisation's workspace and project files. The authorised buyer downloaded the shared design file with 200, 68 expected bytes and `private, no-store`. Guest design read returned 401.
- Unsaved objective text and the search filter survived Overview → Design requests via the workspace menu. Keyboard navigation in reduced-motion mode reached Skip to workspace content with a solid outline. Touch-emulated 390 px input/navigation and the long-brief view had zero overflow. No unhandled page errors were recorded.
- Six before captures (client/founder, 390/768/1440 px) returned 200 and zero overflow. Ten final client/founder measurements at **320/390/768/1024/1440 px** had zero overflow and asserted left/right notebook columns at 1024/1440 with stacking below. Five supplementary expanded founder quote-form measurements passed the same assertions with zero overflow: **15 updated measurements total**.

Evidence: [before client](../frontend/output/playwright/module-08/before-results.json), [before founder](../frontend/output/playwright/module-08/before-founder-results.json), [final core workflow/layout](../frontend/output/playwright/module-08/results.json), [expanded editable form layouts](../frontend/output/playwright/module-08/editable-layout-results.json).

Theme comparison: [before client phone](../frontend/output/playwright/module-08/before-design-390.png), [final client phone](../frontend/output/playwright/module-08/after-client-390.png), [client laptop](../frontend/output/playwright/module-08/after-client-1440.png); [before founder laptop](../frontend/output/playwright/module-08/before-founder-design-1440.png), [final founder laptop](../frontend/output/playwright/module-08/after-founder-1440.png), [expanded quote phone](../frontend/output/playwright/module-08/after-editable-390.png), [expanded quote laptop](../frontend/output/playwright/module-08/after-editable-1440.png), [long brief phone](../frontend/output/playwright/module-08/long-brief-390.png), [touch input](../frontend/output/playwright/module-08/touch-design-390.png).

Visual inspection confirmed the existing cream/lime/lavender workspace and stacked phone controls. Existing external artwork requests were blocked intentionally, so this run does not establish third-party artwork availability or real-device/provider behavior. Automated select-label and founder-client-selection setup were corrected during evidence preparation; completed runs passed. No production auth bypass was added.

The isolated browser contexts were closed and the port 4190 helper was stopped after verifying its process command line. No listener remained on that test port. The owner's port 4173 preview process was not started, stopped or used for tests. No hosted deployment or automatic database activation occurred. Final lint and whitespace checks passed; manual/canonical SQL hashes match.

## Acceptance and remaining gates

| Requirement | Outcome |
| --- | --- |
| Existing or independent request, including no prior project | Implemented; local SQL/API/UI/browser passed |
| Atomic request/container and repeat-safe retries | Local SQL rollback/dedup/rate tests passed |
| Long text, bounds, no truncation/overflow | SQL/API/UI and built-browser round trip passed |
| Organisation, private project/file and role protections | Local checks passed; original owner/founder rules retained |
| Both paths through scope, zero/paid work, reviews and delivery | Both branches tested for each path in SQL; built UI/API flows passed |
| Immutable history, stale versions and notifications | Original engine retained; local regression/dedup checks passed |
| Notebook, existing themes, drafts and files | Scoped layout and retention evidence passed |
| Hosted SQL application/metadata | Owner-reported file 30 passed; file 29 inferred applied from successful metadata |
| Hosted signed-in storage/payment/provider and real-device acceptance | Pending authorised ordinary application checks; metadata alone does not establish workflow acceptance |

No hosted success, deployment or launch-readiness claim is made. Module 09 has not begun.
