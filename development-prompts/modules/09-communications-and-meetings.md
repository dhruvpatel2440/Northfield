# Module 09 · Brevo, notifications and meetings

> Implement real communication and booking follow-through using [shared platform contracts](../platform-contracts.md), Modules 02–06 and Market/Design events from 07–08. Blueprint pp. 7, 11–12, 15–18.

## Brevo and outbox

- Configure verified Brevo SMTP for Supabase Auth invites, verification and reset mail. Set explicit callback allowlists per environment. Configure the sender/domain and SPF/DKIM/DMARC as applicable. Route local and staging mail to a controlled sink/allowlist; each message points back to the same environment. Never commit mail credentials.
- Send app messages through Brevo transactional REST from a trusted dispatcher. Use localized date/time, INR and minimal recipient data. Define versioned templates for lead receipt/founder alert, invitation welcome where needed, booking request/confirmation/reschedule/cancellation, invoice issued/due, renewal/grace, payment approved/rejected, project or milestone update, design review/delivery and pack unlocked. Payment and pack emails link to authenticated screens. Deduplicate against Supabase's Auth mail where one invite already carries the secure link.
- Use transactional outbox rows keyed by domain event, recipient and template, with claim/lease, capped retries/backoff, provider ID, last error and a safe Console retry workflow. Handle ambiguous timeout separately from confirmed failure. Use provider-supported idempotency or reconciliation before resending when delivery is uncertain. Verify callbacks through the provider's documented authentication and event ID dedupe. Normalize status and avoid letting out-of-order events regress it. Keep app mutation success independent of sender uptime.
- Keep only needed metadata and opt-in preferences. Store useful communication history with visibility scope, time and delivery status, without ingesting a mailbox or retaining credentials and private links. Keep marketing consent/unsubscribe separate from necessary transactional mail. Quota monitoring should match the actual Brevo plan.

## Meetings

- Convert public availability requests into founder-managed meetings. Record participants, start/end in UTC, originating or display time zone (default Asia/Kolkata), agenda, status and related org/lead/project. Founder manually adds a valid Google Meet URL when confirming; only authorized participants see it. Public prospects receive their meeting details by transactional email. Use actions for confirm, reschedule, cancel and complete, preserving history.
- Separate private notes from approved client-visible summaries and action items. A client can see shared past notes, upcoming meetings and relevant project reminders in Space. Capture consent before recording or distributing sensitive meeting content. Calendar/API integration stays deferred.

## Acceptance

- Close the Module 02 email checks end to end with an authorized test address. Test Auth invite and reset, lead receipt, requested-to-confirmed meeting, rescheduling across time zones, renewal, payment outcome, design review and delivery to authenticated Library. Use synthetic people and amounts.
- Simulate transport outage, duplicate webhook and retry. The underlying lead/invoice remains committed and dispatcher state is useful to the founder without duplicate grant, duplicate scheduled event or leaked metadata.
- Verify notes and Meet links against unauthorized roles and test booking input and reading date/time on all target device classes.

[Brevo SMTP for Supabase](https://developers.brevo.com/docs/supabase-smtp-integration) · [Brevo plan information](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans)
