# Module 06 · Billing, subscriptions and manual UPI

> Implement manual merchant UPI across service plans, scoped projects/design work and Market orders. Use [shared platform contracts](../platform-contracts.md), Modules 02–05 and the commerce hooks in Module 07. Blueprint pp. 10, 12–13, 15–18. Verify live transactions only in an authorized environment with confirmed merchant details.

## Invoice and submission

1. Create invoices from current authorized plan/product/quote data on the server. Freeze plan/term or order/cart items, setup/recurring lines, quote/version, currency, amount in paise, dates, applicable approved policy version and a unique internal reference and invoice number. Never price a purchase from the user's payload. Restrict order invoices to their buyer and contract invoices to the authorized organization. Handle stale selections by presenting the current canonical total for review.
2. Render recipient, amount, reference, due/expiry dates and status next to a bank-approved merchant QR. Include a same-device UPI intent only if supported by the merchant bank, plus accessible copy controls and manual instructions. Make desktop scan and phone-only payment flows usable. Require an explicit confirmation of evidence submission. Never use an app return, screenshot, UTR alone or redirect query as verification.
3. Accept a normalized bank reference/UTR and optional private receipt. Create a separate evidence attempt with its own timestamp and status, and make controlled retries possible after rejection. Handle duplicate submissions consistently and prevent a failed claim from permanently reserving an unrelated real bank credit. Keep private evidence access scoped and audited.

## Reconciliation and fulfillment

- Use invoice states such as `pending`, `submitted`, `verified`, `rejected`, `expired`, `partially_refunded` and `refunded`. Preserve payment attempts and stage changes as events. Rejected or intentionally expired invoices have a documented next step. Late transfers route to founder reconciliation instead of automatic activation.
- Show the founder expected versus observed merchant account, credited amount, currency, date and normalized unique bank credit identity. Require independent confirmation from the actual merchant account and a short reason for rejection or exceptions. Reject matches already credited elsewhere. Display only customer-safe status and follow-up instructions in Space/Orders and email.
- In one restricted Postgres transaction verify the admin, lock/re-read the payable record, check current status, amount and recipient, bind the unique credit, record verifier/time and mark the invoice paid. Fulfill exactly once with a unique fulfillment record for the invoice. A service invoice activates or extends its authorized subscription period, a product invoice settles its order and upserts entitlement sources, and a design/project invoice records the matching payment milestone. Write audit and idempotent outbox events in the same transaction. Mixed or unclassified invoices require an explicit fulfillment design before being issued. Return the canonical result when the same credit is confirmed again for that invoice; conflicting approvals fail safely. No application-level sequence of uncoordinated writes.
- Separate physical refunds/credits from invoice edits. Record externally executed and reconciled refunds with amount, reason, time, admin and reference, preserving original credit and invoice snapshots. Lock and cap cumulative refunds against the matched verified credit. For a full order refund, revoke covered entitlement sources per approved terms and retain access supported by any other valid order. For a partial refund, require an explicit line/quantity allocation and apply the approved access rule. For service refunds, surface any approved service effect as an auditable subscription action. A credit adjustment does not imply bank cash movement.

## Subscription lifecycle

- Persist `pending`, `active`, `grace`, `expired` and `cancelled` plus start, period end, planned cancellation and policy version. For approved policy, define interval math, cutoff, grace, cancellation at period end and whether a late renewal extends a current term or starts a new one. Issue a new invoice and enqueue reminders once per subscription and period. Display notice before applying an expiry-related status; avoid surprise suspension. Keep site hosting changes deliberate, separate and audited.
- The scheduling job is protected and replayable. Use deterministic keys per renewal invoice and reminder interval. Record last successful run, next window and known failures. Keep AutoPay and gateway integration out of the launch flow.

## Acceptance

- Tampered client price, a wrong amount, reused credit, expired invoice, duplicate click and two concurrent verifiers all produce the correct persisted state. Demonstrate a rollback on a failed fulfillment without consuming the credit. Rejected evidence unlocks nothing.
- Service renewal creates one new term and one reminder per configured interval. Simulate partial/full refunds and an alternate still-valid order. Confirm consistent buyer access, invoice history, Console totals and audit events.
- Verify mobile intent or QR instructions, invoice retry paths, accessible status updates and cross-tenant/buyer isolation on payment evidence and billing.
