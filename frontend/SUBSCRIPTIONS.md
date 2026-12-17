# Care plans and manual renewals

## Module 06 update — 16 December 2026

The update-pack Module 06 extends the implementation described below with versioned founder plan management, dynamic public/client catalogs, frozen owner self-purchase, recipient-bound private offers, paid-through countdown and server-enforced care capabilities. Existing billing, calendar renewals, reconciliation, cancellation and notification paths remain authoritative. Both feature/grace and duration/transition policies were explicitly approved by the owner.

New paid care requests stop at paid-through; seven-day grace is payment recovery only. Ordinary tools, independent packs, historical invoices and delivered files remain accessible. Historical accepted scope is retained without inventing feature snapshots. A closed agreement can now be replaced by a fresh accepted published purchase or founder offer; one open agreement per organisation remains enforced.

[Complete implementation/validation report](../northfield-updates/MODULE-06-IMPLEMENTATION-REPORT.md). [Approved feature matrix, manual files 25/26, dependencies and expected results](../manual-sql/PLANS-SUBSCRIPTIONS.md). Local acceptance and owner-reported file 26 SQL metadata passed; no repeat SQL or historical backfill is needed. Hosted workflow acceptance remains pending. The older instructions below describe the preserved original flow and are superseded where this update explicitly extends it. Module 07 has not begun.

Implemented from development-prompts/modules/06-billing-and-upi.md and 09-communications-and-meetings.md. Client Space and Founder Console keep their existing themes.

## Use

1. Open `/console?tab=subscriptions`, choose the client organisation, Starter/Growth/Premium and monthly/yearly billing, then review the offer. Existing public prices are seeded in a private server-side plan catalogue: ₹499/₹999/₹1,999 monthly, ₹4,990/₹9,990/₹19,990 yearly. Website setup remains a separate project quote.
2. The organisation owner opens `/space?tab=subscription`, reviews the frozen price, policy and cancellation terms, and accepts. Acceptance creates an invoice; it does not activate care or debit any account.
3. The owner opens the authenticated invoice and submits payment evidence. The founder independently reconciles the merchant bank credit in Payment verification. Approval commits the credit, fulfillment and paid care term together. A failed activation rolls everything back.
4. Seven days before the paid-through date, the scheduler creates one renewal invoice and queues the first reminder. A further reminder is eligible within three days. At the due time the plan enters grace; after seven days it expires. Current grace/expiry notices replace obsolete queued notices. Website hosting is never automatically disabled.
5. Clients or the founder can open/reissue an expired unpaid renewal invoice, cancel future renewals at the paid-through date, or resume before that date. Submitted evidence must be reconciled or rejected before cancellation. A closed plan needs a new founder offer and owner acceptance.

Only organisation owners can view/manage financial plan records. Ordinary members and unrelated accounts have no plan/billing access. Founders need their existing assignment and MFA, with the existing explicit local-only MFA exception unchanged.

## Term policy shown before acceptance

- No automatic debit. Every term uses a manual invoice and independent payment approval.
- Monthly/yearly arithmetic uses Asia/Kolkata and preserves the original billing day where possible: 31 January becomes the last day of February; a 29 February anchor returns in leap years.
- First activation starts on approval. Early payment extends from the paid-through date. Payment within grace maintains continuity from that date. Payment after grace starts a new calendar term on approval.
- One open care plan per organisation and one current invoice per term. Reissuing an expired unpaid invoice preserves it as superseded history. Superseded invoices cannot activate care.
- Cancellation stops future invoices/reminders and takes effect at the paid-through date; it does not shorten paid service. Before its effective date, the owner/founder can resume under the same accepted terms.
- Refunds remain independently reconciled financial records. They do not silently shorten a paid care term; any care-term change is reviewed separately with the studio.

## Backend and scheduling

Applied migrations:

- `supabase/migrations/20261213151043_subscriptions.sql`: private catalogue, subscriptions, renewal cycles, accepted policies, history, idempotency records, scheduler state, scoped RPCs, billing integration and reminders.
- `supabase/migrations/20261213151150_subscription_scheduler.sql`: installs Supabase `pg_cron` and the `northfield-subscription-lifecycle` job every five minutes.
- `supabase/migrations/20261213151539_subscription_scheduler_safety.sql`: explicit singleton row conditions for Supabase's safe-update enforcement. This was caught and verified through the real HTTP/RPC path.

The database job uses the service-only lifecycle function without moving Brevo credentials into Supabase. A local/server worker also checks every minute while the app runs; a shared transaction lock and deterministic keys make overlapping runs safe. The scheduler processes bounded batches fairly by last-checked time. Its status, last successful run and manual retry are visible in Founder Console. Job run history remains in Supabase Cron.

Renewal invoices and reminder events persist even while the local site is closed. Brevo transmission still requires the existing server mail dispatcher to run. Local delivery remains limited to the two approved test inboxes. Production needs its configured origin, sender, delivery mode and a running mail dispatcher.

Billing writes and the subscription lifecycle use the same lock order. SQL independently enforces verified identity, owner/founder access, MFA, optimistic revisions, exact plan prices, duplicate request protection and one-time term fulfillment. The existing refund cap is preserved. No direct browser grants exist on subscription or queue tables.

Reminder eligibility is rechecked before dispatch: current verified owner, same current term, unpaid/non-superseded invoice, no pending cancellation and an applicable reminder window. Paid, cancelled, superseded and outdated reminders are suppressed. Emails include plan/renewal dates in IST and authenticated links, with the existing Northfield styling. Bank references, evidence and credentials stay out of email.

## Verification — 13 December 2026

- All 143 automated tests passed. Coverage includes founder MFA, owner consent, client isolation, authoritative prices, month ends/leap years, first activation, early/grace/late payments, stale edits, duplicate approval, invoice replacement, rollback for superseded invoices, cancellation, private grants and reminder metadata/deduplication. Typecheck, lint and production build passed.
- Real Supabase/local HTTP tests used a temporary organisation linked to an approved verified client. Offer, acceptance, initial payment approval, one renewal invoice, early renewal, cancellation and resume worked across both workspaces. Duplicate approvals returned the original result without extending the term again.
- The client could not access founder endpoints or approve payments. No real bank transfer occurred; temporary plan/invoice records were explicitly labelled synthetic. Existing prices, merchant configuration, accounts and existing memberships were unchanged.
- Brevo confirmed real renewal reminder delivery. The database Cron job completed a scheduled run successfully; the app's protected renewal-check endpoint and direct service RPC also succeeded after the safe-update fix.
- Client/founder screens and all three reminder email layouts passed overflow checks at 390, 768 and 1440 pixels. Client confirmation remained selected during refresh and workspace tab navigation.
- Cleanup checkpoint: temporary test-session sign-out was recorded, but removal of the temporary organisation, membership, care terms, invoices, payment fixtures and notification rows was not confirmed before interruption. Do not treat cleanup as complete. Follow `../manual-sql/01-handoff-verification.sql` and wait for the owner's result before preparing a narrowly scoped cleanup. The local fixture/session file and browser script also require disposal after the checkpoint is resolved.

Provider references: [Supabase Cron](https://supabase.com/docs/guides/cron), [Cron installation](https://supabase.com/docs/guides/cron/install).


## Cleanup confirmation — 15 December 2026

The owner executed the guarded manual cleanup and reported zero remaining fixture organisations, subscriptions and invoices. This resolves the earlier interrupted cleanup checkpoint. Two obsolete local session-bearing QA files were removed; existing users and environment configuration were preserved. Current scheduler configuration/run-history verification remains pending the owner's file 02 result. No further remote mutations were performed by the agent.

The owner subsequently supplied file 02: the lifecycle job is active every five minutes and all five reported runs (09:55–10:15 IST, 15 December 2026) succeeded. Manual database verification and cleanup are complete. This supersedes the pending scheduler sentence above; local runtime/dispatcher availability remains separate.
