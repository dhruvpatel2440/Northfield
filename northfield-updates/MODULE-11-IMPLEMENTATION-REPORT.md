# Module 11 — founder centralized activity log

Prepared 17 December 2026. **Implementation and local acceptance are complete. Owner-reported SQL metadata has passed; deployed acceptance remains pending. Module 12 has not begun.**

## Owner SQL checkpoint

Owner returned successful **36-founder-activity-validation.sql** metadata. File **35-founder-activity.sql** is inferred applied, and the Module 11 SQL metadata checkpoint passed. All expected RLS, append-only guard, 13 indexes, 11 capture triggers, private table/view/helper denials, RPC/writer grants, local adapter and safe-function settings match. Duplicate events, duplicate gap keys and unsafe fields are zero. **Zero future-gap rows is expected immediately after installation. The 402 retained founder rows and 45 projected activity rows are informational:** the projection combines retained business histories while omitting documented echo/internal-read traces; it does not delete source rows or backfill history. No repeat SQL, cleanup, seed or resend is needed. No agent-run hosted SQL or live audit inspection occurred. Deployed founder/session/MFA workflows, actual auth-audit service/outage behavior, provider delivery and independent database-session races remain separately unverified. Module 12 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

## Scope, baseline and preservation

Read `AGENTS.md`, the latest handoff, progress/SQL status, update master/shared contracts, `modules/11-founder-activity-log.md`, the historical founder-console requirements, founder/studio feature notes, active Console/Corbel/retained views, auth/MFA, founder/space/billing/care/meeting/design/lead/product/file/notification histories and relevant tests/migrations. Module 10 is owner approved with matching file 34 metadata; file 33 is inferred applied. Zero inbox rows without backfill and 24 retained mail events require no replay, seed, resend or cleanup.

Branch: `codex/module-11-founder-activity-log`. HEAD: `9cfb03b919c0cf6839f865274c34d7152de5f06d`. Earlier module and owner service/artwork work remains uncommitted and preserved. No reset, auto-commit, push, dependency installation, deployment, paid generation or delegation occurred.

The current framework, backend architecture, public aesthetic, Client Space/Founder Console themes, global styles/fonts/motion, record state, financial rules and existing functionality remain. This updates the existing Activity log tab with the same Studio activity panel, record typography, buttons and statuses. It introduces no new visual system or charts. Existing founder_workspace/audit data and studio reporting remain unchanged.

## Central read model and coverage

The private `activity_feed` view projects authoritative retained histories rather than copying/replacing them. It includes founder audit, client space operations, billing events, meeting/design/subscription/lead/studio histories, product operations, plan catalogue operations, owner assignment audit and a supplementary future-gap table. Stable namespaced source IDs deduplicate events and avoid collisions across tables.

Historical original timestamps and actor IDs remain. The view excludes redundant design/lead/studio founder-audit echoes and internal local-MFA read traces; original source rows are retained. New membership facts suppress the equivalent add/remove-client echo when actor/workspace/transaction timestamp match. Distinct business facts from one request remain distinct—for example payment verification and care activation. This is a meaningful business/security history, not a record of every HTTP read.

The supplementary `activity_gaps` table captures only future facts missing from retained sources: Auth account registration/verification/email/profile changes, membership changes, primary workspace mappings, client file state/publication transitions and email transport state changes. Five gap triggers and six role-context triggers write transactionally. Role context stores only source identity and the actor role at write time for future billing/design/meeting/care/lead/studio rows; it is projected onto the source event and never displayed as a duplicate business event. Later role changes cannot rewrite it. Existing histories are not backfilled with inferred roles. Its UPDATE/DELETE rejection trigger and narrow grants prevent ordinary UI/API edits. Client file readiness retains its existing upload correlation key; missing actor/correlation metadata is not invented.

