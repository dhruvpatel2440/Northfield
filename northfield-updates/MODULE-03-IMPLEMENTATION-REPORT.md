# Module 03 implementation report

## Outcome and scope

Module 03 is implemented locally on `codex/module-03-public-action-gates`, based on HEAD `9cfb03b919c0cf6839f865274c34d7152de5f06d`. The approved Module 00–02 work and the owner's existing service/media/component changes remain in the shared uncommitted working tree.

Public browsing and temporary template selection remain available. Project/booking submission and checkout require verified identity. Existing forms now continue inside Client Space with explicit confirmation. Intake ownership and checkout price review are enforced by new additive SQL. Files 19/20 are prepared for owner execution. Hosted application and authenticated hosted acceptance remain pending. Module 04 has not started.

Owner result received after implementation. File 19 is owner reported applied, inferred from the supplied successful post-migration metadata, and file 20 is owner reported metadata validation passed. Both inspected functions are SECURITY DEFINER with empty search paths. The reported RLS and execution/write grants match the expected boundary. Ownership rows are zero and three legacy requests remain unlinked, as expected before new verified submissions. This supersedes pending SQL application/metadata wording below. No repeat SQL or legacy-request remediation is required for this checkpoint. SQL Editor application remains distinct from migration-history registration. Hosted signed-in/provider workflow acceptance remains pending.

## Route and action matrix

| Entry | Guest | Verified account | Authoritative boundary |
| --- | --- | --- | --- |
| Published home, Work/cases, services, pricing, Market/product/collection | Browse current published content | Same browsing | Existing public SSR/catalogue publication controls |
| Add template to selection and `/cart` | Select/remove packs and review availability | Continue to Client Space Orders/cart | Existing browser selection plus current server catalogue |
| Checkout CTA | Login with allowlisted Orders/cart destination | Review current prices, explicitly confirm, create invoice and open Orders/checkout | Verified Billing API and SQL price-review wrapper |
| `/checkout`, `/checkout/reference`, `/checkout/status` | Existing checkout shell with auth handoff | Handoff to the corresponding protected Orders checkout stage | Same billing scope and buyer/owner checks |
| `/start?service=...&plan=...` | Existing RequestLayout with sign-in/register prompt | Continue to Projects/brief with validated service/plan context | Verified Intake API and service-only actor-bound SQL |
| `/book` | Existing RequestLayout with sign-in/register prompt | Continue to Meetings/booking | Same verified intake boundary, existing booking linkage |
| Protected action URL entered directly | Redirect to login with safe intended action | Open action inside existing Client Space shell | SSR guard, AuthGate, server allowlist and domain authorization |
| `POST /api/intake` | 401, no storage call | Validate session/account consistency, bind contact email and preserve explicit consent | New private intake ownership mapping and verified service RPC |
| Direct anonymous/authenticated intake RPC/table writes | Denied | Denied | Privileged transport is service-only with independent actor verification |
| Design and other existing workspace mutations | Existing verified login required | Existing scoped behavior | Existing domain APIs/RPCs and Module 02 scope guards |

Safe workspace action contexts are Projects/brief, Meetings/booking, Orders/cart and Orders/checkout with a valid invoice UUID and payment/reference/status stage. The allowlist rejects arbitrary routes, external URLs, duplicate parameters, fragments, mismatched action/tab combinations and unrelated/private parameters.

## Source changes

