# Module 09 — owner SQL instructions

Prepared 17 December 2026. **No hosted SQL has been executed by the agent.** Module 08 file 30 metadata passed according to the owner's result; file 29 is inferred applied. Do not repeat earlier migrations or clean/backfill existing records.

## SQL Editor order

1. In the existing Northfield Supabase project, open **SQL Editor → New query** using the normal project-owner database role.
2. Paste the **complete contents** of [31-meeting-invitations.sql](31-meeting-invitations.sql), from `begin` through `commit`, and Run once. This is the exact copy of `frontend/supabase/migrations/20261216150000_meeting_invitations.sql`.
3. Expected result: **Success. No rows returned.** This installs the schema/functions, not a meeting, account, calendar event or test fixture. If any statement fails, stop and return the full error. The transaction should roll back; do not delete historical meetings to force it through or run selected fragments.
4. Only after file 31 succeeds, open another query, paste [32-meeting-invitations-validation.sql](32-meeting-invitations-validation.sql), and Run. This is read-only. Return its complete JSON result before hosted acceptance is claimed.

Dependencies are the installed intake, meetings, identity/scope, notification and local-founder boundary migrations, including approved Modules 01–08 through files 29/30. Original RPC signatures and the existing booking trigger are retained. This is a one-time migration; don't replay file 31 after success.

## Expected file 32 result

| Field | Expected |
|---|---|
| invitation_columns | 10 |
| private_tables_rls | 3 |
| direct_private_access, private_execution | 0 |
| anonymous_action, anonymous_workspace | false |
| authenticated_action, authenticated_workspace | true |
| overlap_constraint, party_constraint, project_scope_fk | true |
| booking_capture_trigger | `O` (enabled) |
| schedule_lock, local_adapter | true |
| confirmed_overlaps, invalid_participants, cross_org_projects, unaccepted_confirmations | 0 |
| notification_kinds | 4 |
| functions | meeting_action and meeting_workspace, security_definer true, configuration `search_path=""` |
| legacy_meetings | Existing count, informational; retained without backfill |
| invitations | Usually 0 immediately after migration; increases through ordinary signed-in invitations |

The confirmed-interval exclusion constraint will refuse installation if historical confirmed meetings already overlap. No automatic cleanup is included. Return that error for a reviewable forward fix. File 32 exposes counts/configuration only, not emails, agendas, private notes or Meet links.

## Resulting behaviour and safety

Client **Book a call** opens inside Meetings, prefilling verified identity and resolving workspace on the server. Founder **Invite client** selects a trusted workspace/client. Both create one pending canonical meeting, linked intake/actor, history, operation and outbox event in one transaction. No arbitrary recipient email is accepted. Personal clients may request a call without an organisation; they cannot attach unrelated projects. Founder-to-client invites require a verified eligible client in the selected primary/sole workspace.

Only the required participant can accept/decline; either actual participant can propose a time or cancel with a reason. Founders retain MFA-protected moderation. Acceptance alone leaves the meeting requested. A founder separately confirms the exact accepted time with a valid manually created Google Meet link. Proposals keep the current confirmed schedule until accepted and separately rescheduled. Declining an initial invitation closes it; declining a proposed reschedule retains the current confirmed schedule. Cancelled meetings lose their join link. Completion retains the existing after-start rule.

New proposals use future, whole-minute UTC instants with IST display and 15–120 minute durations. The form offers 15/30/45/60/90/120 minutes. The existing studio-wide schedule lock plus a database interval exclusion constraint prevent confirmed overlaps; adjacent intervals are allowed. Five new invitations per actor per minute, 24,000-byte JSON requests, title 3–160, agenda up to 4,000 and change/cancel reason 3–1,000 retain bounded input. Revisions and exact request-key retries protect stale/duplicate actions.

New meetings bind Auth UUIDs and use current verified email for notification eligibility. Historical verified-email meetings remain on their original path. Private notes stay founder-only; unpublished shared notes and pending join links are absent from client responses. Current participant, invitation-version and schedule-version checks suppress stale queued messages. Existing leased outbox/idempotency/transport and other module actions remain in place. No SMTP/provider setting, calendar provisioning, cloud job, bucket, payment term or accepted record is changed.

## Hosted acceptance and recovery

After matching metadata and deploying the corresponding application through the owner's normal release process, verify ordinary signed-in client → founder and founder → client requests, response/proposal, separate confirmation, notes publication and cancellation with authorised participants. Real test emails or synthetic hosted data require the owner's explicit approval first; none were sent/created during implementation. Metadata does not prove SMTP delivery, production MFA, deployed cookies or independent PostgreSQL-session concurrency.

If a later issue appears, preserve records and return the precise error/metadata. Prefer a reviewed additive forward migration. Do not drop tables, reverse accepted history, replay old migrations or automatically restore private wrappers/grants. Application rollback alone cannot remove the new UUID/acceptance safeguards safely; review database and application compatibility together.
