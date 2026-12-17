# Module 09 implementation report

Prepared 17 December 2026. **Module 09 implementation and local acceptance are complete. Owner-reported SQL metadata has passed; deployed/provider acceptance remains pending. Module 10 has not begun.**

## Owner SQL checkpoint

Owner returned successful **32-meeting-invitations-validation.sql** metadata. File **31-meeting-invitations.sql** is inferred applied, and the Module 09 SQL metadata checkpoint passed. All expected column counts, constraints, RLS/grant/private denials, trigger, schedule lock, notification kinds, adapter and safe-function settings match. All integrity violation counts are zero. **Two legacy meetings are retained; zero new invitations is expected.** No repeat SQL, cleanup, seed or historical backfill is needed. No agent-run hosted SQL occurred. Deployed signed-in workflows, production sessions/MFA and provider delivery remain separate and unverified. Module 10 has not begun. This supersedes earlier pending-SQL/metadata wording in this document.

## Scope and preserved baseline

Read the repository instructions, next-account handoff, progress/SQL status, update master/shared contracts, `modules/09-meetings-notes.md`, the historical communications/meetings prompt, feature notes and the active meeting/intake/auth/scope/notification implementation, migrations and tests. The owner's successful Module 08 file 30 metadata is recorded; file 29 is inferred applied. Two legacy design requests are retained. No earlier SQL needs replaying or cleanup.

Branch: `codex/module-09-meetings-invitations`. HEAD: `9cfb03b919c0cf6839f865274c34d7152de5f06d`. Earlier modules and owner service/artwork changes remain uncommitted in the shared tree. No reset, automatic commit, push, dependency installation, deployment, paid generation or delegation occurred.

Extended the current React/TanStack/Vite/Node/Supabase application. Public aesthetic, themes, tokens, fonts, animation primitives, route shells, workspace navigation and existing panel/editor patterns remain. No database record was removed or historically reassigned. Existing financial, fulfillment, subscription, file and organisation boundaries remain authoritative.

## Booking symptom and fix

Before the change, the client **Book a call** was a link to `/book`, leaving Client Space. Local built-browser reproduction confirmed that navigation and the public header's **Log in** link. Auth session reads before and after both returned 200 with the same identity. Thus the reproduced defect was leaving the authenticated workspace and presenting a public header; actual hosted session loss was not reproduced or established as the root cause.

Book a call is now a button opening the embedded invitation panel in Meetings and Notes. Closing returns focus to the button. Reopening and ordinary refresh preserve an unsaved invitation. There is no main-frame navigation or auth mutation. Final local browser checks recorded identical signed-in identity and 200 session status before/after, zero main-frame navigations and retained draft. The existing authenticated public booking handoff opens this same form. Guest private API reads remain 401.

## Invitation and meeting behaviour

- Clients initiate using verified profile identity, server-resolved workspace, trusted studio participant, topic, IST date/time, duration, agenda and optional authorised project. No arbitrary email or client organisation picker is accepted. A personal client may request a call without an organisation or project.
- Founders use **Invite client**, selecting a trusted workspace and verified eligible primary/sole-workspace client. Existing organisation/client selection elsewhere remains unchanged.
- Creation atomically writes one canonical meeting and its linked existing intake/actor, history, idempotent operation and outbox event. A scoped transaction setting suppresses only the duplicate legacy booking capture/receipt for this new path. Normal legacy capture remains intact.
- The required recipient can accept/decline; either actual participant can propose another time. Another founder can moderate but cannot impersonate the required respondent. Acceptance leaves the meeting requested. A founder separately confirms the exact accepted interval with a valid manually created Google Meet link. No calendar or Meet provisioning is claimed.
- A proposed reschedule leaves the current confirmed interval in place. The recipient must accept before the founder separately reschedules. Declining an initial invitation closes it; declining a proposed reschedule restores the current confirmed window. Either participant can cancel with a reason; founder MFA-protected moderation remains available. Cancellation removes client join access. Completion retains the original after-start rule.
- Existing founder management, private/shared notes, legacy request-change path and historical verified-email linkage remain. New meetings use authoritative participant UUIDs, so changing email does not transfer ownership to a new account with the old email. New client request-change actions follow proposal/acceptance rules.