[Complete source/new-capture/historical-limit matrix](../manual-sql/FOUNDER-ACTIVITY.md#coverage-matrix).

| Domain | Coverage |
|---|---|
| Accounts/workspaces | Retained contact/org founder operations and owner assignment audit; future verified account, membership and primary mapping facts |
| Projects/websites/support | Existing founder operations; client feedback/approval/ticket/comment operations; milestone/update targets resolve safely |
| Billing/templates | Retained attempts, quote/invoice, verification/rejection/refund and legacy product events; current product operation history |
| Care | Retained offers, activation/renewal, grace/expiry/cancellation; plan catalogue operation history |
| Design/meetings/leads | Retained canonical lifecycle history, actor and current typed target; no body/private notes/agenda/details export |
| Files | Existing founder file audit; future client readiness/removal/publication-state facts with UUID/state flags |
| Settings/publication/analytics | Existing studio history; typed target and safe org ID only, excluding before/after payloads |
| Notifications | Existing founder retry audit; future actual transport state transitions with System actor; no read/delivery conflation |
| HTTP authentication | Future redacted endpoint outcomes through a narrow service-only writer; explicit best-effort limitation below |

## Authentication outcomes and transaction guarantees

Auth HTTP outcomes contain a fixed action, accepted/rejected/error outcome, random server correlation and a trusted successful actor UUID where handling retained it. Rejected/error attempts discard actor IDs both in the server and SQL. No email, IP, password, OTP, recovery link, cookie/token, MFA setup QR/secret, request/response body or provider error text is copied. Recovery/resend acceptance does not disclose account existence.

The existing server-only backend URL/key configuration calls `record_auth_activity`; no new secret or provider setting is required or uploaded. Reused identical correlations are repeat-safe; changed metadata with the same correlation conflicts. The browser cannot execute this writer or choose its metadata through the activity endpoint.

External authentication and its separate audit write cannot be one database transaction. Logging is bounded/best effort. If SQL/configuration/transport is unavailable, the original auth outcome/cookies remain authoritative and `X-Northfield-Activity: unavailable` provides operator-visible response metadata. A successful login is not falsely returned as failed. This is endpoint acceptance, not proof of registration existence, final verification or delivered email. Recovery/resend and otherwise unattributed outcomes remain explicitly unattributed. Outage events are not fabricated or replayed.

Database gap writes run in the domain transaction, including access changes; insertion failure rolls back that change. Original money/publication source histories retain their existing atomic writes. The activity projection itself is read-only and cannot modify financial/access state. Scheduled history actors remain System; historical actor roles/correlation are unknown/not retained when source evidence is missing. Database Auth triggers know the database/system actor when no end-user actor was retained; they do not guess that the target account was the initiator.

## UI, server filters and record navigation

`/console?tab=audit` now has safe metadata search, category, actor/client, organisation, result, IST date-range and target filters. Organisation selection is retained; a manual ID field and actor/client ID suggestions support records beyond the bounded 100-account/workspace option lists. Client matching uses current memberships plus actor/target UUID, not an invented historical membership roster. The result filter describes whether an operation committed or an endpoint accepted/rejected/failed; a **saved reject** business action does not mean a payment was verified.

Pagination is server-side, default 20/max 50, ordered by UTC timestamp and stable source ID, with upper and before cursors. Filters and authorization precede the page limit. More than 100 rows are reachable; the previous latest-100 client-paged boundary is removed from this tab. Refresh restarts the cursor while retaining draft/applied filters. Existing retained views and scroll behavior remain.

This is bounded keyset navigation, not an exported MVCC snapshot across requests. Normal newer arrivals stay outside the traversal; source/permission changes and late commits with earlier timestamps can change matches. Those limits and historical gaps are visible in the coverage disclosure.

Opening an activity rechecks founder/MFA, finds the immutable source key and resolves a typed current record. It navigates within the same document to a permitted Console section with `activity=<event key>`. An Activity record context shows the specific current record above existing tools, and uses Module 10's scoped refresh signal. Existing unrelated filters and drafts remain. Unknown/deleted targets show **Record unavailable** while the source event remains visible; missing source events return a uniform unavailable response.

The existing Recent activity drawer now reads six actual events from this same endpoint, replacing the prior demo-backed preview. It links to the existing complete Activity log tab. Module 10's real notification bell/count and founder Email management remain separate. Client screens gain no audit menu or data access.

## Security and changed implementation

Founder gate remains at Console route, server handler and RPC. The RPC checks a current verified actor, current founder assignment and existing production MFA helper. The guarded local-only adapter is explicitly extended, without a new production bypass. Private supplementary table, view and helpers have no anon/authenticated/service direct access. Only authenticated callers can execute the read RPC, which still applies the founder/MFA checks; only service role can execute the fixed auth writer. Functions use safe empty search paths and qualified source objects.

List response schemas explicitly allow only action/category/source, typed target, timestamps, actor/role, organisation, result, correlation and small safe state/role/publication flags. Source bodies/snapshots/financial reasons, full bank references, evidence, filenames/paths, private notes, URLs and credentials remain outside broad activity JSON. Current target titles are fetched only after authorization. There are no log edit/delete controls. An additional denial-race guard prevents delayed filter options from restoring protected metadata after a known auth denial.

| Area | Changed files |
|---|---|
| Canonical database | `frontend/supabase/migrations/20261217110000_founder_activity.sql` |
| Owner migration/validation/matrix | `manual-sql/35-founder-activity.sql`, `36-founder-activity-validation.sql`, `FOUNDER-ACTIVITY.md` |
| Typed projection/API | new `frontend/src/lib/activity-contract.ts`, `activity.server.ts`; routing in `src/server.ts` |
| Auth endpoint outcomes | new `src/lib/auth-activity.server.ts`; small trusted-actor/outcome integration in `src/lib/auth.server.ts` |
| Existing audit page and real preview | new `src/components/app/FounderActivity.tsx`; `src/routes/console.tsx`, `src/components/ui/corbel-sales-dashboard.tsx` |
| Existing local-only boundary | `src/lib/local-founder.server.ts` |
| Tests | new `src/test/founder-activity-migration.test.ts`, `founder-activity-api.test.ts`, `founder-activity-ui.test.tsx`; existing `src/test/auth.test.ts` adds transport isolation and redaction/failure checks |
| Handoff | `frontend/ACTIVITY-LOG.md`, progress, next-account handoff, manual SQL status and this report |

Source paths after the first rows are relative to `frontend/`. Existing files also contain earlier uncommitted changes; this module preserved them.

## Fresh verification and evidence

The initial focused run passed **43 tests across four files**, including activity database/API/UI and existing authentication. Final UI coverage includes five tests, including delayed-options denial and retry states. The full suite, typecheck, lint and production build were rerun after final runtime changes; their final results are recorded below. A final SQL-only role-context refinement passed the complete nine-test migration replay afterwards. No remote source records were queried.

| Check | Actual result |
|---|---|
| Full regression, `npm.cmd run test -- --maxWorkers=2` | **382 tests passed across 73 files** |
| Initial focused activity/auth suite | 43 passed across four files |
| Final UI/denial-race checks | 5 passed |
| Final migration/metadata/role-context replay | 9 passed after the SQL-only refinement |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run lint` | Passed |
| `npm.cmd run build` | Passed after final UI correction |
| Canonical / owner file 35 SHA-256 | Both `BF452724E519730D812CA391316F9411BB17A2F4EBB45F7DECC3CD1AFEFD094D` |

Local PGlite replay covers metadata/grants, original 2020 timestamp preservation, narrow view/writer permissions, normal founder create/exact retry, rollback, client support, transactional membership and file facts, design/meeting/care/billing/product/settings projections, private sentinel exclusion, service-only redacted auth dedupe/conflict, append-only rejection, current/missing targets, revoked founder/MFA denial, local adapter, literal wildcard search, date/actor/client/target filters, and timestamp/source-key paging through 125 equal-time events with normal new arrivals excluded.

Synthetic canonical histories and domain/producer fixtures test projection coverage without fabricating live payments or repeating every original financial/design lifecycle. Existing domain and email regression suites remain authoritative for those workflows. The new HTTP writer transport is mocked in tests; existing authentication behavior is checked unchanged, including a successful auth result during an audit outage.

Built Edge/Playwright uses a fresh, task-owned in-memory PGlite helper with synthetic identities and domain/history fixtures, blocked external traffic and disabled email/subscription workers. The helper does not load `.env.local`; no secret contents were inspected, printed, copied or uploaded. Historical QA scripts were read only as reference and were not executed.

Built-browser results cover seven UI pages/125 events without duplicates, an ordinary authorised project create and exact retry yielding one event with the correct actor/correlation, no private project scope in the feed, and same-document target navigation. Filters survive Overview → Activity log; actor/date controls work; empty/error/retry and unavailable-record states are explicit. Recent activity reads real server events, existing Studio reporting opens, and client/guest/non-MFA requests are denied. Touch, keyboard focus order and reduced-motion contexts pass.

Three baseline and **13 updated measurements** have zero horizontal overflow: Activity log at 320/390/768/1024/1440; current record context at 390/768/1440; dark theme at 1440; empty at 390/1440; error and Recent activity drawer at 390. Images retain the existing visual identity and record-list typography. Baseline depicts the previous audit tab, including its latest-100 boundary.

Evidence under `frontend/output/playwright/module-11/`:

- [Baseline measurements](../frontend/output/playwright/module-11/before-founder-results.json), [final workflow/device results](../frontend/output/playwright/module-11/after-results.json).
- [Before mobile](../frontend/output/playwright/module-11/before-founder-390.png), [updated mobile](../frontend/output/playwright/module-11/after-activity-390.png), [before laptop](../frontend/output/playwright/module-11/before-founder-1440.png), [updated laptop](../frontend/output/playwright/module-11/after-activity-1440.png).
- [Current record context](../frontend/output/playwright/module-11/after-record-768.png), [dark theme](../frontend/output/playwright/module-11/after-activity-dark-1440.png), [empty](../frontend/output/playwright/module-11/after-empty-390.png), [retry](../frontend/output/playwright/module-11/after-error-390.png), [real Recent activity](../frontend/output/playwright/module-11/after-recent-390.png).

Own ignored `.northfield/module-11-*` helpers/logs are local synthetic artifacts. Browsers and the isolated 4193 helper are stopped at handoff; in-memory fixtures disappear with it. The owner's port 4173 process was not operated on. No hosted cleanup is required.

## Owner SQL and remaining acceptance

Run **35-founder-activity.sql** once in the existing Supabase SQL Editor; expect **Success. No rows returned.** Then run read-only **36-founder-activity-validation.sql** and return complete JSON. [Exact dependencies, expected values, matrix and forward-fix instructions](../manual-sql/FOUNDER-ACTIVITY.md).

Expected: supplementary RLS true; zero direct table/view/private helper access; anonymous/service direct activity false and authenticated true with independent MFA gate; service-only auth writer; append-only trigger true; 11 capture triggers; 13 named indexes; local adapter true; zero duplicate event/gap keys and unsafe gap fields; both RPCs SECURITY DEFINER with empty search path. Historical/source/gap counts are informational. This reads retained histories, not a historical backfill or complete retrospective audit.

Hosted SQL application/metadata is pending until the owner's actual result. Deployed founder/session/MFA workflows, actual auth-audit service configuration/outage behavior, provider delivery and independent database-session concurrency remain separate acceptance gates. No live audit inspection, real email/account/payment fixture, cloud configuration, secret upload or deployment occurred. Existing source retention rules remain; this is not cryptographic tamper-proof storage or a claim of lossless external-auth logging. Forward fixes must preserve source/gap history and narrow grants. **Module 12 is not authorised or begun.**
