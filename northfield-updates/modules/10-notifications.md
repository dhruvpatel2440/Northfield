# Module 10 — Categorized founder and client in-app notifications

**Dependencies:** 05–09. Implement with master and shared contracts.

## Current foundation
`components/app/ProjectNotifications.tsx`, `lib/notifications.server.ts`, `notification-email.ts`, existing notification outbox/eligibility/fairness and billing notification migrations, `routes/console.tsx`, `LiveClientSpace.tsx`. Founder Email Management currently includes bounded email queue history, delivery state and retry controls. Do not replace the email system or conflate delivery with in-app reading.

## Required behavior
- Add dedicated notification center for Founder Console and Client Space using current nav/header patterns. Show all relevant notifications via server-side bounded pagination, not just latest 100 or an unbounded fetch. Include unread count, mark one/all read (scoped), filters for category and read state, search and direct safe link to affected authorized record. Empty/error/retry states consistent with current design. No need to add real-time transport unless required; use existing refresh patterns with optional safe polling.
- Capture meaningful events: registration/onboarding (founder), project update/feedback/approval, design request/scope/quote/payment/draft/revision/delivery, meeting invitation/confirmation/change/cancel, invoice/payment submission/approval/rejection/refund, template entitlement, subscription activation/renewal/grace/expiry, support and file sharing as applicable. Map event to intended recipient and visibility. Do not notify every client about studio-wide activity; founder only receives relevant studio events. Never disclose private notes, evidence or internal data in client notification content.
- Use current palette and status tokens: green verified/success, lavender design/revisions, blue meeting (scoped compatible accent if needed), amber pending/expiry, coral failure/rejected, neutral general. Add icon/text so color isn't the only cue. Keep current theme and no global token changes.
- Persist a recipient-scoped in-app record in same transaction as domain event where possible, stable unique event+recipient key and read_at timestamp. Preserve existing mail outbox deduplication, retry budget, recipient eligibility and separate accepted/delivered states. If mail fails, in-app notification still exists. For historical events backfill only if authorized and safe; do not invent or resend old email. State history coverage honestly.
- Notification click validates safe route/record and current access; if deleted/archived/no longer shared show appropriate unavailable message. Read/unread mutation cannot touch another recipient. Founder email management remains unchanged except necessary integration.

## DB/API
Reuse existing event/outbox records as source, add recipient-specific inbox/read tracking and bounded query with cursor/indexes only as necessary. Extend existing `/api/notifications` carefully or separate inbox endpoint so founder mail management retains its behavior. RLS/internal actor checks and narrow RPC grants; never expose service-only queue controls to clients. Prepare owner migration/validation; no live mail dispatch.

## Acceptance
Event in each domain generates correct notifications once for authorized recipients; rollback creates none. A can't list/read B's inbox; founder without MFA cannot access privileged email actions. Mark read/all idempotent, counts correct, filters/pagination stable with concurrent events, link targets correct. Email delayed/failure does not erase in-app item. Existing mail retry/delivery tests pass. Responsive notification UI matches current theme.

**Deliver:** event/recipient matrix, tests, migration and screenshots; note any historical backfill limitation.