New proposals require future whole-minute instants, UTC storage/IST display, 15–120 minute durations, title 3–160, agenda up to 4,000 and reason 3–1,000 characters. Form duration options are 15/30/45/60/90/120. Input JSON remains bounded at 24,000 bytes. Five new invitations per actor per minute are allowed. Drafts/review are retained on error; submitted composition resets after success. Dirty response/editor revisions cannot silently rebase onto newer state; explicit discard reloads the latest version. Reviewed response time is frozen and shown in human-readable IST.

## Security, concurrency and notifications

New fields live on the existing private meeting table; no separate booking store was introduced. RLS and direct-access denials remain on meetings/history/operations. SECURITY DEFINER functions retain empty search paths, qualified objects and explicit actor/verified-email/role checks. Production founder MFA and the guarded local adapter remain. Preserved private wrappers and helper execution are denied to anon/authenticated/service roles.

Participant/project checks use trusted Auth/workspace records and composite project/organisation linkage. Client projection excludes private notes and unpublished shared notes; Meet links appear only for authorised confirmed meetings. Other users, including another member of the same organisation, do not inherit new meeting ownership. Confirmed auth/scope denial clears protected rows/form metadata.

The studio-wide schedule lock remains. A GiST interval exclusion constraint adds database enforcement for confirmed overlaps, including paths bypassing the application check. Adjacent intervals are allowed. Request-key and actor locks plus canonical payload comparison preserve exact retries; optimistic revisions reject stale changes. Writes/history/events/operations roll back together on errors. Existing conflicting confirmed history would make migration installation roll back rather than deleting it.

Four invitation/response kinds reuse the existing transactional leased outbox, current environment links, provider idempotency and retry handling. Client messages link to Space, studio messages to Console. Events omit agenda/reasons/private notes/Meet URL. Current verified recipient, participant UUID, invitation version and schedule version are rechecked before delivery, suppressing stale proposals/cancelled work. Private-only note edits do not create mail; publishing changed shared content sends a generic authenticated-workspace update. Real provider delivery is separate from queue creation.

Historical communications requirements for real SMTP/Auth invite/reset/provider callbacks, production domain settings and delivery across all earlier modules were not established by this update. Existing implementation was retained; no hosted sender/domain, secrets, jobs, hooks or policies were configured. These remain environment/provider acceptance gates, not claimed completed by local meeting tests.

## Changed implementation

| Area | Files |
|---|---|
| Embedded booking and retained meeting/editor UI | `frontend/src/components/app/Meetings.tsx`, new `MeetingInvitations.tsx`, booking branch in `LiveClientSpace.tsx` |
| Typed actions, safe projections, HTTP/MFA/errors | `frontend/src/lib/meetings-contract.ts`, `meetings.server.ts` |
| Existing email renderer extension | `frontend/src/lib/notification-email.ts` |
| Additive canonical SQL | `frontend/supabase/migrations/20261216150000_meeting_invitations.sql` |
| Owner migration/validation/instructions | `manual-sql/31-meeting-invitations.sql`, `32-meeting-invitations-validation.sql`, `MEETING-INVITATIONS.md` |
| New database/API/UI tests | `frontend/src/test/meeting-invitations-migration.test.ts`, `meeting-invitations-api.test.ts`, `meeting-invitations-ui.test.tsx` |
| Existing renderer regression expectations | `frontend/src/test/notifications.test.ts` (new founder message destinations) |
| Status/feature documentation | `DEVELOPMENT-PROGRESS.md`, `NEXT-ACCOUNT-HANDOFF.md`, `manual-sql/STATUS.md`, `frontend/MEETINGS.md`, this report |

## Fresh verification

| Check | Result |
|---|---|
| Focused meeting invitation and existing meeting checks | 26 tests passed across five files |
| Full suite, `npm.cmd run test -- --maxWorkers=2` | **342 tests passed across 67 files** |
| Typecheck and lint | Passed |
| Production build | Passed |
| Canonical migration / owner file 31 SHA-256 | Identical: `6D0D59E1B03CD3FA2115522F74ADB974D25B6D768650F7F51BCEB8D2E5258B69` |
| Focused diff whitespace check | Passed; normal Git LF/CRLF notices only |

The initial full run found one older renderer test expecting client destinations for new founder mail types. Its destination expectations were extended; the subsequent full run passed. No runtime change was needed for that failure.

