# Book a call and meeting management

Implemented from development-prompts/modules/09-communications-and-meetings.md. The existing Client Space and Founder Console themes are unchanged.

## Current update — Module 09, 17 December 2026

Implementation/local acceptance is complete. Owner file 32 metadata passed; file 31 is inferred applied. Two legacy meetings are retained and zero invitations is expected. No repeat SQL or cleanup is needed. Deployed signed-in/provider acceptance remains separate and pending. [Complete report](../northfield-updates/MODULE-09-IMPLEMENTATION-REPORT.md) and [owner SQL steps/expected results](../manual-sql/MEETING-INVITATIONS.md). This section supersedes the historical public booking and email-only ownership description below; don't replay historical migrations.

Client Space Book a call opens an embedded retained panel; public authenticated booking handoff opens the same form. Verified profile/primary workspace supply identity; recipient is an existing trusted studio UUID. Founder Invite client selects a trusted primary/sole-workspace verified client. New invitations use participant UUIDs, optional scope-checked project, agenda, future whole-minute IST inputs and 15–120 minute duration. Creation is pending, not a confirmed slot. Only the required participant accepts/declines; either actual participant proposes another time or cancels with reason. Founder moderation remains MFA protected.

Accept the exact proposed window first, then a founder confirms separately with a manually created valid Google Meet URL. Proposed reschedules retain the existing confirmed interval until accepted and separately rescheduled. Initial decline closes an invitation; reschedule decline retains the confirmed window. The existing studio lock plus interval exclusion constraint block confirmed overlaps. Existing management, completion, private notes, explicit shared publication, legacy verified-email bookings and request-change remain supported.

No private notes/unpublished summary/pending Meet link reaches client JSON. Outbox events reuse current transport and suppress stale invitation/schedule versions. No provider/cloud configuration or real test mail was performed. Current local evidence: 342 passing tests/67 files, typecheck/lint/build passed, built-browser two-way flows and 15 zero-overflow responsive checks. See report for limits and evidence. Module 10 is not begun.

## Use

1. Submit `/book` with a preferred date/time and consent. This creates a private hosted intake record and a meeting request in one transaction. A receipt explicitly says the booking is awaiting confirmation; a separate notification alerts the founder.
2. Open `/console?tab=meetings`. Search/filter requests, open **Manage meeting**, choose the confirmed time/duration in IST and paste a real Google Meet URL. Review and confirm. Conflicting confirmed times are rejected.
3. A client signed in with the same verified booking email sees the meeting at `/space?tab=meetings`, including personal accounts without an organisation. They can join confirmed calls, read published summaries and request a different time. Requests leave the confirmed schedule unchanged until the founder acts.
4. Founder actions include reschedule, cancel, complete, private notes and explicitly published client summaries. Completion is allowed after the start time. Cancellation removes the client join link. History preserves scheduling changes; private notes never enter client responses or email.

Bookings are studio-managed requests, not a live availability calendar. Google Calendar integration remains deferred: founders create their own Google Meet link. UTC is stored in the database; all scheduling fields and emails explicitly use Asia/Kolkata. Meeting access follows the verified booker, independently of organisation selection; booking does not grant project or organisation access.

## Database and email

- Applied migration: `supabase/migrations/20261213141511_meetings.sql`. Private RLS tables have no browser read/write grants. Scoped `meeting_workspace` and `meeting_action` RPCs independently verify email, participants and founder MFA. Local founder bypass uses the existing guarded local adapter; production still requires MFA.
- Writes use optimistic revisions, an idempotency key, transactional history and a studio scheduling lock to prevent overlapping confirmations. Retrying an identical request returns its original result; changed payloads with reused keys conflict.
- Extended the existing leased Brevo outbox for request receipt, founder request, confirmation, reschedule, cancellation and client change requests. Queue creation and meeting changes commit together; sender downtime cannot undo a saved booking. Local delivery stays restricted to the two previously approved inboxes. Provider acceptance and delivery remain distinct.
- Outbox metadata excludes private notes, feedback text and meeting URLs. A validated Google Meet URL is loaded only into the outgoing confirmation/reschedule job for the intended recipient. Stale queued schedule emails are cancelled when a newer schedule supersedes them. Published notes remain inside the authenticated workspace.
- Local intake now uses hosted Supabase (`NORTHFIELD_LOCAL_INTAKE=0`) so public forms and workspaces read the same database. Existing local PGlite files are preserved. Production still needs its own approved origin, secrets, verified sender and notification delivery mode. The Node notification worker runs while the app server is running.

## Draft preservation

Visited workspace tabs stay mounted in session memory. Ordinary background refreshes and saves update records in place, retaining unrelated drafts, filters and native file selections. Stable record keys prevent edits from remounting their surrounding forms. Transient request errors preserve existing views; confirmed authentication/permission failures remove protected views. Explicit organisation changes, logout and leaving/reloading the workspace still clear its session state.

Drafts are not silently applied to newer project/meeting revisions: review is required. Submitted composition forms clear after successful saves; approval checkboxes reset when the reviewed project revision changes.

## Verification, 13 December 2026

- Automated schema/API/UI checks cover participant isolation, founder MFA, private/shared notes, idempotency, stale edits, overlapping slots, old-email suppression, valid Meet links, IST conversion and file/draft retention.
- Real public `/api/intake` → Founder Console → Client Space → confirmation → client change request → reschedule → cancellation tested against Supabase with the two authorized accounts. No passwords, account roles or existing memberships changed.
- Brevo reported delivery of the booking receipt, founder request, confirmation, client change request, reschedule and cancellation. Client join-link removal verified separately.
- Real browser checks at 390, 768 and 1440 pixels showed no horizontal overflow. Client and founder tab navigation retained unsent drafts without a document reload. Temporary booking fixtures and local test sessions were cleaned up after testing.

The database advisor flags authenticated security-definer RPCs because they are intentionally exposed; their explicit identity/MFA/participant checks and absence of direct table grants are tested. Existing leaked-password protection and public catalogue advisories are unrelated to this migration.

