# Module 06 implementation report

Prepared 16 December 2026. Module 06 implementation, local acceptance and owner-reported SQL metadata checkpoint are complete. Hosted workflow acceptance remains pending. Module 07 has not begun.

Owner result received: file 25 is inferred applied from the supplied successful file 26 metadata. All expected values match: policy `care-access-v1` approved with no feature grace; two private tables; nine plan and six subscription columns; expected grants/private denials; billing lock; seven definer functions with empty search paths; zero publication/version/overlap integrity errors. All three existing plan prices, enabled flags and `care-v1` versions are preserved. `legacy_scope_snapshots=1` is expected retained history; no backfill, cleanup or repeat files 25/26 are needed. This result supersedes pending-SQL wording in the original rollout steps below. No agent-run hosted SQL occurred.

## Scope, approvals and preservation

Read the project instructions, handoff/development evidence, update master/shared contracts, Module 06, subscription feature notes and the relevant existing subscription, billing, scope, notification, pricing and workspace source/tests. Extended the existing implementation without changing frameworks or rebuilding the website.

Branch: `codex/module-06-plans-subscriptions`. HEAD: `9cfb03b919c0cf6839f865274c34d7152de5f06d`. Earlier approved modules and owner service/artwork changes remain uncommitted in the shared tree and were preserved. No blanket reset, automatic commit, push, deployment, paid generation, delegation or new dependency installation occurred. Global themes, fonts, animation primitives, responsive shells, pricing-card classes and current workspace panels/forms remain.

The owner explicitly approved both requested policies in this conversation:

- Preserve current rates, descriptions and allowances; enable new care-update requests on all plans and priority care requests on Premium. New paid capabilities close at paid-through; existing seven-day grace is for payment recovery. Accounts, existing workspace tools, independently purchased packs, historical invoices and delivered files remain accessible.
- Calendar months/years only; one open care plan per organisation; no overlapping purchases, automatic upgrades/downgrades or prorating. A different agreement requires closing the previous one and fresh acceptance. Existing accepted prices and terms remain frozen.

The approved feature matrix, exact SQL steps and operational limits are recorded in [PLANS-SUBSCRIPTIONS.md](../manual-sql/PLANS-SUBSCRIPTIONS.md). File 25 records policy `care-access-v1`, approved date 2026-12-16, with `feature_grace=false`. No unsupported exact-day duration, new rate, tax/address rule, debit policy or different grace period was inferred.

Module 05's owner result confirms its SQL metadata checkpoint, including two intentionally retained legacy invoices without historical billing-contact snapshots. No repeat files 23/24 or cleanup/backfill is needed. Hosted workflow/upload acceptance remains separate.

## Founder plans and private offers

The existing Plans and renewals view retains Offer a care plan, paid records, invoices, history, scheduler status and Run renewal check. A catalog disclosure adds draft creation, editing, explicit publication/unpublication, archive and safe draft deletion using the existing Panel, BillingForm, RecordPages, review/confirm and list-preference patterns.

Plans retain their existing stable text IDs. New metadata includes description, indicative setup presentation, monthly/annual prices, approved calendar intervals, included features, capability flags, policy version/terms, revisions and archive state. New plans start unpublished. Dirty editors survive refresh, filters, pages and workspace menu navigation. Concurrent updates retain the draft, report a stale revision and require explicit discard/review. Server catalog management is searched/paged at 12 records, capped at 40 per RPC; existing display-page preferences apply within each returned batch.

Private RLS-protected plan versions record snapshots and actors. Accepted subscriptions keep their own amount, terms, features and version. Archive removes new public purchase/offer availability without changing existing contracts or renewals. Hard deletion is restricted to a never-published, unreferenced draft; its audit versions remain and its stable ID cannot be reused. Published/referenced plans must be archived.

