# Module 07 implementation report

Prepared 16 December 2026. Module 07 only. Implementation, local acceptance and owner-reported SQL metadata checkpoint are complete. Hosted workflow acceptance remains pending. Module 08 has not begun.

Owner result received: file 27 is inferred applied from the successful file 28 metadata. Every expected value matches, including the review column, buyer/billing-lock boundaries, authenticated grants, anonymous/private denials and all four definer functions with empty search paths. Integrity, direct commercial access and preserved-boundary execution counts are zero. `existing_orders=0` and `existing_active_sources=0` are informational, with no seed/cleanup needed. Do not rerun files 27/28. This supersedes pending-SQL wording in the original rollout instructions below. No agent-run hosted SQL occurred.

## Baseline and preserved behavior

Read `AGENTS.md`, the handoff/development evidence, update master/shared contracts, update Module 07, historical market/library prompt, relevant billing/subscription documentation, active marketplace/cart/workspace source, contracts, SQL and tests. Reused the existing React/TanStack/Vite/Supabase architecture.

Branch: `codex/module-07-template-orders-library`. HEAD: `9cfb03b919c0cf6839f865274c34d7152de5f06d`. Earlier approved modules and owner service/artwork changes remain uncommitted and preserved. No reset, automatic commit, push, deployment, paid generation, delegation, dependency installation or global-theme/CSS replacement occurred.

Module 06 is owner approved. Its supplied file 26 metadata matched the expected policy, grants, functions, preserved plan rates and zero integrity errors; file 25 is inferred applied. One legacy agreement without an invented feature snapshot remains expected history. No repeat Module 06 SQL or historical backfill is needed.

Existing merchant/prices/licenses/product-sale flags, accounts/memberships, accepted invoices, independent bank reconciliation, credit uniqueness, atomic fulfillment, refund allocation, subscription boundaries and notification deduplication remain authoritative. No actual customer/payment record was changed by this work.

## Template Orders and cart

Template Orders now contains contextual **Browse templates**, **Cart** and **Order history** controls, plus My Library. Existing sidebar/tabs, themed panels, boards, buttons, record preferences and retained workspace navigation remain.

Browse uses Module 04's authoritative `billing_catalog`, existing `TemplateRevealCards`, public product presentation/artwork and detail/preview routes. It shows published products, prices, category/search, pack selection and current license before adding. Twelve catalog results are shown per batch. New database products require no source entry. Hidden/archived public detail routes retain 404 behavior, and configured catalog failures do not resurrect mock products. The public marketplace remains independently browseable.

Active cart consumers now use `template-cart.ts`, independent from old demo order/ownership state. Only validated unique public slugs are persisted, capped at twelve, quantity one per pack. The cart survives normal reloads. The first verified account adopts a guest selection once; subsequent account switches restore separate selections. Sign-out/auth denial leaves the account scope. A one-time import preserves existing guest slugs from the older store without copying its demo orders, ownership flags or private fields; removed selections are not repeatedly resurrected. Historical demo records remain untouched.

A guest can select a product and reaches login with the validated `/space?tab=orders&action=cart` destination. After sign-in/verification the cart resumes inside Client Space. No organisation selector or unrelated organisation is required for personal purchases.

Cart rows display quantity, authoritative price and current license/terms. Embedded checkout requires explicit current-price/license consent and profile-prefilled billing details. It re-fetches/validates the public catalog before invoice creation. Price, license or availability changes preserve the selection, refresh its presentation and require renewed consent. SQL repeats authoritative availability, quantity, price, license and already-owned checks, preventing a browser race from silently accepting changed terms.

Retry request keys remain stable for the same reviewed payload. Only a digest and UUID are stored for retry; billing/contact text is not persisted there. Confirmed success removes the purchased slugs and opens the existing secure workspace checkout. An uncertain response retains retry details. Existing live identical-cart invoice reuse and transactional bank/fulfillment behavior remain. Pre-module confirmed retries still resolve their original invoice; a new checkout without reviewed licenses is rejected by SQL.

## Order history and My Library

New buyer reads use `GET /api/billing?buyer=orders|library&q=...&offset=...`, calling the existing `billing_action` signature. Verified buyer filtering occurs **before** search/count/paging. The application requests twelve records; SQL caps direct requests at forty, with deterministic ordering. Personal reads do not use the privileged local-founder adapter, and do not accept organisation/founder scope overrides.

History includes all matching own market invoices across server pages, frozen line/title/license snapshots, invoice number, amount, issue/expiry/status, proof state/reason/date, authorised proof downloads and recorded refunds. Saved order links continue through the common payment/status page, including rejected or expired records. Expired instructions remain closed with contact guidance. Actual PDF receipts remain Module 12 work; paid history honestly marks documents unavailable rather than fabricating a receipt.

My Library projects the buyer's unrevoked sources joined to actual fulfillment and frozen invoice lines. It displays title, safe cover/concept artwork, purchase date, invoice number and accepted license/terms, plus **Open in Canva**. Pending/submitted/rejected evidence grants nothing. Product archive/unpublication and subscription expiry are not library eligibility conditions. Refund/revocation continues to use the original invoice-source allocation.