| Files under frontend/ | Implementation |
| --- | --- |
| `src/routes/start.tsx`, `book.tsx`, `components/site/PublicActionHandoff.tsx` | Preserve public page composition and use current login/register routes. Verified users enter the protected form. Handoff performs no submission |
| `src/components/site/IntakeForms.tsx` | Reuse the original brief and booking fields, validation, consent, pending/error/success feedback. Prefill verified profile. Email is read-only. Existing project views/meeting history remain alongside the form |
| `src/routes/space.tsx`, `components/app/LiveClientSpace.tsx` | Validate action context and render the reused forms/cart/checkout inside existing tabs and theme. Ordinary tab selection retains existing behavior |
| `src/lib/auth-destination.ts`, `src/server.ts`, `components/app/AuthGate.tsx` | Server-allowlisted action return through direct URL denial, login, signup/OTP and MFA. Existing founder/default access checks remain |
| `src/lib/action-drafts.ts`, `components/site/use-intake.ts`, `routes/login.tsx` | Private draft fields stay in session memory. Only safe form choices, scoped account marker, request key and payload digest use sessionStorage. Account change/sign-out clears action drafts and retry context. Retry keys survive refresh without storing raw contacts or free text |
| `src/lib/intake-api.server.ts`, `intake-contract.ts`, `intake-database.server.ts` | Require verified identity, compare the submitted account ID to that identity, override submitted email with verified email, and fingerprint the verified account for rate limiting. Use the new actor-bound service RPC. Remove the historical standalone local-database application fallback |
| `src/components/site/LiveCheckout.tsx`, `src/lib/use-catalog.ts` | Guest handoff and protected cart/checkout continuation. Recheck live availability and price before invoice creation. Changed price or availability refreshes the review and requires another explicit click. Existing invoice instructions, evidence and status UI are reused |
| `src/lib/billing-contract.ts`, `billing.server.ts` | Checkout requires reviewed per-slug integer-paise prices. SQL remains authoritative. price_changed maps to 409 with review instructions. Other financial actions retain their existing contracts |
| `src/test/public-actions-migration.test.ts`, `intake-api.test.ts`, `public-action-ui.test.tsx`, existing Auth/Billing tests | Add ownership, guest denial, handoff, profile prefill, consent, draft privacy, price review and retry regressions |

The public aesthetic, styles, fonts, animations, navigation, pricing cards and product cards retain their existing source. RequestLayout, Field/InputField, IntakeConsent, action buttons, Panel, RetainedViews, the existing workspace shell and checkout components are reused.

## Identity, draft and retry behavior

The application gets verified identity from Supabase Auth before storing intake. A submitted account ID acts as a stale-form guard and must match that identity. It grants no authority. SQL checks the stored confirmed email for the actor, and the request payload email must match it. Display name, business and optional contact phone remain editable contact details and confer no tenant permissions.

No invoice or intake request is created by login, signup, OTP completion, page load or automatic handoff. Submission still requires form validation, consent and an explicit button action. Request-key ownership prevents another verified account from replaying or claiming a request.

Service, budget and target-date choices, and booking date/time choices, can survive refresh within the browser tab. Name, email, phone, business and private brief text are held in memory for ordinary SPA navigation and browser back. Private fields reset to verified-profile defaults after full document reload. Consent is requested again. These compatibility choices provide refresh retention for non-sensitive selections while following the owner's private-draft storage rule.

Intake retries store only an account-scoped key and digest. The original database request-key lock, rate limiting, conflict detection and outbox remain. Booking-to-meeting and brief-to-lead triggers are reused. Confirmed retries still work when new briefs are paused. A different actor or an unlinked legacy key is denied.

## SQL and owner-run sequence

Canonical migration is `frontend/supabase/migrations/20261216090000_authenticated_public_actions.sql`. It matches [19-authenticated-public-actions.sql](../manual-sql/19-authenticated-public-actions.sql).

The transaction adds private RLS-protected `intake_actors` and the service-only `northfield_submit_verified_intake`. Browser and direct table execution paths stay denied. Service execution of the legacy intake function is revoked. The new function delegates to the installed pause/intake implementation after checking verified actor/email and request-key ownership.

The installed public billing mutation moves into the private schema with direct execution revoked. The new public wrapper preserves its signature. New checkouts lock current product rows and compare reviewed prices before calling the existing atomic financial implementation. The wrapper strips review metadata before the existing canonical retry comparison. Confirmed retries continue to return their original invoice after a later price change. Non-checkout actions pass through to the installed implementation, preserving Module 02 scope, quote, owner/MFA, reconciliation, refund, paid-term and fulfillment rules.

No historical rows are backfilled, removed, repriced or reassigned by file 19. It changes no merchant setting, sale flag, provider setting, queue job or mail-dispatch configuration.

Run only these new files:

1. Run the complete **file 19** once. Expect a successful transaction.
2. After success, run [20-public-action-validation.sql](../manual-sql/20-public-action-validation.sql).
3. Return `northfield_public_action_check` or the exact error.

Expected true fields are ownership_rls, service_verified_intake and authenticated_checkout. All reported anonymous/direct-write/legacy-service/preserved-execution fields should be false. Both functions should be SECURITY DEFINER with empty search paths. ownership_rows starts at zero until new ordinary verified submissions. unlinked_legacy_requests is an informational historical count and can exceed zero. [Exact SQL Editor instructions and forward-fix notes](../manual-sql/PUBLIC-ACTION-GATES.md)

Files 13–18 retain their owner-reported completed checkpoints. SQL Editor application and migration-history registration remain distinct. No hosted SQL was executed by the agent.

## Verification