Offer a care plan now selects the organisation, a verified eligible owner, plan/version, calendar period and an explicit expiry in IST. Optional customization sets a private name, exact term price, features/capabilities and versioned terms. The review identifies the client and intended owner by name, formats the term price and shows expiry. Offer creation does not invoice or activate care. The selected current owner can accept or reject; founder/MFA users can withdraw an unaccepted offer. Expired offers cannot be accepted. Rejection/withdrawal preserves history and closes the unaccepted agreement without money movement.

Pending private offers are recipient-bound. Other organisations cannot see or accept them; other owners do not see a recipient's pending offer. Once accepted, organisation financial records retain their existing authorised-owner visibility. The legacy founder `create` API remains compatible, with current feature snapshots on newly created offers; historical offer deadlines/recipients are not fabricated.

## Client purchase and authoritative pricing

Public Pricing retains its existing heading motion, billing toggle, plan-card grid, typography, feature list and buttons. The live published catalog supplies names, rates, setup presentation, allowed intervals and features. New plan IDs work without source entries. Configured database failures propagate; hidden fixture plans cannot reappear. An empty catalog has an explicit empty state.

Choose plan links carry the validated plan and monthly/yearly choice into authenticated Client Space. The Subscription view shows published plans, eligible owner's private offers, accepted details/features, amount, invoices and status. Billing contact fields prefill from the existing profile. The server resolves the primary organisation, verifies current owner/email, checks the reviewed catalog revision/interval and calculates the amount from authoritative records. Browser amount, recipient or custom-scope injection cannot determine a self-service charge.

Purchase creates the accepted pending subscription, frozen version/features and Module 05 invoice atomically. It grants no paid capability before bank verification. Stable request keys, revisions, the shared lock and the existing one-open-plan index prevent duplicate/overlapping purchases. A changed/unavailable billing period requires a new explicit choice rather than silently changing monthly consent to an annual invoice.

The prepared invoice opens through Module 05's same-origin temporary checkout link with `noopener noreferrer` and an explicit same-tab fallback. The browser confirmed `window.opener === null`. Exact QR amount, private UTR/screenshot handling, expiry, independent bank review and status remain on the common payment engine. Closing an unaccepted offer or submitting proof does not activate a term.

## Paid terms, capability enforcement and billing

The existing fulfillment trigger remains the only activation path after verified bank credit. First activation starts at approval. Early renewal extends the accepted end; payment within grace preserves continuity; later payment starts on approval. Calendar anchors/month ends/leap years, invoice reissue/supersession, refunds and cancellation semantics remain. Catalog edits cannot change an issued invoice or accepted renewal rate. No automatic plan-version substitution, upgrade, downgrade or proration was added.

`paid_care_capability` checks accepted capability snapshots and an actually fulfilled term with start ≤ server time < end. Its private time parameter supports controlled boundary tests; browser roles cannot execute it directly or supply a fake authorisation time. The public helper additionally checks verified identity, primary workspace and current owner role. `requireCareCapability` enforces the rule at the HTTP mutation, and the SQL `care_request` boundary checks it again under the existing scope/owner controls.

New care requests use existing support tickets, tagged as Care update or Priority care in both workspaces. A generic support request cannot acquire the authoritative paid-priority marker by adding browser fields. Ordinary support is unchanged. Requests are not completed minor updates; the existing 1/3/5 minor-update allowances and custom scope remain founder-reviewed, not an invented request-count quota.

Request-time checks and the server-aligned UI clock close paid capabilities at the end-exclusive timestamp, even when the scheduler's stored status is late. Seven-day grace remains payment recovery only. An already-approved cancellation becomes effective at paid-through during a fresh purchase request if the scheduler has not yet closed it. Uncancelled expired agreements and expired unaccepted offers still require explicit closure. The paid term is never shortened by an early cancellation.

Historical subscriptions without an accepted feature version retain empty new feature/capability fields and their original scope/terms. They are not silently reinterpreted using today's catalog. Existing support remains available; newly introduced paid capability flags require a new accepted feature snapshot. This preserves historical agreements rather than inventing retrospective consent.

