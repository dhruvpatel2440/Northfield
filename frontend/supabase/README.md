# Northfield backend foundation

Current status, 13 December 2026: authentication uses the local [Brevo OTP integration](../LOCAL-BREVO-OTP.md), Client Space delivery and [founder operations](FOUNDER-OPERATIONS.md) are deployed. [Billing and checkout](BILLING-CHECKOUT.md) now persist invoices, evidence, bank reconciliation, pack entitlements, refunds and owner-accepted project quotes. Template sales require real delivery assets and terms before a founder enables them. Recurring subscriptions, the mail outbox worker, invitations and meeting scheduling remain follow-ups. Historical setup notes below describe earlier delivery slices.

The first backend slice implements the intake parts of Modules 00 and 02. It uses the existing TanStack Start router and Nitro Node server. The database model and deployment target follow the project's Supabase Postgres plan. [`20261212000100_public_intake.sql`](migrations/20261212000100_public_intake.sql) is the migration for both environments.

## Run and review locally

From `frontend`, build with `npm run build` and start with `npm run preview`. The preview script binds to `127.0.0.1:4173` by default and selects file-backed PostgreSQL (PGlite) for loopback requests when Supabase is unconfigured. Visit `/start` or `/book` and submit fictional details. The server applies the migration on the first accepted request. Records survive browser refreshes and server restarts.

Stop the local preview before opening the same database with `node scripts/list-intake.mjs`. It prints the latest 50 records including submitted contact details, so run it in a private terminal. Set `NORTHFIELD_LOCAL_DATA_DIR` to a new directory for a fresh dataset. The default `.northfield/postgres` directory is ignored by Git. Run only one process against a local database directory at a time. To use Vite locally, set `NORTHFIELD_LOCAL_INTAKE=1` in the shell and use a loopback URL.

## Supabase staging setup

Apply the migration to a dedicated staging Supabase project before enabling intake. Run the Node server with these environment variables and serve it behind HTTPS. Keep all values on the server and out of `VITE_*` variables and source control.

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Staging project HTTPS URL. |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret API key or legacy service-role key. |
| `NORTHFIELD_APP_ORIGIN` | Exact public HTTPS origin, without a trailing slash. |
| `NORTHFIELD_RATE_SECRET` | Stable random secret of at least 32 characters for rate-limit fingerprints. |
| `NORTHFIELD_TRUSTED_IP_HEADER` | Optional header set and overwritten by your trusted edge proxy. Omit it if clients can control the header. |

Leave `NORTHFIELD_LOCAL_INTAKE` unset on hosted deployments. Submit one fictional request from each form and confirm both requests and their associated outbox rows through an authorized database session. Use `/api/health` for process liveness and a synthetic submission to verify the database connection separately. Apply versioned migrations before deploying application changes that need them.

Contact details live in `northfield_private`, with no browser-role grants. The application calls one server-only RPC. Requests and their two notification intents commit together. Clients receive a reference and status without the stored data. Retries of the same request key return the same reference and conflicting payloads are rejected. Fixed ten-minute throttling windows apply to each contact, the trusted network when configured, and the full intake endpoint. The client retains fields after server errors.

## Remaining modules

- The outbox stores notification intents. Provider delivery, retries and meeting confirmation belong to Module 09. Receipt pages do not promise an email was sent.
- The existing Console and Space are demo views. Real records are accessible through the local operator command or an authorized database session. Auth, tenant policies, secure invitations and Console reads belong to Modules 03–05.
- Checkout, payments, storage and fulfillment remain demo flows. Use the corresponding prompts before wiring any live merchant or private data.
- Before a public launch, verify the RPC grants on real staging Supabase, require a trusted ingress and bot protection, and set approved retention and queue monitoring. The hosted runtime, provider delivery and launch checks need a configured staging environment.

## Authentication and workspace access

Authenticator setup update, 13 December 2026: founder enrollment uses the short `Northfield` issuer and displays a larger QR with a white quiet zone. A time-based manual setup key is offered only during new enrollment and cleared when leaving that mode. Setup retries inspect `listFactors().all` for unfinished Northfield factors; `totp` contains verified factors only. Existing verified authenticators are reused and never removed by setup. Seventeen authentication tests cover this behaviour and the existing access boundaries. Completing the physical scan and six-digit verification remains an action in the founder's own authenticator app.

