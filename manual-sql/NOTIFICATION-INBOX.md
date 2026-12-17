# Module 10 — owner SQL and notification coverage

Prepared 17 December 2026. The owner runs all hosted SQL. No agent-run remote query, migration, dispatcher or cloud configuration was used.

## Exact SQL Editor sequence

Dependencies: the existing event/outbox, intake, project, billing, care, design, file and guarded local-founder migrations, including approved Modules 01–09 through **31/32**. The owner's Module 09 metadata passed, with two legacy meetings retained. Do not replay earlier migrations.

1. Open the **existing Northfield Supabase project → SQL Editor → New query** under the normal project-owner database role.
2. Paste the complete contents of [33-notification-inbox.sql](33-notification-inbox.sql), including `begin`/`commit`, and Run **once**. It matches canonical `frontend/supabase/migrations/20261217100000_notification_inbox.sql`.
3. Expected: **Success. No rows returned.** It adds the inbox/guards/capture hooks and extends the already guarded local-only founder adapter. It creates no accounts, meetings, invoices, test records, emails or jobs. On failure, stop and return the full error; do not run fragments or delete historical records.
4. After file 33 succeeds, paste [34-notification-inbox-validation.sql](34-notification-inbox-validation.sql) into a new query and Run. It is read-only and returns one JSON object. Return the complete result before hosted installation is claimed.

| File 34 field | Expected |
|---|---|
| inbox_rls, recipient_unique, local_adapter | true |
| inbox_indexes | 4 |
| capture_triggers | 7 |
| direct_private_access, direct_sequence_access, private_execution | 0 |
| anonymous_inbox, service_direct_inbox | false |
| authenticated_inbox | true |
| anonymous_mail_service, authenticated_mail_service | false |
| service_mail_service | true, unchanged |
| duplicate_recipients, invalid_read_times, orphan_recipients | 0 |
| function | notification_inbox, security_definer true, configuration `search_path=""` |
| inbox_rows | Usually 0 immediately after installation; future ordinary events add records |
| existing_mail_events | Existing count, informational; no historical replay/backfill |

Validation contains configuration and aggregate counts, not recipients, titles, payment evidence or private content. SQL Editor execution does not register a Supabase CLI migration-history entry automatically; do not subsequently replay the same canonical migration through CLI.

## Event and recipient matrix

All entries are future events after activation. Existing email producer/recipient decisions remain authoritative for bridged events. Each canonical mail event plus recipient produces one inbox item regardless of mail template version, queue state, retries, provider outcome or later outbox updates. Supplementary events below write only to the inbox and send no new email.

| Event | Source | Intended inbox recipient / current target guard |
|---|---|---|
| Verified client workspace onboarding | New account_workspaces mapping | Verified founders other than the client; founder MFA required to read |
| Shared project update | Existing project_update event/outbox | Its selected verified members; project must remain shared in the resolved workspace |
| Project feedback / approval | Existing feedback / approval | Selected founders; founder MFA |
| Shared deliverable | Existing deliverable event/outbox | Selected verified project members; ready, shared, non-purged file and published project |
| Other project file sharing / client reference upload | Ready/publication transition on project_files | Shared studio file → verified workspace members other than uploader; client reference → verified founders other than uploader. Unpublished studio files create no client item |
| Design request, scope, quote, acceptance/payment updates, draft, revision, approval, delivery/closure | Existing design history → design_founder/design_client event/outbox | Existing directional recipient decision: client action → founders, studio action → eligible members. Own actor excluded. Current published project/workspace required for client read |
| Booking/invitation, response, confirmation, reschedule/change, cancellation/shared summary | Existing meeting event/outbox | Existing intended participant/studio recipient; new meetings use client UUID, legacy meetings retain verified-email linkage. Founder items require current founder role/MFA |
| Invoice, payment approved/rejected | Existing billing event/outbox | Buyer for market; existing current owner rules for organisation billing. Buyer items do not become visible to other members |
| Submitted payment evidence | Existing payment_submitted event/outbox | Selected founders, no proof/reference/body included |
| Template entitlement unlocked | Existing template_purchase event/outbox | Intended buyer, current buyer-scoped invoice guard |
| Refund recorded | New billing_refunds row | Original buyer or eligible organisation owners under existing invoice visibility; no bank reference/reason is copied |
| Care term activation/renewal or cancellation | New subscription_history payment_activated/cancel/cancellation_effective | Verified current workspace owners other than actor; current owner/primary-workspace guard |
| Care reminder/grace/expiry | Existing subscription event/outbox | Existing selected verified owners; current owner/primary-workspace guard |
| Support opened | New space_tickets row | Verified founders other than actor |
| Support reply | New comment | Client reply → verified founders; founder reply → verified workspace members; actor excluded |
| Support status change | Actual status transition | Verified founders and verified workspace members, actor excluded; current workspace/ticket access required |

The matrix describes events emitted by the installed domain engines. It does not invent private-note events, fabricate payments, notify all clients of studio activity or add a new email template/provider integration. Repeated support status transitions have distinct event keys; ordinary domain request retries remain deduplicated by the existing mutation engine.

## Reading, history and access

The new center appears in both workspace section menus and the header bell. Founder **Email management** remains a separate queue/delivery/retry screen with its existing behavior. Inbox read state never changes provider accepted/delivered state, retry limits or notification eligibility.

Lists are server-filtered by recipient, workspace mode, current record access, category, read state and literal title search (120 characters). Default page size is 20; RPC/API cap is 50. Paging uses descending identity positions and an upper watermark returned as a decimal string. Newer arrivals are excluded while moving through that snapshot. This is bounded keyset navigation, not a long-lived PostgreSQL MVCC snapshot: read-state or authorisation changes can legitimately change which records match. A transaction that reserved a sequence value before a snapshot and commits later is also not an immutable exported snapshot. Refresh restarts paging while keeping filter drafts.

Unread count covers all currently accessible items in that recipient/mode. Mark-one is idempotent. Mark-all covers that same accessible inbox across categories through the page's upper watermark; later arrivals stay unread. Read mutations cannot accept another recipient or choose a service queue action.

Opening an item resolves its safe target on the server, marks only that recipient's item read, then navigates within the workspace to `?tab=…&notice=<inbox UUID>`. The target panel resolves again on arrival and shows the authorised record's current title/status/ID above its existing workspace tools. Neither target paths nor URLs are stored from browser input. Deleted/unshared/revoked records return an unavailable message. Clients do not receive private notes, agendas, evidence, delivery URLs, file keys, support bodies, design history bodies or raw event details in inbox JSON.

No historical inbox backfill is performed: old email delivery is not treated as unread in-app activity, and no old messages are resent. Future verified founders/members do not automatically receive previous recipients' items. Removing access hides inaccessible items and excludes them from counts; read history is retained privately. An email failure does not remove its inbox item.

## Deployment acceptance and forward fixes

After matching owner metadata, deploy the corresponding application through the owner's normal process. Verify ordinary signed-in founder/client centers, count, filters, paging, read state and record navigation using authorised records. Real test email, hosted synthetic accounts/payments/data or provider configuration still require explicit owner authorisation. Local tests and metadata do not prove deployed sessions, real provider delivery or independent PostgreSQL-session races.

If file 33 fails, its transaction rolls back; return the error for a reviewed fix. If an issue appears after success, preserve inbox/read/domain history and use a reviewed additive forward migration. Do not drop the inbox, replay earlier migrations, restore broad grants or change existing email transport policies automatically. Module 11 is separate and has not begun.
