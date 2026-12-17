# Module 13 — Integrated verification, regression and release readiness

**Dependencies:** 00–12. Implement with master and shared contracts. No automatic deployment or hosted mutations.

## Scope
Confirm the notebook requirements, existing Northfield behavior, security and current UI survived all incremental updates. Review Git diff and actual module handoffs. Establish fresh evidence rather than relying on historical pass counts. Do not claim production readiness if hosted acceptance remains incomplete.

## Required test matrix
| Journey | Positive and negative cases |
|---|---|
| Identity | Required fields, OTP expiry/resend, recovery link, verified profile, duplicate onboarding, ambiguous membership, MFA and safe redirects |
| Public | Read-only browsing, signed-out POST denial, cart/form retention across sign-in/OTP, public catalog hidden items |
| Client scope | All 14 tabs no organization selector, own published projects/websites/files, profile, support, analytics; A/B direct API and RPC isolation |
| Founder | Existing 19 tabs preserved plus notification center, product CRUD, plan CRUD/custom offer, payment and quote tools, meetings, audit |
| Market | Publish -> browse -> cart -> invoice -> QR/evidence -> independent local synthetic verify -> entitlement -> library; duplicate/expired/rejected/refund/archived pack |
| Subscription | Public/self-service and founder offer, frozen plan version, verified activation, exact term boundaries, expiry locks, grace/renewal/cancel, historical access |
| Design | Existing shared project and standalone request, long brief, quotes/zero price, payment gate, draft/revision/approval/final delivery, private assets |
| Meetings | In-dashboard booking, invitation each direction, acceptance/decline/reschedule/overlap, private/shared notes and stable session |
| Notifications & audit | Recipient isolation, read counts, event dedupe, mail acceptance/delivery separation, actor/target accuracy, pagination, no sensitive logs |
| Documents | Correct invoice/verified receipts/term and purchase confirmations, authorization, immutable snapshots, PDF visual/text checks |

## Technical verification
- From `frontend/` run existing scripts after checking package.json: `npm run typecheck`, `npm run lint`, `npm run test -- --maxWorkers=2`, `npm run build` (Windows use `npm.cmd`). Run clean isolated install with committed lockfile if appropriate; never include `.env.local` in artifacts. Check CI actual latest run separately from local results.
- Replay migrations locally using existing PGlite/test harness and focused security tests. Check grants, RLS, private storage, RPC internal authorization, stale revisions, idempotency, request limits, transaction rollback, concurrency, payment credit uniqueness and scheduler expiry. No live fake bank credits.
- Inspect public client bundle and source for secret exposure without printing values. Check private responses no-store, same-origin mutation guards, safe download/redirect and route denial. Preserve existing health/robots/indexing/publishing behavior. Verify no unauthorized provider/hosting configuration changes.
- Compare screenshots to Module 00 baseline: 320, 390, 768, 1024, 1440 CSS px, landscape and portrait where useful, keyboard/focus, reduced motion, loading/empty/error states, touch, long forms, scroll, draft/filter retention and file uploads. Current aesthetic, fonts, colors, sidebar, layout and public 3D scenes must be unchanged except necessary feature UI. Check actual mobile devices when available; state if simulated only.

## Owner-run database gate
Collect only new unapplied canonical migrations and matching numbered `manual-sql/` scripts in dependency order. Each includes prerequisites, exact apply/validation steps, expected metadata/integrity values and safe forward-fix strategy. Owner runs SQL Editor scripts once; record actual output in status. Never remotely apply/rollback/seed/delete or replay historical SQL. Distinguish SQL Editor execution from migration ledger. If live validation needs real signed-in workflows or email, obtain separate owner authorization and use clearly labeled permitted fixtures, no fabricated financial settlement. Workers remain controlled; no unrestricted queue drain. No deployment or indexing without explicit permission.

## Final handoff
Create a requirement traceability table, changed files and migration list, exact test outcomes, screenshots, actual live acceptance status, residual risks/limitations, rollback/recovery plan, open owner decisions (plan matrix/grace, existing memberships, payment provider/merchant configuration, legal document identity) and release recommendation. Preserve all existing customer data and owner changes. Any blocking security, money or data issue prevents release. Report module status separately as code implemented, locally verified, owner SQL applied/validated, hosted verified and release approved.
