# Module 05 implementation report

Updated 16 December 2026. Module 05 only. Implementation and local acceptance are complete. File 23 is owner reported applied and file 24 is owner reported metadata validation passed. Hosted workflow/storage acceptance remains pending. Module 06 has not begun.

Owner-result update: all expected file 24 metadata checks match. Both billing functions are SECURITY DEFINER with empty search paths. Private proof RLS/grants, enabled snapshot trigger, composite invoice/proof foreign key, evidence constraint, private 5 MiB bucket, three MIME types and restrictive policy are confirmed. All integrity counts and preserved-boundary execution are zero. Screenshot-only attempts are zero and two retained historical invoices have empty contact snapshots as intended. No repeat SQL, backfill or cleanup is required. This supersedes the original pending-SQL wording below; it does not establish hosted upload or signed-in workflow acceptance.

## Scope and preserved foundation

Read AGENTS.md, the handoff, current development/manual SQL evidence, the update master/shared contracts, Module 05 and the relevant existing billing, subscription, notification, identity, scope, product, upload and workspace implementations/tests. The update pack's Module 05 shared-payment requirements govern this work; the historical admin-console Module 05 was reviewed as background.

Branch is `codex/module-05-shared-payments`, with HEAD `9cfb03b919c0cf6839f865274c34d7152de5f06d`. Earlier approved modules and owner changes remain uncommitted in the shared working tree. No blanket reset, commit, push, deployment, framework replacement or generated redesign occurred. The owner's service/artwork and other existing changes were preserved. `.env.local` was not printed, uploaded, copied into a fixture or used by the isolated verification server.

Module 04's supplied result completes its SQL metadata checkpoint. The six packs remain published with sale disabled. Hosted CRUD/upload/buyer acceptance remains a distinct operator check. No repeat files 21/22 are required.

The current independent bank reconciliation, unique credit identity, transactional fulfillment, project/design quote gates, refund allocation/caps, subscription term trigger and transactional notification system remain authoritative. **Offer a project quote** retains its existing form, amount/scope/terms review and owner acceptance behavior. No commercial rates, merchant values, subscription durations, tax/address requirements or automatic debit policies were invented.

## Implemented checkout behavior

The existing payment/reference/status composition now serves the canonical authenticated URL `/space?tab=billing&action=checkout&order=<invoice UUID>&stage=payment`. Existing Orders checkout URLs remain accepted, and the same authorized renderer supports subscription invoices. Legacy public checkout routes retain verified-login handoff behavior. Workspace access and every invoice request still check identity and scope.

The cart collects name, business, phone and optional city, prefilled from the verified account profile. Email is displayed read-only and bound from the Auth record in SQL. Browser data supplies neither invoice amount nor payment recipient. The existing catalog price review and sale checks recalculate totals, preserve stable request-key retries and freeze lines, INR amount, merchant, customer scope and terms. New billing snapshots are stored on the server. An already reusable invoice retains its original billing snapshot, which is shown for review rather than rewritten when contact fields change.

New invoices from existing quote/subscription paths receive server-side contact snapshots from the current authorized owner, with a deterministic owner fallback for service-generated renewal invoices. Historical invoices keep `{}`; founder views explicitly label any current-account contact as current information rather than a historical snapshot. They are not retroactively populated with invented historical identity details.

The snapshot trigger protects contact, lines, amount, currency, recipient/merchant, buyer/organization, invoice kind, quote/subscription linkage and creation time. Expiry cannot be extended or casually edited. Existing server-authorized cancellation may shorten expiry while marking the invoice expired. No existing invoice content or expiry is rewritten by migration.

## Manual amount-specific QR and expiry

`PaymentInstructions` uses the frozen merchant VPA/recipient, exact two-decimal INR amount and invoice number to generate a real QR locally in the browser. Its payload matches the common UPI-app intent helper. There is no QR endpoint or external QR provider. The existing merchant image configuration is retained in storage; the active payment panel uses the amount-specific QR instead of presenting a static merchant image as an invoice QR.

