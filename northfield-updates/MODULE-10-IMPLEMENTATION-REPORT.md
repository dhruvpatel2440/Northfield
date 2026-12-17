# Module 10 — categorized in-app notifications

Prepared 17 December 2026. **Implementation and local acceptance are complete. Owner-reported SQL metadata has passed; deployed acceptance remains pending. Module 11 has not begun.**

## Owner SQL checkpoint

Owner returned successful **34-notification-inbox-validation.sql** metadata. File **33-notification-inbox.sql** is inferred applied, and the Module 10 SQL metadata checkpoint passed. All expected RLS, uniqueness, four indexes, seven triggers, table/sequence/helper denials, RPC grants, service-only mail boundary, local adapter and safe-function settings match. Duplicate recipients, invalid read times and orphan recipients are all zero. **Zero inbox rows is expected because historical events are not backfilled; 24 existing mail events are retained.** No repeat SQL, cleanup, seed or resend is needed. No agent-run hosted SQL occurred. Deployed signed-in/MFA/session workflows, independent database-session races and provider delivery remain separate and unverified. Module 11 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

## Baseline, scope and preservation

Read `AGENTS.md`, the latest handoff, development progress, manual SQL status, update master/shared contracts, `modules/10-notifications.md` and the active workspace, auth/MFA, notification/outbox, meeting, onboarding, scope, support, file, billing, subscription and design implementations/migrations/tests. The update Module 10 governs this work; the historical launch/QA prompt is a later release concern. Module 09 is owner approved with matching file 32 metadata; file 31 is inferred applied. Two legacy meetings remain, zero invitations was informational, and no earlier SQL needs replay or cleanup.

Branch: `codex/module-10-notifications`. HEAD: `9cfb03b919c0cf6839f865274c34d7152de5f06d`. All earlier module and owner service/artwork edits remain uncommitted and preserved. No reset, auto-commit, push, dependency installation, deployment, paid generation or delegation occurred.

The current React/TanStack/Vite/Node/Supabase architecture, public aesthetic, Client Space and Founder Console themes, global tokens/fonts, motion, navigation, existing forms, records and financial policies remain. New notification panels use `Panel`, `Status`, `WorkspaceBoard`, current buttons/fields, retained views and list preferences. Added scoped category colors/icons/text; no global stylesheet/theme change was needed.

## Implemented experience

Both section menus now include **Notifications**. A header bell opens that center and shows the real recipient-scoped unread count; unavailable count is distinct from zero. The existing founder Recent activity tool remains separate, and **Email management** retains its queue/delivery/retry behavior. Existing Communications/project updates remain available.

The center has category and read-state filters, literal title search, unread count, mark-one/read-all, refresh, previous/next server pages and matching loading/empty/error/retry states. Filters and unsubmitted search survive ordinary refresh/tab navigation. Default fetch is 20 items, API/RPC maximum is 50; the complete inbox can be traversed beyond 100 without fetching all rows into the browser. There is no automatic mail dispatch or new real-time subscription.

Read state is separate from email queued/accepted/delivered/failed state. Mark-one preserves its first read timestamp on repeat. Mark-all is scoped to the current recipient and workspace mode, across categories, through the current page's upper watermark; later arrivals remain unread. Its scope is explained before the action. Counts include only currently accessible records. Manual refresh restarts the pagination watermark without clearing filter drafts.

Opening an item resolves the authorised record server-side, marks that recipient's item read, then navigates within the existing workspace to a safe section and `notice=<inbox UUID>`. A **Notification record** panel resolves access again and shows that specific record's current title, status and ID above its existing tools. It is a current record context, not a copied historical body or private-detail export. Existing section filters remain intact. Deleted/unshared/revoked targets show an unavailable message. Route validation discards invalid notice IDs; client-supplied external URLs are never used.

Browser testing found that returning to a retained Meetings tab could leave an older list below the new record context. A scoped notification-open hook now refreshes retained meeting/design/billing/care/project/support/file data without remounting forms. A regression test proves the new meeting appears while an unsaved invitation remains. This also retains native file selections and the existing stale-revision guards.

