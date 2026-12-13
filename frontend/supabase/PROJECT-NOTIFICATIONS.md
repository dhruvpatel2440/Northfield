# Brevo project notifications

Implemented the project-notification portion of Module 09. Both workspace themes and existing Auth OTP emails are unchanged. New app emails use the Northfield cream, olive and lime palette, serif/sans typography, a mobile-friendly table layout and plain-text alternatives.

## Events and recipients

| Event | Recipient | Workspace link |
| --- | --- | --- |
| Explicitly shared project update | Verified members of that client organisation | Client Space → Projects |
| Client feedback | Verified founder admins | Founder Console → Projects |
| Owner approval of a revision | Verified founder admins | Founder Console → Projects |
| Explicitly shared studio deliverable | Verified members of that client organisation | Client Space → Files |

The actor does not receive their own notification. Private notes, private deliverable uploads and client asset uploads do not send these emails. Existing records are not backfilled. Notification content includes only project title, revision, event time and a fixed authenticated-workspace link—not feedback text, attachments, file URLs, passwords or download tokens. The email tells the recipient which project to choose after signing in.

## Queue and delivery tracking

Database triggers insert the event and recipient outbox rows in the same transaction as the source action. A rolled-back action therefore produces no notification. Event/recipient/template uniqueness and source-action idempotency prevent duplicate notifications. The mail provider is contacted after the domain transaction, so an SMTP/API outage does not turn a saved project action into a failure.

The service-only dispatcher claims at most three rows with locks and two-minute leases. It rechecks verified email, current membership/founder role and content visibility. Revoked recipients, withdrawn updates and superseded deliverable shares are cancelled rather than emailed. Local holds cannot starve allowlisted recipients.

Each message has a stable Brevo idempotency key. Definite provider rejections can be reviewed and retried in Founder Console, up to five attempts. Rate-limited requests wait before retrying. Network timeouts, ambiguous responses and expired leases become **Needs delivery check**; they are never blindly resent. Provider delivery reports reconcile accepted/uncertain messages. Delivery events deduplicate and cannot regress a delivered message to accepted.

**Accepted by Brevo** means the send request was acknowledged. **Delivered** requires a provider delivery event; it does not claim the recipient opened or read the email. The app polls Brevo's transactional event API for recent outstanding messages, checking each no more often than every five minutes. Unresolved messages older than two days require operator review in Brevo; no unsafe automatic resend is provided.

Open `/console?tab=communications` for actual notification history, recipient/project search, status filters, the configured daily sending budget and reviewed retry controls. This replaces the previous sample email panel. The latest 100 rows are shown. The app sending budget defaults to 100 notifications per UTC day, separate from the provider's own plan quota.

## Current local configuration

The ignored `.env.local` enables notifications in test mode with the two inboxes explicitly approved by the user. Other recipients remain held rather than being redirected to those inboxes. Credentials stay server-only.

```dotenv
NORTHFIELD_NOTIFICATIONS_ENABLED=1
NORTHFIELD_NOTIFICATION_MODE=test
NORTHFIELD_NOTIFICATION_ALLOWLIST=first-approved-inbox@example.com,second-approved-inbox@example.com
NORTHFIELD_NOTIFICATION_DAILY_LIMIT=100
BREVO_NOTIFICATION_WEBHOOK_SECRET=<independent-random-secret-at-least-32-characters>
```

Existing `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `NORTHFIELD_APP_ORIGIN` are reused. Loopback origins remain allowlisted even if someone sets live mode. With no valid local/staging allowlist, dispatch stays disabled. Test links point to the same local environment and work on the development machine; a public HTTPS origin is needed for clients to open them from other devices.

The current Node server starts a non-blocking dispatcher after its first HTTP request and checks the queue every 15 seconds while the process is running. The durable queue survives restarts. No external scheduler or cloud mail hook was deployed. A serverless/sleeping host will need a trusted scheduled dispatcher before production use.

## Live configuration and optional webhook

Enable unrestricted delivery only with `NODE_ENV=production`, a public HTTPS `NORTHFIELD_APP_ORIGIN`, `NORTHFIELD_NOTIFICATION_MODE=live` and notifications enabled. Review pending local/staging rows before that transition and use isolated staging data. Keep the production sender verified and review Brevo quotas separately from the app budget.

`POST /api/notifications/webhook` supports Brevo's documented Bearer authentication using `BREVO_NOTIFICATION_WEBHOOK_SECRET`. It rejects missing/incorrect credentials, bounds input size, normalizes only delivery metadata and deduplicates callbacks. Register it with Brevo only after there is a reachable public HTTPS URL. No public webhook was registered for localhost; local delivery tracking was verified through the provider event API instead.

## Migrations and security

Applied migrations are `20261213134103_project_notifications.sql` and `20261213135041_notification_queue_fairness.sql`. Event, outbox and callback metadata tables are private, RLS-enabled and have no browser grants. Only the server service role can claim/settle/reconcile rows. The history/retry RPC independently requires a live founder assignment and real production MFA or the existing explicitly guarded local-development adapter. User-editable profile metadata never controls recipients or roles.

Supabase's advisory flags the intentionally exposed, guarded founder history RPC, alongside earlier guarded RPCs. Service-only dispatch remains inaccessible to browser roles. Review the [function-permission advisory](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) when changing these grants.

## Verification

All 109 tests passed. Checks cover all four event types, rollback, duplicate actions, private-note exclusion, recipient scope, revoked access, local holds, queue fairness, leases, ambiguous transport, daily budget, authenticated webhooks, monotonic delivery status, HTML escaping, safe workspace links and reviewed UI retries. TypeScript, lint and production build checks passed.

A temporary project using the user's two approved inboxes generated four real emails. Brevo reported **delivered** for the shared update, feedback, approval and deliverable, each with **one attempt**. The deliverable was an actual private test PDF. The test project, membership, file and test outbox records were removed afterward; both real accounts and founder access were preserved.

The email HTML was visually checked at 390, 768 and 1440 pixels with no horizontal overflow. These checks use a browser rendering of the HTML, not a claim of testing every email client's rendering engine. Generated synthetic previews are saved under the ignored `.northfield` directory.

Provider references: [sending transactional email](https://developers.brevo.com/reference/send-transac-email), [secured webhooks](https://developers.brevo.com/docs/secured-webhooks), [transactional event reports](https://developers.brevo.com/reference/get-email-event-report).