Pinned `qrcode@1.5.4` provides local QR generation, with `@types/qrcode@1.5.6`; `jsqr@1.4.0` is development-only and independently decodes test matrices. The dependency's documented local rendering API and error-correction settings were reviewed. [node-qrcode documentation](https://github.com/soldair/node-qrcode)

The existing authoritative invoice expiry is preserved. No new unapproved shorter commercial timeout was introduced. A running UI clock closes QR/app instructions when the invoice expires, even before a refresh. Amount, recipient, invoice number, expiry in IST, copy-ID/copy-amount fallbacks and the existing configured app link remain. Text explicitly explains that a saved manual QR can still transfer money after the UI closes; such transfers need separate late reconciliation. A bank/provider-enforced dynamic QR is not claimed or installed.

## Private payment evidence and history

Payment submission accepts an actual UTR/reference, a private screenshot, or both. PNG/JPEG/WebP screenshots are limited to 5 MiB and checked against filename/signature/type before storage. Screenshots are untrusted supporting evidence. Screenshot-only attempts have a null reference, remain submitted/pending review and cannot pass verification until an actual reference is obtained.

The buyer can append that reference to a screenshot-only pending submission. Founder/MFA users can record an actual reference obtained from the buyer or bank, including for an expired invoice; this requires a reviewed reason and does not verify or fulfill the invoice. Independent bank credit identity remains a separate value under the accepted reconciliation model. The founder must compare the actual reference and real bank entry and confirm amount, currency, recipient, date and unique credit. Existing late exceptions and bank controls still apply.

References are normalized and conflicting active references on another invoice for the same recipient are rejected. Submission attempts remain separate history records. A composite proof/invoice foreign key plus RPC checks prevent cross-invoice linking. New proof attachment requires the current actor's ready, undeleted reservation on the authorized invoice. Existing attempts and historical bank data are preserved.

The new `northfield-payment-proofs` bucket is **private** and separate from the intentionally public product-preview bucket. No public URL or reusable signed URL is sent to the browser. Download goes through the authenticated billing endpoint and returns an attachment with private/no-store, no-referrer and nosniff headers. Founder access requires MFA; buyer/organization access uses existing account/primary-workspace ownership boundaries. Ordinary organization members do not gain invoice evidence access.

Reservations bind invoice, actor, stable request key, filename, type, byte length and SHA-256. Upload retries retain the key and compare existing bytes rather than overwrite an object. Completion checks actual storage metadata before the evidence can be linked. Failed completion attempts safely discard the unlinked reservation and remove its object. Transient upload failures can retry against the existing private reservation.

Users can explicitly remove unused screenshots. Opportunistic cleanup on another upload marks only the same actor's unlinked reservations on the same invoice older than 24 hours, or previously discarded objects awaiting removal. SQL marks them before object removal; a concurrent submission cannot link a marked object. Successfully purged metadata is recorded. Cleanup never selects linked evidence and installs no cloud/background job. There is a protective cap of 20 undeleted reservations per invoice. Unused uploads without a subsequent upload or explicit discard remain private until this scoped cleanup runs; scheduled global garbage collection is not claimed.

## Founder queue, retained drafts and common components

The active Payment verification and Orders views now use search, status/type filters and deterministic server pagination, 12 invoices per batch with a maximum RPC limit of 40. Search covers invoice number, frozen billing contact/business, current legacy personal contact, organization name and submitted references. Filters apply before paging. All reads require founder/MFA. Selected invoice snapshots, contact details, amount, attempts, proof downloads and existing review/reject/expire/refund controls remain in existing workspace panels. Current contact on a legacy invoice is clearly distinguished from a frozen snapshot.

Existing RecordPages display preferences still apply within each returned server batch. Visited founder invoice editors remain cached in session memory so ordinary refresh/filter/page changes preserve review drafts. Auth denial and identity/organization boundaries still clear protected data.