## Event and recipient coverage

[Complete event/recipient matrix](../manual-sql/NOTIFICATION-INBOX.md#event-and-recipient-matrix).

| Domain | Capture and intended recipients |
|---|---|
| Onboarding | New verified client workspace mapping → current verified founders |
| Projects | Shared update → selected members; feedback/approval → selected founders |
| Files | Existing shared deliverable event; ready/shared studio asset → eligible members; client reference upload → founders; unpublished studio files produce no client item |
| Design | Existing canonical history/event/outbox for request, scope/quote, acceptance/payment updates, draft, revision, approval and delivery/closure; original studio/client direction and actor exclusion remain |
| Meetings | Existing booking/invitation/response/confirmation/change/reschedule/cancel/shared-summary recipients; UUID ownership for new meetings and verified-email linkage for legacy meetings |
| Billing | Existing invoice/payment approval/rejection → buyer or eligible organisation owners; submitted evidence → founders; new refund row → authorised invoice recipients |
| Templates | Existing canonical unlock event → buyer, with current invoice visibility |
| Care | Activation/renewal/cancellation history → current eligible owners; existing reminder/grace/expiry → original selected owners |
| Support | Opened request → founders; client reply → founders; studio reply → eligible members; actual status transition → relevant founders/members; actor excluded |

An INSERT hook on the existing email outbox reuses its canonical event/recipient decisions. The unique inbox key is event plus recipient, so another email template version or duplicate producer attempt cannot create another item for that event. Delivery/retry state changes do not recreate or erase it. Supplementary domain hooks fill onboarding, support, non-deliverable file sharing, refunds and activation/cancellation gaps **without creating new email**. All capture runs in the originating transaction, so rollback removes the item too.

Private notes, support/feedback bodies, agenda, design history/snapshot bodies, proof, bank references/reasons, signed links, file paths and raw provider payloads are excluded from inbox content. List titles describe event types; search covers those titles. The current authorised record's title is returned only by the target resolver. No notification is broadcast to unrelated clients.

## Database and API

Canonical migration: `frontend/supabase/migrations/20261217100000_notification_inbox.sql`. Owner copy: **33-notification-inbox.sql**. Read-only metadata/integrity check: **34-notification-inbox-validation.sql**.

One private RLS inbox table stores recipient UUID, unique source/recipient key, optional source-event FK, category/tone/static title, typed target UUID, workspace mode, ordered identity position, creation/read timestamps. Four query indexes support recipient pages, unread, category and source event. Seven capture triggers cover the mail bridge and supplementary domains. Target references are resolved against live domain tables; a deleted target cannot reveal content through an orphaned receipt.

Only authenticated callers can execute the narrow `public.notification_inbox(text,jsonb,boolean)` RPC. Private table/sequence/helpers are denied to anon/authenticated/service roles. The RPC independently requires a verified actor, current recipient and current target access; founder mode requires current founder role and production MFA. The existing guarded local-only founder adapter is explicitly extended; no new production bypass was introduced. Functions use empty search paths and qualified objects. The existing service-only mail worker boundary remains unchanged.

New `/api/inbox` leaves `/api/notifications` and its webhook untouched. It validates bounded query/body shapes, duplicate/unknown filters, UUID/decimal-string cursor inputs, page limits, same-origin JSON mutations and a 4,096-byte mutation body. Responses are private/no-store and parsed through explicit projection schemas. Clients cannot submit a recipient, run mail retry/process actions or access founder mode without MFA. Missing/unshared/other-recipient targets return the same unavailable response.

Pagination uses descending identity positions, a fixed upper watermark and keyset before-position, with access filtering before the limit. It handles normal concurrent newer arrivals without duplicate/offset drift. This is **not an exported MVCC snapshot across HTTP requests**: read-state/permission changes can change matching pages, and a transaction that reserved a sequence position before the watermark but commits later can subsequently become visible. These limits are documented; no hosted independent-session concurrency guarantee is claimed.

## History and compatibility

No historical backfill was authorised or performed. Old email events/outbox rows retain their original states and are not converted to unread inbox items or resent. Existing users receive new applicable events after activation; a new member/founder is not retroactively assigned someone else's items. Local replay explicitly verifies an existing delivered event stays outside the new inbox.

Read history remains private when access changes, while inaccessible items disappear from counts/lists and cached links resolve unavailable. Email eligibility, fairness, leased sending, retries, ambiguous-send reconciliation, provider reports and financial fulfillment remain unchanged. The email management labels were extended to display the existing design and Module 09 invitation/response kinds correctly.

No new bank/payment/plan policies, prices, buckets, provider settings, callbacks, cloud jobs, secrets or deployment were introduced. Metadata validation does not prove migration-history registration, provider delivery or deployed user sessions.

## Changed files

| Area | Files |
|---|---|
| Typed inbox contract / HTTP boundary | new `frontend/src/lib/inbox-contract.ts`, `inbox.server.ts`; route registration in `src/server.ts` |
| Center, header count and safe target context | new `src/components/app/NotificationCenter.tsx`; `src/routes/console.tsx`, `space.tsx`, `src/components/ui/corbel-sales-dashboard.tsx`, client wiring in `LiveClientSpace.tsx` |
| Retained target refresh | new `src/lib/use-notification-refresh.ts`; small hook integration in `Meetings.tsx`, `Design.tsx`, `Billing.tsx`, `Subscriptions.tsx`, `ProjectFiles.tsx`, `LiveFounder.tsx`, `LiveClientSpace.tsx` |
| Local-only adapter / existing mail labels | `src/lib/local-founder.server.ts`, `src/components/app/ProjectNotifications.tsx` |
| SQL | new canonical migration, `manual-sql/33-notification-inbox.sql`, `34-notification-inbox-validation.sql`, `NOTIFICATION-INBOX.md` |
| Tests | new `src/test/notification-inbox-migration.test.ts`, `notification-inbox-api.test.ts`, `notification-inbox-ui.test.tsx` |
| Documentation | `frontend/NOTIFICATIONS.md`, handoff, development progress, SQL status and this report |

Paths in the source rows above are relative to `frontend/`. Existing files also contain earlier uncommitted work; this module did not rewrite that history.

## Fresh local verification

| Check | Actual result |
|---|---|
| Initial focused inbox + existing email tests | 26 passed across five files |
| Expanded inbox database/metadata/adapter tests | 11 passed |
| Final target/draft UI checks | 5 passed |
| Full `npm.cmd run test -- --maxWorkers=2` after final runtime changes | **362 passed across 70 files** |
| `npm.cmd run typecheck` | Passed |
| `npm.cmd run lint` | Passed, including own local helper scripts |
| `npm.cmd run build` | Passed after final retained-refresh integration |
| Canonical / manual file 33 SHA-256 | Both `6DB213AF752470371D7D36FA802EBD733A84B10209EE11BD55CB2390D0B4A54D` |

Database tests replay the complete migration chain in PGlite, verify the owner metadata, and exercise recipient/role/MFA denial, no backfill, event keys, current record scope, rollback, repeated read timestamps, scoped repeat-safe mark-all, literal wildcard search, limits, paging over 121 events, new arrivals outside the watermark and current local adapter behavior. Actual domain triggers/actions are exercised for onboarding, projects, feedback/approval, support, files, design request, meeting invitation/cancellation and refunds. Synthetic canonical event/outbox producer fixtures cover each payment/template/care-stage and design-history mapping. These producer tests do not independently repeat real bank verification, every end-to-end design lifecycle or provider delivery; existing regression suites remain passing.

API tests verify private headers, filter/size/recipient/queue/origin tampering, founder MFA, unavailable targets, safe route projection, count-only and generic error responses. UI tests verify server pagination, retained filters, mark-one/all payloads, target opening, transient retry versus auth-denial clearing, unknown/count badge behavior, and refresh of a retained meeting without losing its draft. Existing email transport, retry, delivery/webhook and mail management tests pass.

Built Edge/Playwright tests use in-memory PGlite, synthetic Auth/profile/domain fixtures, blocked external traffic and disabled workers. The synthetic helper does not load `.env.local`; its backend uses `.invalid` fixtures. Local secret contents were not inspected, printed, copied or uploaded. A local pending invitation generates a founder inbox item, opens its safe target in the same document, marks it read, refreshes the retained meeting list and accepts through existing UI; the client sees its response item. Seven actual UI pages traverse **125 project notifications** with a fixed watermark and no duplicate later-page IDs. Mark-all clears the current recipient's count while another recipient stays unchanged; another account gets 410 for an item it does not own. Filters/search remain across Overview → Notifications, and a mocked revoked target shows unavailable. Existing Email management opens intact. Touch, keyboard focus order, reduced-motion and guest 401 checks pass.

Six baseline measurements and **12 updated measurements** have zero horizontal overflow: client/founder centers at 320/390/768/1024/1440 plus empty-state 390/1440. Mobile/laptop screenshots and dark-theme inspection preserve the existing visual identity. A simulated 503 keeps filter input, displays retry and recovers after the transport is restored. Only this error/withdrawal transport is mocked; the normal domain/inbox flows use the built app and local RPC/database.

Evidence under `frontend/output/playwright/module-10/`:

- [Baseline client results](../frontend/output/playwright/module-10/before-results.json), [baseline founder results](../frontend/output/playwright/module-10/before-founder-results.json).
- [Final workflows/device measurements](../frontend/output/playwright/module-10/after-results.json), [empty/error/recovery measurements](../frontend/output/playwright/module-10/state-results.json).
- [Before client communications](../frontend/output/playwright/module-10/before-client-390.png), [client notifications mobile](../frontend/output/playwright/module-10/after-client-390.png), [before founder email screen](../frontend/output/playwright/module-10/before-founder-1440.png), [founder notifications laptop](../frontend/output/playwright/module-10/after-founder-1440.png), [dark client center](../frontend/output/playwright/module-10/after-client-dark-1440.png), [empty state](../frontend/output/playwright/module-10/after-empty-390.png), [retry state](../frontend/output/playwright/module-10/after-error-390.png).

Baseline images show the existing adjacent Communications/Email management surfaces because the new in-app center did not exist; they are continuity references, not a claim that those surfaces were replaced. Own helpers/logs remain local under ignored `.northfield/`, with synthetic data only. Historical QA scripts were not executed. Browser contexts and the isolated 4192 helper were closed/stopped; in-memory fixtures disappear with that helper. The owner's port 4173 process was not operated on. No hosted cleanup is required.

## Owner checkpoint and remaining acceptance

Run **33-notification-inbox.sql** once in the existing Supabase SQL Editor; expect **Success. No rows returned.** Only then run read-only **34-notification-inbox-validation.sql** and return the complete JSON. [Exact dependencies, expected fields, matrix and recovery instructions](../manual-sql/NOTIFICATION-INBOX.md).

Expected: private inbox RLS/recipient uniqueness true, four named indexes, seven enabled capture triggers, zero table/sequence/private-helper access, anonymous/service direct inbox false, authenticated inbox true, mail worker service-only unchanged, local adapter true and zero duplicate/read-time/orphan-recipient violations. The RPC is SECURITY DEFINER with empty search path. Inbox row and existing mail event counts are informational; no seed or backfill is included.

Hosted application/metadata is pending until the owner's actual result. Deployed signed-in/MFA/session behavior, independent PostgreSQL-session races and real provider delivery remain separate acceptance gates. Real test email or hosted synthetic data needs explicit owner authorisation; none was used here. Forward fixes must preserve domain/inbox/read history and narrow grants. This is a Module 10 handoff, not a claim that all modules are finished or launch-ready. **Module 11 requires the owner's next instruction.**