PGlite replays the complete migration chain and exercises metadata, atomicity, exact retry, stale/version conflicts, wrong recipient/member/other-founder/AAL1 denial, UUID/email changes, private/unpublished/published notes, propose/accept/decline, exact accepted confirmation, cancellation, legacy capture/request-change, malformed/past/duration/precision input, per-actor limits, current outbox eligibility, completion and revoked-role retry denial. Competing confirmation promises return one overlap, and direct conflicting SQL is refused by the exclusion constraint; adjacent intervals succeed. This is local constraint/transaction testing, not independent hosted PostgreSQL-session concurrency testing.

Built Edge/Playwright used isolated in-memory PGlite and synthetic Auth/profile records. External traffic was blocked, workers disabled and no `.env.local` loaded. Fourteen successful ordinary UI/API transitions covered client initiation → founder acceptance → separate confirmation/join → proposal → acceptance → reschedule → private notes → explicit shared publication; founder initiation → client acceptance → separate confirmation; initial decline; and client cancellation. Pending confirmation is visibly disabled. Wrong-account reads returned no meetings; guest reads returned 401; client JSON excluded private/unpublished notes. A further pending invitation supplied responsive response/editor evidence. No real emails, test accounts, financial records or calendar events were created.

Six baseline and **15 updated responsive measurements** show zero horizontal overflow: client/founder forms and records at 320/390/768/1024/1440, plus expanded pending response/founder scheduling editor at all five widths. Existing themes and responsive stacking remain visually continuous. Keyboard Enter opens the form from returned focus, topic receives focus, touch open/close retains a draft, reduced-motion contexts work, and authenticated booking handoff opens the embedded form. Unit UI checks additionally verify retained filters/drafts across workspace tab navigation, retry payload identity, explicit stale-draft discard and auth-denial clearing.

Local evidence under `frontend/output/playwright/module-09/`:

- [Original navigation/session evidence](../frontend/output/playwright/module-09/bug-reproduction.json), [baseline client measurements](../frontend/output/playwright/module-09/before-results.json), [baseline founder measurements](../frontend/output/playwright/module-09/before-founder-results.json).
- [Final workflow and device results](../frontend/output/playwright/module-09/after-results.json), [pending editor/keyboard/touch/handoff results](../frontend/output/playwright/module-09/interaction-results.json).
- [Before client mobile](../frontend/output/playwright/module-09/before-meetings-390.png), [after client mobile](../frontend/output/playwright/module-09/after-client-390.png), [before founder laptop](../frontend/output/playwright/module-09/before-founder-meetings-1440.png), [after founder laptop](../frontend/output/playwright/module-09/after-founder-1440.png), [expanded pending editor tablet/laptop](../frontend/output/playwright/module-09/after-pending-founder-1024.png).

Own task helpers/logs remain local under ignored `.northfield/`; they contain only synthetic fixtures and are not deployment artifacts. Historical QA helpers were not run. Browser contexts were closed. The isolated port 4191 server was stopped; the owner's port 4173 process was left alone. In-memory fixtures disappear with that helper process; no hosted cleanup is required.

## Owner SQL and remaining acceptance

Run **31-meeting-invitations.sql** once in the existing Supabase SQL Editor. Expected: **Success. No rows returned.** Then run **32-meeting-invitations-validation.sql**, which is read-only, and return its complete JSON. [Exact dependencies, expected values, error handling and forward-fix guidance](../manual-sql/MEETING-INVITATIONS.md).

Expected key counts: 10 invitation columns, three private RLS tables, four notification kinds; zero direct/private execution and all integrity violations; anonymous action/workspace false, authenticated true; enabled booking trigger; overlap/party/project constraints, schedule lock and local adapter present; both public functions SECURITY DEFINER with empty search path. Legacy meeting and invitation counts are informational. File 31 inserts no meetings or fixtures. Existing overlapping confirmed records would require owner review, not automatic deletion.

Await the actual owner result before claiming hosted installation or dependent hosted workflows. Deployed production sessions/MFA, signed-in real participant flows, provider acceptance/delivery and independent database-session races remain separately unverified. Any real test email or hosted synthetic data needs explicit owner authorisation first. Module 09 is ready for that manual checkpoint; this report is not a claim of launch readiness or completion of all modules. Module 10 requires the owner's next instruction.