Client payment views retain visited invoice forms separately from normal billing/cart/subscription records. Returning through an order's secure checkout link restores the same invoice's draft and native selected file. The evidence editor stays mounted across ordinary payment-stage navigation. Browser reload intentionally clears private unsent drafts/files; they are not written to browser storage. Only existing non-sensitive selection/retry metadata remains stored.

Reusable components include `PaymentInstructions`, `EvidenceForm`, `InvoiceSummary`, `InvoiceContact`, `InvoiceQr`, `ProofUpload`, `ProofLinks`, `CheckoutBillingDetails` and `WorkspaceCheckoutLink`. The latter provides an authenticated same-origin new-tab link with `noopener noreferrer` and an explicit same-tab fallback. Existing subscription invoices can open this common checkout; Module 06's subscription creation/plan wiring and Module 07's expanded cart/catalog wiring remain outside this module.

## Active file and API mapping

| File/surface | Module 05 change |
| --- | --- |
| `src/lib/payment-contract.ts` | Billing contact validation, proof metadata/limit, canonical UPI payload and open-session rules |
| `src/lib/billing-contract.ts` | Optional billing contact, reference-or-proof submission, founder actual-reference action, snapshot/proof types |
| `src/lib/payment-proof.server.ts` | Authorized private upload/download/discard, byte checks, reservations/retries and scoped cleanup |
| `src/lib/billing.server.ts` | Existing `/api/billing` delegates proof requests and validated founder queue filters; error mapping |
| `src/components/app/PaymentWidgets.tsx` | Existing-theme QR/contact/proof controls, billing prefill and safe checkout links |
| `src/components/app/Billing.tsx` | Common payment/evidence controls and filtered/paged founder queue; quote form retained |
| `src/components/site/LiveCheckout.tsx` | Billing collection, canonical workspace checkout, common proof history and mounted evidence editor |
| `src/components/app/LiveClientSpace.tsx` | Retained per-invoice payment views without changing workspace theme/navigation |
| `src/lib/auth-destination.ts` | Validated checkout handoffs for Billing, Orders and Subscription |
| `package.json` / `package-lock.json` | Pinned QR dependency/types and development-only decoder |
| `src/test/payment-*.test.*` | SQL/API/QR/UI acceptance and regression evidence |

Private proof upload uses `POST /api/billing?proof=upload&invoice=<UUID>` with a binary body and stable upload key. Download/discard use `GET`/`DELETE /api/billing?proof=<UUID>&invoice=<UUID>`. Founder queue uses `GET /api/billing?founder=1&payments=1&q=...&status=...&kind=...&offset=...`. Existing JSON financial actions remain on `POST /api/billing`.

No new payment-verification service or alternative financial ledger was added. Private metadata/reservations extend the existing billing invoice/attempt/operation/event structures; verification and refunds delegate to the preserved chain. Notifications remain queued by committed database events; proof upload or a submitted screenshot cannot activate a purchase, term or receipt. PDFs remain Module 12 work.

## SQL handoff

Run [23-shared-payment-engine.sql](../manual-sql/23-shared-payment-engine.sql) once, then [24-shared-payment-validation.sql](../manual-sql/24-shared-payment-validation.sql) only after success. [Exact SQL Editor steps, expected JSON and rollout/forward-fix instructions](../manual-sql/SHARED-PAYMENT-ENGINE.md).

Canonical migration is [20261216110000_shared_payment_engine.sql](../frontend/supabase/migrations/20261216110000_shared_payment_engine.sql), identical to file 23. SHA-256 is `51ADF928EEB0829C76D6B7F85EE664C543AEA760EA6E0481CAF4C41266A72048`.