Billing adds current care, end-exclusive IST paid-through/remaining days and a verified invoice-history total based on authoritative statuses/refunds. Existing pending invoices, paid history and refund details remain. This total is labelled as billing history, not MRR; existing monthly-equivalent reporting definitions are unchanged. Actual receipt/PDF generation remains Module 12 work. The UI honestly marks a receipt unavailable and does not fabricate a document or receipt for pending proof.

Existing files, invoices, account access and independently purchased packs do not call the new care gate. Care expiry cannot automatically take a website offline or revoke an independent purchase. No automatic debit was introduced.

## Concurrency, jobs and security

The existing financial advisory lock is now acquired at the public billing boundary before Module 05 takes an invoice row lock. This aligns reconciliation with subscription/scheduler lock order. Inner banking, quote, refund, entitlement, cycle and notification logic is preserved. Founder assignment/MFA, verified-user and owner rows are checked/locked on the new privileged paths. Request-key actor/input checks and stale revisions remain authoritative.

No Cron installation, schedule change or hosted renewal run occurred. The current manual check and service-only worker remain unchanged. Local scheduler checks ran twice and produced one current renewal invoice and one reminder event. Committed support/invoice/payment events reuse the existing notification machinery; no provider email was sent.

New private policy/version tables have RLS and deny direct browser access. Public projections exclude private offers/customer records. Preserved implementations and private capability helpers deny direct browser/service execution; public mutation/read boundaries retain internal scope/MFA checks. Definer functions use empty search paths. Existing guarded local-only MFA behavior remains compatible; production MFA remains required. `.env.local` was not printed, uploaded or used by the isolated test server.

## Files and active surfaces

| Surface | Active implementation |
| --- | --- |
| Public pricing | `routes/pricing.tsx` → `getPublishedPlans` in `lib/portfolio.ts` → `lib/plans.server.ts` → public `subscription_catalog()` |
| Published catalog API | `GET /api/subscriptions?catalog=1`, public projection only |
| Founder catalog | `components/app/CarePlanManager.tsx` → bounded `GET /api/subscriptions?founder=1&plans=1&q=...&offset=...` |
| Plan/create/private offer/purchase | `plans-contract.ts`, `subscriptions-contract.ts`, `subscriptions.server.ts` → existing `subscription_action` signature |
| Client/founder subscriptions | Existing `components/app/Subscriptions.tsx`, extended with `CarePlans.tsx` and existing workspace primitives |
| Temporary checkout | Existing `PaymentWidgets.tsx` / `LiveCheckout.tsx` through validated `/space?tab=billing&action=checkout...` |
| Safe plan handoff | `auth-destination.ts`, consumed by the existing `LiveClientSpace.tsx` retained views |
| Care authorisation | `requireCareCapability` in `plans.server.ts` + `space.server.ts` / `space-contract.ts` + SQL capability/mutation checks |
| Support markers | `space.server.ts`, `space-contract.ts`, `founder-contract.ts`, `LiveClientSpace.tsx`, `LiveFounder.tsx`, scoped founder projection |
| Billing care/countdown | `Billing.tsx` + `CareBillingOverview` / `PaidThrough`; existing invoice/refund components |
| Named offer review | Optional `BillingForm` summary/hide metadata extension; existing quote forms retain their behavior |

No parallel catalog, payment ledger or notification transport was created. No new packages or global CSS changes were introduced in Module 06. Earlier package changes belong to the approved shared-payment work and remain preserved in the working tree.

## Exact owner-run SQL

1. Run [25-plans-subscriptions.sql](../manual-sql/25-plans-subscriptions.sql) once, including its `begin;` / `commit;`. Expect successful completion with no rows returned.
2. After success, run [26-plans-subscriptions-validation.sql](../manual-sql/26-plans-subscriptions-validation.sql), which is read-only.
3. Return `northfield_plans_check` JSON. No private customer/offer text, bank reference, file path or secret is selected.