No private delivery link is returned in the catalog, order list or Library projection. Opening a pack still calls `billing_asset` and checks current buyer entitlement. The HTTP boundary and UI validate HTTPS, exact `canva.com`/`www.canva.com`, no embedded credentials and a `/design/` path before opening. Private responses remain no-store with no-referrer. Missing/invalid delivery gives an explicit support action. A confirmed authorisation denial clears protected Library data.

The original `/cart` and `/checkout`, reference and status bookmarks retain safe handoffs to authorised Client Space context. Old order IDs remain usable; no order table or identifier was replaced.

## SQL change and owner execution

The additive transaction adds nullable `checkout_review jsonb` to private `billing_operations`. It preserves the current `billing_action` implementation as denied private `module07_billing_action` and installs the same public signature with bounded buyer reads and reviewed checkout checks. No new public endpoint, financial ledger, entitlement store or notification transport was created.

The wrapper acquires the existing global financial lock before request/cart/invoice locks. Non-checkout actions delegate to the preserved engine, including proof handling, founder catalog edits, verification/refunds, care billing and notification behavior. Qualified SQL and empty search paths are retained; private execution is revoked from browser/service roles. Existing production founder MFA and the guarded local adapter remain intact.

Run in this order:

1. [27-template-orders-library.sql](../manual-sql/27-template-orders-library.sql), once, complete transaction. Expect **Success. No rows returned**.
2. [28-template-orders-validation.sql](../manual-sql/28-template-orders-validation.sql), read-only, after file 27 succeeds. Return `northfield_template_orders_check` JSON.

Do not replay files 01–26. [Exact dependencies, SQL Editor steps, expected fields and forward-fix instructions](../manual-sql/TEMPLATE-ORDERS-LIBRARY.md).

Canonical migration [20261216130000_template_orders_library.sql](../frontend/supabase/migrations/20261216130000_template_orders_library.sql) matches file 27. Both SHA-256: `F20D2F8F113646C71C2378C2913991B323CBBD780C5CE78AC3ADAA65325DA473`.

File 28 expects the review column and buyer/billing-lock boundaries present; authenticated billing/delivery execution allowed with internal checks; anonymous execution denied; zero direct commercial access, preserved-boundary execution and invalid active sources; four definer functions with empty search paths. Existing order/source counts are informational. No customer, bank reference, object key or delivery URL is selected. SQL Editor application remains distinct from migration-history registration.

No records, prices, licenses, product flags, roles, storage buckets, jobs, provider hooks, accounts or payments are seeded/rewritten. No destructive rollback is supplied: financial history must be preserved and any hosted mismatch corrected forward. Apply/validate before activating this app build against hosted Supabase.

## Changed active files

| Area | Files |
| --- | --- |
| Buyer workspace views | `src/components/app/TemplateOrders.tsx`, `LiveClientSpace.tsx` |
| Existing checkout | `src/components/site/LiveCheckout.tsx` |
| Cart/auth account boundary | `src/lib/template-cart.ts`, `action-drafts.ts`, `src/components/app/AuthGate.tsx` |
| Public selection/header | `src/routes/market_.$slug.tsx`, `src/components/site/SiteHeader.tsx` |
| Existing typed billing API | `src/lib/billing-contract.ts`, `billing.server.ts` |
| Local SQL/API/UI tests | `src/test/template-orders-migration.test.ts`, `template-orders-api.test.ts`, `template-orders-ui.test.tsx` |
| Canonical/manual SQL | Migration above; manual files 27/28 and `TEMPLATE-ORDERS-LIBRARY.md` |
| Evidence/handoff | This report, `DEVELOPMENT-PROGRESS.md`, `NEXT-ACCOUNT-HANDOFF.md`, `manual-sql/STATUS.md` |

Paths in the source rows are relative to `frontend/`. Existing `Billing`, `PaymentWidgets`, `WorkspaceBoard`, `Panel`, `RecordPages`, `RetainedViews`, `TemplateRevealCards`, `ProductArtwork`/`ArtCover`, price/date formatters and existing route shells were reused. Global design tokens, fonts, animation primitives and responsive navigation were not replaced.

## Local verification

Full suite: **306 tests across 61 files passed**, using `npm.cmd run test -- --maxWorkers=2`. After adding the final legacy-cart, auth-denial, same-org proof and unassigned-buyer coverage, `npm.cmd run test -- src/test/template-orders-migration.test.ts src/test/template-orders-api.test.ts src/test/template-orders-ui.test.tsx --maxWorkers=2` passed **15 tests across three files**. `npm.cmd run typecheck`, `npm.cmd run lint` and `npm.cmd run build` passed; final typecheck/lint also passed after the test-only additions. Logs: `frontend/.northfield/module-07-tests.log` and `module-07-build.log`. Historical Module 06 results are separate.

The PGlite tests replay the existing relevant migration chain through Module 07, without installing/running hosted Cron. They cover quantity/cart limits, changed price/license, unavailable product, request and cart deduplication, buyer isolation even between owners in the same organisation, private proof denial, rejected evidence without grant, actual one-time fulfillment, immutable invoice/license, archived-pack access, deterministic bounded pagination, a buyer without organisation membership, refund/revocation/idempotency and file 28 expectations.