File 23 is one additive transaction. It adds invoice/operation contact context, private proofs, attempt constraints/indexes, snapshot immutability and restricted billing wrappers/storage policy. It does not rewrite existing commercial records, enable products, alter merchant configuration or create payments, accounts, subscriptions, jobs, fixtures or emails. Private tables have RLS with no direct browser grants; definer functions have empty search paths; preserved boundaries deny direct execution. The existing guarded service-local MFA adapter remains compatible.

File 24 returns only metadata and counts. Expected controls include private bucket/5 MiB/three allowed MIME types, enabled snapshot trigger, composite proof/invoice constraint, denied browser table and anonymous billing access, allowed internally guarded authenticated mutation boundary, zero preserved-boundary grants and zero invalid/cross-invoice/deleted-linked evidence. Legacy unsnapshotted invoices and screenshot-only attempt counts are informational. No private contact, reference or path is selected.

Hosted state is **prepared / not yet verified** for files 23/24. Do not rerun approved migrations. Manual SQL execution is distinct from migration-history registration. A destructive rollback is not offered; preserve history and use a targeted forward correction if needed.

## Local checks actually run

- Initial existing/new billing SQL/API regression run passed **39 tests across 3 files**.
- Private proof API and real QR decode checks passed **8 tests across 2 files**.
- Full `npm.cmd run test -- --maxWorkers=2` passed **273 tests across 55 files** before the final additional assertions and retention integration.
- Expanded product/scope/billing/proof/QR/UI focused run passed **36 tests across 6 files** after retention integration.
- Final SQL replay passed **8 tests**, including project quote acceptance, subscription fulfillment, file 24 metadata and the service-local adapter. The updated UI clock/retention tests also passed in the focused runs.
- The final post-compatibility SQL/API/UI/QR run passed **21 tests across 4 files**, followed by successful typecheck, lint and production build. This includes safe retry of a confirmed checkout created before Module 05.
- Final typecheck, lint and production build passed. Build log is `frontend/.northfield/module-05-build.log`; full-suite log is `frontend/.northfield/module-05-tests.log`.
- SQL file hashes match, and focused `git diff --check` passed.

PGlite replays the installed chain through Module 05. It checks browser amount/email tampering, frozen contacts, duplicate/idempotent checkout and pre-module retry compatibility, immutable snapshots, wrong buyer/member/AAL1 denial, actual storage metadata completion, cross-invoice proof rejection, screenshot-only verification denial, reference append/deduplication, expired submission and explicit late reconciliation, rollback after missing fulfillment asset, repeat verification, unique credit rejection, entitlement/refund allocation, bounded founder reads and safe cleanup excluding linked evidence. Existing project quote and subscription acceptance/activation run through the new boundary; duplicate subscription verification creates one fulfilled cycle.

The local rollback/fulfillment tests use synthetic credits solely in PGlite; no hosted bank credits were manufactured. Provider storage is mocked in API tests and emulated locally for browser tests, with actual SQL authorization/completion checks. These are not hosted acceptance results.

An independent decoder reconstructed the real generated QR and returned exactly the frozen VPA, recipient, `130.50`, INR and invoice number. UI clock tests advance time without a refresh/remount and confirm payment instructions close. API tests cover byte/type/size rejection, origin/identity/MFA denial, private responses, identical-byte retry, conflicting-byte rejection, authorized discard and failed-completion cleanup.

The scoped dependency audit reported pre-existing `ws`, `semver` and `minimatch` advisories (high/moderate/low). Their locked versions are unchanged from HEAD: `ws` 8.21.1, root `semver` 6.3.1 and TypeScript-ESLint's nested `minimatch` 11.0.9. No unrelated automatic audit fix was applied. This module is not a clean dependency-security or production-release certification.

## Browser and UI evidence

The Playwright skill was used for isolated built-application checks. The loopback server on port 4187 loaded synthetic identities and actual SQL migrations into in-memory PGlite, disabled workers and blocked external requests. Private object storage was emulated in memory. No `.env.local`, hosted mutation, real email or money transfer was used.

