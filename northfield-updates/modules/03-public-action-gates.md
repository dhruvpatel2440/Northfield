# Module 03 — Public browse-only and authenticated handoff

**Dependencies:** 01, 02. Implement with master and shared contracts.

## Current code
`routes/book.tsx`, `start.tsx`, `cart.tsx`, `checkout*.tsx`, `market*.tsx`, `pricing.tsx`, `components/site/LiveCheckout.tsx`, `use-intake.ts`, `ReferenceForm.tsx`, `lib/intake-api.server.ts`, `intake-database.server.ts`, `auth.server.ts`, `demo-session.ts`. Public intake originally accepts public forms; billing checkout already requires auth; cart uses browser data and public checkout routes.

## Required behavior
- Visitors browse all currently published portfolio, service, pricing and market content. Allow adding templates to a temporary guest selection; require verified login/register before actual checkout or submitting any project/booking/design/intake form. Do not restrict read-only browsing or change public landing aesthetic.
- On restricted CTA, open current login/register experience with safe intended route/action context. Preserve selected products and non-sensitive draft fields as appropriate through login, signup/OTP and browser back. Clear sensitive session-specific draft data on signout/account switch. No credentials/UTR/phone/email in URL or local persistent draft. Use server allowlisted return routes, not arbitrary URLs.
- For template checkout, authenticated flow continues inside Client Space Template Orders/cart/checkout (Module 07); keep old URLs as safe authorized handoffs if necessary. Do not create invoice pre-login. After login revalidate product availability and price server-side; explain changes before confirming checkout.
- Project/start and booking forms: redirect to or retain a protected form in the client workspace, prefill verified profile, and submit only after explicit confirmation. Existing intake source/history, pause settings, lead CRM and meeting linkage remain. Module 09 builds embedded booking. Do not create a duplicate lead or booking when login completes or user retries.
- Enforce server API auth and ownership on `/api/intake` as well as billing; verify no anonymous RPC/direct write bypass. Bind submitted identity to verified session rather than trusting arbitrary email; allow legitimate contact information only within authorized policy. Preserve public read endpoints and existing rate limits/idempotency.

## UI mandate
Retain current landing sections, hero, cinematic motion, navigation, pricing cards, market cards and original forms. Change CTA behavior, auth prompt and return handling only. Keep existing error/loading states; no unsolicited UI rebuild.

## Acceptance
Guest browsing stays 200 for published routes; guest POST intake/checkout denied without record creation. Direct API/URL bypass tests; login + OTP returns to intended permitted action, malicious return URLs rejected; cart survives auth, changed product price requires review. Verified client can submit exactly once; founder access and existing lead/booking processing regressions pass. Mobile back and refresh retain legitimate drafts.

**Deliver:** route/action access matrix, handoff implementation, tests and migration/owner SQL only if authorization requires changes.