API/UI tests cover authenticated bounded buyer reads, denied organisation override, input bounds, unsafe delivery URLs, license race conflicts, one-time guest import, account separation, current consent, changed-license review before POST, stable uncertain-result retries, retained browse filters, empty history, missing delivery support and removal of protected Library data after denial. Existing billing/payment/scope/file/subscription/notification regressions passed in the full suite.

Built-browser work used synthetic identities and in-memory PGlite/storage at loopback port 4189, with external requests blocked and workers disabled. It did not load `.env.local`, create hosted fixtures, send email or transfer money. Founder creation/publication/archive and synthetic bank reconciliation used authorised ordinary application APIs against that in-memory database. Buyer selection, login handoff, checkout consent, UTR submission, history, Library and navigation used the real built UI. Synthetic bank verification is not actual settlement/provider acceptance.

- Nine before measurements (Orders, Library and cart at 390/768/1440 px) returned 200 with zero horizontal overflow.
- Twenty updated measurements (Browse, history, Library and cart at 320/390/768/1024/1440 px) all had zero horizontal overflow.
- A new synthetic product was hidden with 404 before publication. Guest selection survived login and prefilled billing. UTR submission stayed pending with zero Library grants. Synthetic verification produced one owned pack; another buyer got 404 for the order and asset and empty order/proof results. Archive returned public 404 while the original buyer retained Library/delivery access.
- Browse filter `Caf` survived switching to history and back. Reduced-motion keyboard navigation showed a solid outline on Cart. A touch-emulated 390 px session opened history without overflow. Guest private reads/delivery returned 401. No unhandled browser page errors were recorded.
- A separate mobile checkout pass completed UTR submission at 390 px, kept Library empty while unverified and recorded **nine further zero-overflow measurements**: payment/reference/status each at 390/768/1440 px. No unhandled page errors occurred. This gives **29 updated measurements** in total. [Payment phone](../frontend/output/playwright/module-07/checkout-payment-390.png), [reference phone](../frontend/output/playwright/module-07/checkout-reference-390.png), [submitted status phone](../frontend/output/playwright/module-07/checkout-status-390.png).

Evidence: [before results](../frontend/output/playwright/module-07/before-results.json), [core workflow and twenty measurements](../frontend/output/playwright/module-07/results.json), [checkout measurements](../frontend/output/playwright/module-07/checkout-results.json).

Theme comparison: [before Orders phone](../frontend/output/playwright/module-07/before-orders-390.png), [updated Browse phone](../frontend/output/playwright/module-07/after-browse-390.png), [updated Browse laptop](../frontend/output/playwright/module-07/after-browse-1440.png); [before Library phone](../frontend/output/playwright/module-07/before-library-390.png), [owned Library phone](../frontend/output/playwright/module-07/after-library-390.png), [owned Library tablet](../frontend/output/playwright/module-07/after-library-768.png); [cart phone](../frontend/output/playwright/module-07/after-cart-390.png), [order history phone](../frontend/output/playwright/module-07/after-history-390.png), [keyboard focus](../frontend/output/playwright/module-07/keyboard-reduced-motion.png), [touch history](../frontend/output/playwright/module-07/touch-history-390.png).

Visual inspection confirmed the existing cream/forest/lime workspace and lavender Library panels remain, with readable stacked phone controls. Existing external theme artwork requests were intentionally blocked; this run does not establish third-party artwork or real Canva destination availability. Selector timeouts and synthetic logout-context setup were corrected during test preparation; the completed core run passed. No production auth bypass was added.

The isolated browser contexts were closed and the port 4189 helper was stopped after checking its process command line. No listener remained on that test port. The owner's existing port 4173 preview was left untouched. There was no hosted deployment or automatic database activation.

## Acceptance boundary

| Requirement | Outcome |
| --- | --- |
| Authoritative public/dashboard catalogs; hidden direct routes | Implemented; local SQL/UI/browser evidence |
| Guest handoff, current price/license consent, personal cart | Implemented; browser handoff and SQL/API/UI checks passed |
| Buyer order/proof/delivery isolation, including same org | Local SQL/API/browser checks passed |
| Checkout → pending proof → verified fulfillment → Library | Built buyer UI and synthetic founder API passed locally |
| Duplicate checkout/verification, rejected proof and refund policy | Existing engine retained; local regression checks passed |
| Frozen snapshots, archived-pack access, subscription independence | Source/SQL retain buyer entitlement conditions; local archive/refund evidence |
| Retained drafts/filters, mobile/keyboard/theme | Existing retention primitives and local browser evidence |
| Hosted migration/metadata | Owner-reported file 28 passed; file 27 inferred applied from successful metadata |
| Hosted role/storage/payment/provider and real-device acceptance | Pending authorised ordinary application checks; metadata does not establish workflow acceptance |

No hosted success, deployment, launch readiness or completion of later modules is claimed. Module 08 has not begun.