Before captures of the existing checkout/founder billing at **390/768/1440 px** passed six measurements with zero overflow. Updated payment, evidence and founder verification views passed **15 measurements at 320/390/768/1024/1440 px**, all zero document horizontal overflow. Existing typography, palette, panels, buttons, navigation and motion conventions remain. One locator timeout in the initial combined browser script was resolved by selecting the live combobox role; the resumed checks completed.

Using ordinary UI, the client selected a pack, reviewed profile-prefilled billing, created an authoritative invoice, uploaded a private screenshot and submitted without UTR. Founder queue showed it as submitted, not verified. Authorized downloads returned the original 68-byte local PNG as a private attachment. Founder reference recording appended a second attempt while keeping the invoice submitted. Expiration removed the QR while retaining authorized historical evidence access. Guest evidence access returned 401.

On a fresh unexpired invoice, an unsent reference, checked confirmation and selected native PNG survived Overview → Template orders → Open secure checkout → Reference, then Refresh status. The test asserted exact retained values. A touch-emulated 390 px session opened the workspace menu and reached Overview. After account UI finished loading, keyboard focus reached Skip to workspace content with a solid outline under reduced-motion emulation. This final keyboard check supersedes the earlier pre-load focus capture in the combined run.

- [Before measurements](../frontend/output/playwright/module-05/before-results.json)
- [Founder/proof/reference results](../frontend/output/playwright/module-05/founder-results.json)
- [Expiry, retention, responsive and touch results](../frontend/output/playwright/module-05/final-results.json)
- [Settled keyboard/reduced-motion result](../frontend/output/playwright/module-05/keyboard-results.json)
- Checkout comparison: [before phone](../frontend/output/playwright/module-05/before-checkout-390.png), [after phone](../frontend/output/playwright/module-05/after-checkout-390.png), [after tablet](../frontend/output/playwright/module-05/after-checkout-768.png), [after laptop](../frontend/output/playwright/module-05/after-checkout-1440.png)
- Founder comparison: [before laptop](../frontend/output/playwright/module-05/before-founder-1440.png), [after laptop](../frontend/output/playwright/module-05/after-founder-1440.png), [after phone](../frontend/output/playwright/module-05/after-founder-390.png)
- [Proof form phone](../frontend/output/playwright/module-05/after-reference-390.png), [expired checkout](../frontend/output/playwright/module-05/expired-checkout-1440.png)

The isolated browser/server were stopped after verification. The owner's existing port 4173 preview was left untouched. The tested build is prepared; no deployment or hosted activation was performed.

## Acceptance and remaining gates

| Module 05 requirement | Status/evidence |
| --- | --- |
| Shared authenticated payment form/status and canonical workspace route | Implemented; existing market and subscription invoices use shared components |
| Billing collection and immutable server invoice/contact snapshots | Passed local API/SQL/UI and browser checks |
| Exact manual QR, expiry and fallbacks | Real independent QR decode, running-clock and browser expiration checks passed |
| Private optional screenshot, UTR or screenshot-only pending | Local storage/API/SQL/built-browser checks passed |
| Founder filtered/paged queue and preserved review controls | Local founder/MFA, bounded SQL reads and responsive browser checks passed |
| Atomic repeat-safe fulfillment and no pending access | Local market entitlement, project quote, subscription cycle, rollback/credit/refund checks passed |
| Theme/responsive/draft preservation | Existing primitives retained; before/after, 15 measurements, selected-file retention, touch and keyboard checks passed |
| Hosted SQL application/metadata | Owner reported applied / metadata validation passed for files 23/24 |
| Hosted storage, authenticated role/device and actual bank/provider acceptance | Pending authorized ordinary application checks |

No new subscription sales configuration, plan wiring, expanded marketplace dashboard, PDF generation or later-module implementation is included. No launch-ready or all-modules-complete claim is made. Module 06 has not begun.