Apply migrations in order to a Supabase staging project, including 20261212000200_identity.sql. Configure SUPABASE_PUBLISHABLE_KEY on the server alongside SUPABASE_URL. Keep email verification enabled, require a minimum 12-character password in Supabase, and configure Auth rate limits and the approved site URL. The login page supports password login, signup, email code verification, password recovery, and TOTP enrollment/verification. Set the signup and recovery email templates to show the Supabase {{ .Token }} code because the application accepts email codes on the login page.

Sessions use HttpOnly cookies. Use HTTPS on hosted deployments so Secure cookies are enabled. Protected documents and account API responses are private and uncached. Every session check verifies the user with Supabase and reloads founder assignments and memberships. The Console API and database function both require a founder assignment and an aal2 session. Removing an assignment immediately blocks new privileged reads. Sign out revokes the current Supabase session; password recovery signs out globally after a successful password change.

Create the first founder by signing up and verifying the intended account, then use an authorized database operator session to insert that exact auth.users UUID into public.founder_admins. Check email_confirmed_at before assignment. This privileged database operation is the bootstrap path. There is no browser role assignment endpoint. The founder enrolls an authenticator through Founder verification on the login page before entering Console. Account recovery does not bypass MFA. For a lost authenticator, verify the founder identity out of band, then use Supabase's administrative MFA recovery tools and revoke old sessions.

Create organisations and memberships through an authorized database operator session. Buyer signup grants no membership. Memberships contain the user's verified UUID, organisation UUID, and owner/member role. Browser roles have read-only access to their own assignments and memberships and their member organisations. They cannot grant roles. Client Space requires a membership before showing the existing workspace. Its project, invoice, file, and messaging panels still use the previously labeled sample data until their delivery modules are implemented. Founder Leads and Meetings now read the latest 50 durable intake records. Other Console panels retain sample operations. Theme and mobile dock styles are preserved.

The local PGlite intake database has no Supabase Auth service. Authentication requires the configured Supabase project, so its founder intake view reads that project's records rather than local PGlite records. Do not copy real customer details into sample panels. This identity migration intentionally belongs to Supabase and is not applied by local PGlite initialization.

Before live use, verify signup/email delivery, recovery, session expiry/refresh, MFA and revocation with real staging accounts. Configure Supabase SMTP and email templates for those tests. Tenant invitation acceptance, private storage policies and scoped project operations remain subsequent Module 03/delivery work.

## Connected project and live validation

The local preview now loads its ignored .env.local file and connects authentication to project tgwcsdqpfmgvciyophmy. Both versioned migrations were applied together in a transaction through the Supabase SQL editor on 12 December 2026. The project returned Success. No rows returned. Anonymous REST access to founder_admins returns 401. Signup and mandatory email confirmation are enabled.

The project currently uses Supabase's default email sender. The dashboard requires custom SMTP before template editing. The application therefore supports the default email link through /api/auth/callback, exchanging the PKCE code with the verifier held in HttpOnly cookies. Recovery exchanges return to the password form. Missing, expired and replayed codes return to login with an error. Complete link flows in the same browser that initiated the request. Email-code verification remains available for custom templates.

The Supabase Site URL is configured as http://127.0.0.1:4173/api/auth/callback for local testing. Set the HTTPS deployment callback when deploying. The server's NORTHFIELD_APP_ORIGIN remains the origin only. Local intake explicitly continues using PGlite until the server-only Supabase intake key is configured.

A live signup request for the user-approved test email was accepted with HTTP 200 and an unconfirmed user. Email receipt/confirmation, password recovery completion and founder MFA verification still require the test account's email and authenticator interactions. A successful signup response alone does not verify email delivery.

The test email was confirmed, then a guarded founder assignment returned user UUID 8b3b8a7d-1828-4c12-a686-5dd8ea0e440b. This grant was explicitly approved by the user and required email_confirmed_at to be set. Recovery was requested from the in-app browser using Northfield's own form. Password entry and successful authenticated login/MFA are pending the user's recovery action. Signup used a generated temporary password; recovery lets the user choose their own password. Do not claim the successful signup/verification establishes a tested login or MFA session.

## Module 04 Client Space delivery slice

Migration 20261213000100_client_space.sql follows the identity migration. It creates published projects, milestones, shared updates, websites, feedback, immutable revision approvals, support tickets and comments. Client roles receive SELECT only with organisation RLS. Mutations use space_action, which reloads and locks current membership, checks owner authority for approvals, locks the project revision, rejects stale reviews, and records actor-scoped idempotency results in the same transaction. Changing a retry payload conflicts, and revoking a membership blocks even an old retry. Composite foreign keys prevent records being linked to projects or tickets in another organisation.