Fresh commands ran in `frontend/` with the existing dependencies and two test workers.

- Initial Auth/Billing/routing/rules/file checks passed **42 tests across 5 files**.
- New API/UI/SQL checks passed **11 tests across 3 files**.
- Full `npm.cmd run test -- --maxWorkers=2` passed **236 tests across 48 files**.
- Subsequent expanded Auth/Billing/intake/UI/SQL/file checks passed **47 tests across 6 files**, including validated workspace action return after OTP and owner validation SQL replay.
- The final API/UI/Auth/Billing/SQL run passed **43 tests across 5 files**, including explicit profile-load retry and lead deduplication. SQL locks the verified Auth row during intake to hold the checked identity through submission.
- Typecheck, lint and production build passed. Final post-server-handoff build is recorded with the final smoke checks below.

The final post-handoff typecheck, lint and production build passed. Loopback runtime smoke checks returned 200 for home, Work, both service pages, pricing, Market, the synthetic published product, booking, project brief, cart and legacy checkout. Guest Intake/Billing POSTs and Design reads returned 401. A direct protected brief URL returned 303 with its validated service/plan action preserved in the login destination. [Final smoke results](../frontend/output/playwright/module-03/smoke-results.json)

Local PGlite replay tests exercise the installed migration chain through Module 03. They verify denied browser intake execution, revoked legacy service entry, verified email binding, account ownership, duplicate retry deduplication, request-key theft denial, changed-body conflict, pause/retry behavior, meeting creation linkage, reviewed-price enforcement and confirmed checkout retry after repricing. Existing financial, scope, founder/MFA and delivery suites also passed.

The isolated Node/Edge preview used synthetic accounts, catalogue and API/provider responses with external requests blocked. Workers were disabled. No real email, hosted fixture or payment was created.

The isolated browser and preview were stopped after verification.

## Browser evidence

Guest project/booking/checkout/cart views and protected brief/booking/cart views were captured at **320, 390, 768, 1024 and 1440 CSS px**. All **35** combinations returned 200 with zero document-level horizontal overflow and no uncaught page errors. Protected form captures had no visible alerts. Guest POST intake returned 401.

A private brief survived actual menu navigation followed by browser back. The browser tab's stored draft data excluded the private brief and contact email. After refresh, the service choice remained while private text was cleared.

A separate synthetic price-change check retained the guest's selected pack through the login handoff. The price change produced **zero** invoice POSTs before renewed confirmation and **one** after the next explicit click. The submitted reviewed price was the new 34,900 paise. Navigation continued to Orders/checkout.

The guest screenshot set was refreshed after the existing heading animations settled. All 20 refreshed measurements still showed zero overflow. Keyboard focus was visible on Skip to content with reduced-motion emulation. At a touch-emulated 390 px viewport, tapping the booking sign-in action preserved the Meetings/booking destination. [Settled screenshots, keyboard and touch checks](../frontend/output/playwright/module-03/final-results.json)

- [Responsive measurements and draft checks](../frontend/output/playwright/module-03/results.json)
- [Guest selection and renewed price confirmation](../frontend/output/playwright/module-03/price-results.json)
- [Protected brief phone](../frontend/output/playwright/module-03/client-brief-390.png), [tablet](../frontend/output/playwright/module-03/client-brief-768.png), [laptop](../frontend/output/playwright/module-03/client-brief-1440.png)
- [Protected booking phone](../frontend/output/playwright/module-03/client-booking-390.png), [tablet](../frontend/output/playwright/module-03/client-booking-768.png), [laptop](../frontend/output/playwright/module-03/client-booking-1440.png)
- [Guest project handoff](../frontend/output/playwright/module-03/guest-start-1440.png), [guest selected cart](../frontend/output/playwright/module-03/guest-selection-390.png), [changed-price review](../frontend/output/playwright/module-03/price-review-390.png)

## Remaining gates

Hosted application and metadata validation depend on the owner's file 19/20 results. Authorized signed-in hosted form submission, actual OTP/provider delivery, real-device navigation and end-to-end operational acceptance remain pending.

The current cart/checkout components are reused inside Client Space as the authorized handoff. Full in-dashboard marketplace/cart extensions belong to Module 07. The original booking form is reused inside Meetings for this module; bilateral invitations and further embedded scheduling belong to Module 09.

Private free-text drafts use session memory. Refresh retention intentionally covers only non-sensitive choices and retry metadata. Existing guest product slugs continue through the current browser selection model. No plan, price, merchant, membership or organisation policy was inferred or changed.