[Dependencies, approved matrix, every expected field, SQL Editor steps and forward-fix procedure](../manual-sql/PLANS-SUBSCRIPTIONS.md).

Canonical migration [20261216120000_plans_subscriptions.sql](../frontend/supabase/migrations/20261216120000_plans_subscriptions.sql) matches file 25. SHA-256: `75BB4669AD9761F6E57CDAAB61A89D34404F271D949E1AE47652F8BFC6D216F9`.

The additive transaction copies only existing public presentation for the three known plan IDs and adds policy/version/offer/capability metadata and guarded wrappers. Existing monthly/annual rates, enabled flags, IDs, accepted terms, dates, financial records and scheduler remain. Historical feature snapshots are intentionally not backfilled. No live payment, account, offer, email, storage bucket, provider hook or job is seeded. Do not replay files 01–24. Manual SQL execution is distinct from migration-history registration; destructive rollback would lose history and is not provided.

File 26 expects two private RLS tables, zero direct private access, nine plan columns, six subscription columns, the care-request column, expected public/authenticated grants, denied private helper/preserved execution, the approved no-feature-grace policy and zero integrity errors. It also verifies the billing lock boundary and seven empty-search-path definer functions. Existing rates and informational historical-snapshot counts are returned for review.

## Local validation and browser evidence

Final verification passed: **294 tests across 58 files**, TypeScript typecheck, ESLint and production build. The final process exited successfully. Logs are `frontend/.northfield/module-06-tests.log` and `frontend/.northfield/module-06-build.log`. Final request-time cancellation, dynamic offer defaults and named/currency review refinements are covered by these tests; the browser evidence below records the preceding core workflow build.

SQL tests replay the relevant application chain through Module 06 in PGlite, without installing pg_cron. They cover founder/AAL1/client denial, private/public grants, plan lifecycle/versioning, injected purchase price/scope rejection, reviewed revision checks, duplicate purchase/verification, frozen contacts/terms/rates, pending capability denial, end-exclusive enforcement with delayed scheduler status, ordinary support preservation, private-offer isolation/expiry/rejection/withdrawal, actual priority capability and tagged support, archive-safe renewals, scheduler/event dedup, calendar arithmetic, cancel/resume, request-time due cancellation, legacy founder offers, owner validation and the guarded service-local adapter.

API/UI tests cover origin/identity/MFA, bounded reads, scope-enforced care mutations, no fixture fallback on catalog failure, named owner/currency review, dirty editor retention/discard, selected yearly consent, safe checkout/fallback links, unavailable-period rejection, safe auth destinations and UI expiry without losing a care draft. One historical UI fixture was expanded to the new plan schema. Relevant billing, identity, files, scope, subscriptions and notification regressions remain covered by the full suite.

The built browser used synthetic identities and in-memory PGlite/storage on loopback port 4188, with external requests blocked and workers disabled. It did not load `.env.local`, create hosted test records, send real email or transfer money. Browser bank verification used an explicitly labelled synthetic local credit solely in PGlite. It is not evidence of an actual bank settlement or hosted activation.