/api/space verifies Supabase identity for each request and loads narrow projections for the selected organisation. Same-origin JSON POSTs have bounded bodies and validated fields. Reads are bounded to 100 rows per record type, with the latest records ordered first where applicable. Responses are uncached. Organisation changes abort older reads and discard the previous workspace immediately. Client Space uses its existing Corbel cards, themes and mobile dock. Buyer accounts can enter their personal workspace and see the staged Orders and Library areas without membership. No sample tenant records are loaded into the live client panels.

The migration is ready locally and must be applied to Supabase before the connected panels load. Founder assignment does not itself create an organisation or client membership. Provision those deliberately through trusted studio operations. Project and website records default to unpublished. Staff-only updates remain unpublished; client queries cannot read them. Do not publish an update until intended for the client. Increase project revision for a new review and keep the scope/update history appropriate to that revision. Existing approvals remain as history and do not approve a newer revision.

Private uploads, guarded downloads, searchable shared documents, profile onboarding and invitation acceptance still require the remaining Module 03 work. Their client areas have explicit unconfigured states. Billing/subscriptions, Market entitlements, Design and Meetings await Modules 06–09. Site analytics remain unconfigured until an approved data source exists. Pagination beyond the first 100 records and live authenticated staging verification remain release follow-ups. The local PostgreSQL test verifies two-tenant isolation, publication, owner/member differences, revision protection, retry conflicts, single approvals and membership revocation. Browser fixtures exercise UI behavior separately from live account tests.

Deployment update, 13 December 2026. The user approved this Client Space migration. The exact local migration was loaded through Notepad, pasted into Supabase SQL Editor, and executed inside an explicit transaction. Supabase returned Success. No rows returned. Anonymous REST reads against all eight delivery tables and an anonymous space_action RPC call returned 401. Live authenticated organisation flows remain pending a signed-in account and deliberately provisioned organisation membership. Responsive browser checks used synthetic intercepted API responses; database tenant and revision checks used the real migration in local PostgreSQL.

## Registration and editable client profiles

The /register page opens account creation directly. Full name is required; business name, phone and city are optional. Signup validates and stores those fields with auth.users.user_metadata together with a server timestamp for privacy consent. These editable fields never grant founder or organisation access. Signed-in clients can edit their own details from My profile, including accounts created before profile fields existed. No new SQL migration is required for these Auth-managed fields.

Login now reports incorrect credentials and unconfirmed email explicitly. Resend verification is available, and recovery returns provider failures rather than claiming delivery succeeded. Password confirmation and a 12-character hint appear on signup and reset. The Vite server and preview load the ignored .env.local configuration. Preview account pages canonicalize localhost aliases to the configured loopback origin to avoid callback-cookie mismatches. Hosted deployments still require their exact HTTPS callback to be configured in Supabase.

Verification for this change included 14 authentication tests, type checking, lint and production build, browser fixtures at mobile/tablet/laptop widths for registration payloads and profile editing, and live invalid-login/provider and origin checks. Successful signup verification, successful login and MFA remain interactive live-account checks; fixture browser tests do not establish those outcomes.

## Live registration and profile test, 13 December 2026

Used the explicitly approved dhruvpatel2440+northfieldtest@gmail.com alias and fictional profile details. Tested through Northfield's actual /api/auth endpoints against the connected Supabase project, with no mocked backend responses. Signup returned 200; login before confirmation was blocked. A read-only Supabase SQL query subsequently confirmed email_confirmed_at was set and full_name/business_name were persisted. Verified login returned 200. Initial profile matched the signup payload. Changing the city to Ahmedabad persisted through a new GET request, sign-out, and a fresh login. Profile access after sign-out returned 401. The test ended signed out. Its generated temporary password existed only in the test process, and the alias remains in Supabase with fictional profile data.

Real /register and /login pages were checked at 320, 390, 768, 1024 and 1440 CSS pixels without API interception. They had no horizontal overflow or browser page errors. Authentication/profile persistence was exercised through real HTTP endpoints. Successful authenticated profile form interaction in a real user's browser is a separate UI confirmation from the endpoint test.

The user initially reported the confirmation email had not arrived. One resend was accepted with 200. Custom SMTP was observed disabled in the live dashboard. Although the account subsequently became verified, inbox receipt/delivery timing was not independently established. Reliable public email delivery still requires an approved SMTP sender. No email verification setting was weakened and no account was manually confirmed during this test.
