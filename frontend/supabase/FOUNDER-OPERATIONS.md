# Founder operations — Module 05 delivery slice

Apply `migrations/20261213000200_founder_operations.sql` after the existing identity and Client Space migrations, inside a transaction. No credentials are included in the migration. Keep the Brevo integration local as previously configured.

Founder Console now reads organisations, memberships, projects, milestones, updates, support tickets and audit history through `/api/founder`. Overview, Organisations, Projects, Support and Activity log use real records. All use the existing dashboard panels, colours, typography, theme toggle and mobile navigation.

Supported operations:

- Create an organisation without silently granting anyone membership.
- Add an already registered, email-verified client as member or owner after reviewing the recipient and role. This cannot assign founder access or replace an existing membership role. Invitation delivery and membership revocation are separate follow-ups.
- Create private draft projects; review scope, status and due date before explicitly sharing a project. Each project save increments its revision so older approvals cannot approve the latest work.
- Add and complete milestones; write staff-only or explicitly client-shared updates.
- Reply to a support ticket and update its status. Replies are client-visible.
- Read attributable, restricted activity history.

Both RPCs require a live founder assignment and `aal2` in the authenticated JWT. The HTTP handler independently verifies identity and MFA. It uses the caller's Supabase client, never the service key. Client table policies remain unchanged. Mutation request keys are scoped to the actor; identical retries return the same result and different payloads conflict. Membership/publication changes and content writes commit with audit history. Removing founder assignment blocks even an old retry.

New client access and publication have a review step. The UI retains a request key during uncertain retries. Records have bounded reads (latest 100 per section), refresh controls and loading/error/empty states. Long-history cursor pagination remains a follow-up. New organisation creation is deliberately separate from adding clients; CRM conversion and invitation email delivery are not implemented by this slice.

Database tests exercise the exact migration in PostgreSQL (PGlite): MFA/role denial, revoked access, safe retries, verified-client access, role conflicts, tenant isolation, draft visibility, shared/private updates, revision conflicts, milestones and single support replies. API tests check session/MFA, origin, size/schema restrictions, safe payloads and dependency failures. Live founder acceptance additionally requires signing in with an actual founder and authenticator; browser fixtures do not establish that outcome.

Billing, subscriptions, Market fulfilment, Design and meeting scheduling remain the later module prompts. These areas must not be treated as live financial operations yet. Public brief/booking submissions and Client Space delivery remain connected through their existing handlers.

## Deployment and validation — 13 December 2026

The user approved applying this migration to `tgwcsdqpfmgvciyophmy`. The exact file was copied through Notepad into Supabase SQL Editor, wrapped in `begin`/`commit`, and executed. The dashboard returned **Success. No rows returned**. Anonymous requests to both `founder_workspace` and `founder_action` returned HTTP 401. No organisation memberships or founder assignments were changed by the deployment.

All 49 tests, TypeScript, lint and the production build passed. Synthetic browser fixtures checked the new Organisations, Projects, Support and Activity screens at 320, 390, 768, 1024 and 1440px, including review-before-mutation and request keys. Actual founder MFA login and interactive creation/publication of a real client's project remain user acceptance checks; the tests do not establish those live actions.