- Nine before measurements at 390/768/1440 px returned 200 with zero horizontal overflow.
- Updated pricing, expanded plan editor, client subscription, Billing and founder views passed **25 measurements at 320/390/768/1024/1440 px**, all zero horizontal overflow.
- A new draft stayed out of public pricing until published, then appeared without a source entry. An unsaved plan name survived Overview → Plans and renewals → Refresh plans; discard was explicit.
- The owner chose Starter at the published 49,900-paise price. Profile-prefilled billing froze correctly; the temporary checkout had no opener and a same-tab fallback. UTR submission left care pending with both capabilities false.
- Synthetic local bank verification activated one calendar term and care-update capability. The paid request was tagged and visible in both workspaces; billing displayed its paid-through date and current rate.
- A local catalog edit to 59,900 paise left the existing accepted rate/invoice at 49,900. A 75,000-paise private offer was hidden from public pricing and the other client; their accept attempt returned 403. The selected owner accepted it into pending payment with no capabilities. Archive hid the catalog plan while retaining that accepted contract.
- Reduced-motion keyboard focus reached Skip to workspace content with a visible solid outline. A touch-emulated 390 px session navigated to Billing with zero overflow. Guest private reads returned 401; the safe public catalog returned 200 with no private-offer leak.

Some automated selectors were corrected after label/nested-locator timeouts; resumed workflow checks passed. The browser console contained only theme artwork requests intentionally blocked by the external-request guard. Third-party artwork availability is not established by this run.

Evidence:

- [Before measurements](../frontend/output/playwright/module-06/before-results.json)
- [Founder creation/publication and retained draft](../frontend/output/playwright/module-06/founder-results.json)
- [Purchase and temporary checkout](../frontend/output/playwright/module-06/purchase-results.json)
- [Synthetic verification, care request and billing](../frontend/output/playwright/module-06/verify-results.json)
- [Private isolation, price freeze and archive](../frontend/output/playwright/module-06/offer-results.json)
- [Keyboard/touch/guest checks](../frontend/output/playwright/module-06/final-results.json)
- Pricing: [before laptop](../frontend/output/playwright/module-06/before-pricing-1440.png), [published catalog laptop](../frontend/output/playwright/module-06/after-pricing-1440.png), [phone](../frontend/output/playwright/module-06/after-pricing-390.png)
- Client: [before phone](../frontend/output/playwright/module-06/before-client-390.png), [active phone](../frontend/output/playwright/module-06/after-client-390.png), [tablet](../frontend/output/playwright/module-06/after-client-768.png), [laptop](../frontend/output/playwright/module-06/after-client-1440.png)
- Founder: [before laptop](../frontend/output/playwright/module-06/before-founder-1440.png), [offers/records laptop](../frontend/output/playwright/module-06/after-founder-1440.png), [editor phone](../frontend/output/playwright/module-06/after-editor-390.png)
- [Subscription QR phone](../frontend/output/playwright/module-06/subscription-checkout-390.png), [billing phone](../frontend/output/playwright/module-06/after-billing-390.png), [care support](../frontend/output/playwright/module-06/founder-care-support-1440.png)

The isolated browser and test server were stopped. The owner's existing port 4173 preview remains untouched; no hosted deployment/activation occurred.

## Acceptance and remaining gates

| Requirement | Outcome |
| --- | --- |
| Founder plan CRUD, versioning, publication/archive and safe delete | Implemented; local SQL/UI/browser checks passed |
| Dynamic public/client catalog and frozen self-purchase | Implemented; initial price matched, stale/tamper/overlap checks passed |
| Private custom offers with owner/expiry/reject/withdraw | Implemented; isolation and consent verified locally |
| Pending not active; repeat-safe atomic payment/term | Existing engine retained; local SQL and built UI checks passed |
| Date/renewal/cancel/grace and request-time capability enforcement | Local controlled-boundary/scheduler/HTTP/UI checks passed |
| Theme, responsive layout and drafts | Existing primitives retained; 25 measurements and navigation/refresh retention passed |
| Production feature/grace/duration/transition decision | Explicit owner approval received and encoded for manual application |
| Hosted migration and metadata | Owner-reported file 26 passed; file 25 inferred applied from successful metadata |
| Hosted role/storage/payment/provider and real-device acceptance | Pending authorised ordinary application checks; metadata alone does not establish workflow acceptance |

Actual receipt documents, later marketplace features and other modules remain outside this scope. No all-modules-complete or launch-ready claim is made. Module 07 has not begun.
