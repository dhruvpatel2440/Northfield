# Module 06 — Client subscriptions, founder plans & renewals, billing countdown

**Dependencies:** 01, 05. Implement with master and shared contracts.

## Current implementation
`components/app/Subscriptions.tsx`, `Billing.tsx`, `routes/pricing.tsx`, `lib/subscriptions-contract.ts`, `subscriptions.server.ts`, `pricing.ts`, subscriptions/scheduler migrations. Current create is founder-only; plan enum is Starter/Growth/Premium and duration is monthly/yearly. Existing activation after billing verification, renewal invoices, anchor date rules, reminders, grace and cancellation must survive.

## Founder requirements
- Add complete plan CRUD: name, description, published/archived state, current price and billing intervals/duration, feature definitions, versioned terms, renewal/grace rules where approved. Existing plan IDs, prices and accepted terms preserved. Use stable IDs (adapt existing text IDs as appropriate), dynamic validation rather than hardcoded enum. Prevent deletion of historically referenced plans; archive instead.
- Keep existing Offer Care Plan, extend to customized client-specific offer (organization/eligible owner, explicit price/term/features and expiry). Custom offer private to chosen client; accept/reject/withdraw semantics with audit. No hidden price replacement for active subscriptions; version changes apply at next agreed renewal/change only.
- Founder sees active/pending/grace/expired/cancelled records, invoices, remaining term, renewal scheduler status and current offer tools. Preserve manual renewal check, current reporting definitions and notifications.

## Client requirements
- Subscription page shows all published eligible plans and own private offers, current plan details, price, term, included features and status. Retain existing plan design. Public pricing and client plans use the authoritative catalog; no invented new prices. Offer optional approved monthly/yearly or exact-duration semantics only after owner confirmation; do not treat calendar months as fixed 30 days.
- Client chooses plan, proceeds to authenticated temporary checkout tab (fallback same tab); prefill billing details, freeze accepted version/amount, create pending subscription + invoice atomically through Module 05. Existing founder-offered path remains. Guard duplicate overlapping plans and clarify upgrades/downgrades/renewal policy before enabling transitions; no double charge or duplicate active term.
- Pay exact QR amount, submit UTR/screenshot, show pending verification. Activate only on independent founder verification through existing fulfillment trigger. Preserve existing start/end anchor behavior for renewals; first term begins at verified activation according to agreed policy. Display end-exclusive paid-through timestamp and remaining days based on server time/IST. Keep renewal notices and cancellation/refund handling.
- Define owner-approved plan-feature matrix. Add reusable server authorization helper to enforce subscription-dependent capabilities at access/mutation, not just hide UI. Proposed default: paid features lock at paid-through date; retain seven-day grace for recovery only until owner confirms policy. Never lock account, independently purchased packs, historical invoices or already delivered files simply because subscription expires. Expiry is checked at request time even if scheduler is late. No automatic debit.
- Billing tab shows current plan/remaining time, pending invoices, paid history, refund status and receipt actions; Module 12 adds actual documents. Show verified totals from authoritative data only.

## DB/API
Extend existing subscription plans/terms/cycles/history/operations/scheduler; plan versions/features/public projection and custom offers as needed. Add self-service create action scoped to authenticated eligible owner; founder-only CRUD with MFA at server and RPC. Use accepted snapshots and atomic invoice integration. Retain scheduler compatibility, secure service-only execution and idempotency. Prepare new manual SQL application and read-only validation; don't rerun existing scheduler or run remote jobs.

## UI mandate
Extend current Subscriptions and Billing panels and pricing cards, existing review forms/status indicators and responsive workspace. No new visual identity, pricing layout rewrite or unnecessary animations. Use current date/money formatters.

## Acceptance
- Founder creates/edits/publishes/archives plan, offers custom plan to A; B cannot see/accept private offer. Public published pricing matches checkout.
- Client selects and purchases with frozen terms; pending not active; duplicate checkout/verification safe. Existing founder-offered subscription and calendar renewal behavior unchanged.
- Price edit cannot change issued invoice or paid term. Expiry/renewal/cancel/grace boundary tests with controlled clock, feature checks server-side and UI; past purchases and receipts remain available.
- Verify scheduler and email event dedup locally; owner-run SQL validation and explicit production feature/grace approval required before hosted activation.

**Deliver:** feature matrix, migration and test report; note unresolved commercial rules as blockers rather than choosing them silently.
