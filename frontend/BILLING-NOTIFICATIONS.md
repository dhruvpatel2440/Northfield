# Billing and purchase notifications

Implemented from development-prompts/modules/06-billing-and-upi.md, 07-market-and-library.md and 09-communications-and-meetings.md. Client Space and Founder Console retain their existing themes.

## Events and recipients

| Event | When it is queued | Recipient and destination |
| --- | --- | --- |
| Invoice issued | New authoritative invoice committed | Verified market buyer or current project organisation owners; authenticated invoice link |
| Payment evidence submitted | New evidence attempt changes invoice to submitted | Verified founders; Founder Console billing |
| Payment approved | Restricted reconciliation creates fulfillment and changes invoice to verified | Verified buyer or current organisation owners; authenticated payment status |
| Payment evidence rejected | A submitted attempt is rejected | Verified buyer or current organisation owners; status/review instructions |
| Template purchase | Verified market invoice has fulfillment and every purchased entitlement | Verified buyer only; authenticated My Library |

Invoice mail explicitly does not confirm payment. Evidence submission never grants access. Purchase mail follows the committed payment approval and entitlement creation; email itself grants no access. Current product prices, sale readiness settings, merchant details and workspace themes are unchanged.

Project billing remains in Client Space Billing. Template invoices remain in My Orders, and template access remains in My Library. Founders can inspect all delivery states, search invoice numbers, and use the existing safe retry workflow in Communications.

## Persistence and security

- Applied migration: `supabase/migrations/20261213144636_billing_notifications.sql`. Private triggers enqueue events in the same transaction as invoice/attempt/approval changes. No browser endpoint accepts arbitrary recipients, invoice totals or delivery URLs for these emails.
- The shared outbox stores a minimal frozen snapshot: invoice ID/number, INR total, due date, type and item titles. It excludes bank references, payment evidence, merchant configuration, private terms and Canva delivery URLs. Email HTML escapes item titles; server validation rejects malformed references, invalid totals and currencies.
- Deterministic event/recipient/template keys prevent duplicate mail on repeated checkout, evidence submission and approval. Rejected/retried attempts have separate event identities. New legacy `payment_verified` outbox rows are marked forwarded to the shared queue; migration does not replay historical financial messages.
- Eligibility is checked again before sending or retrying: verified email, current owner/buyer/founder access, invoice state, attempt state, fulfillment and active entitlement sources. Superseded, expired, refunded or access-revoked events are suppressed as appropriate. An accepted/delivered message is never blindly resent.
- Existing service-only dispatch, leases, retry limits, uncertain-delivery handling, Brevo idempotency, reconciliation and authenticated webhooks remain in place. Local delivery remains restricted to the two previously approved test inboxes. App mutations commit independently of Brevo availability.
- Direct project invoice links now work without preselecting an organisation. The RPC still independently checks buyer/owner access before returning an invoice, attempts or refunds. Guessing an invoice ID never grants access.
- Checkout refresh and transient refresh errors retain the mounted evidence form, unsent reference and confirmation checkbox. Actual permission failures still remove protected data. Verified project invoices no longer claim that template packs were purchased.

## Verification — 13 December 2026

- All 131 tests passed with `npm run test -- --maxWorkers=2`; typecheck, lint and production build passed. An earlier unrestricted parallel test/build run exhausted test hook timing; a complete run with two workers passed without increasing hook timeouts.
- Added database tests for deterministic events, authoritative INR totals, founder MFA, buyer isolation, owner-only recipients, emailed project invoice access, rejected/resubmitted attempts, refund/access suppression, private queue grants and rollback of credit/access/mail when fulfillment fails.
- Real Supabase + local HTTP flow used a hidden, clearly labelled synthetic template and the two authorized accounts. Buyer approval was denied; founder approval and retry created exactly one fulfillment and entitlement. Brevo and the database delivery tracker confirmed invoice, evidence-review, payment-approval and template-purchase delivery, one attempt per message. No actual bank transfer or public sale occurred.
- Browser checks covered Founder Billing, Client Billing, My Orders, invoice status, My Library and notification history at 390, 768 and 1440 pixels, with no horizontal overflow. All five email layouts were checked at the same widths.
- A synthetic pending-invoice browser response verified that refreshing and a transient 503 preserve an unsent reference and checkbox; no payment evidence was submitted by that check.
- Temporary product, invoice, order, payment, entitlement and notification fixtures and local test sessions were removed afterward. Existing accounts, memberships, real invoices, prices and products were preserved.

See [Supabase triggers](https://supabase.com/docs/guides/database/postgres/triggers) and [Brevo transactional email](https://developers.brevo.com/docs/send-a-transactional-email) for the provider interfaces used by the existing queue.
