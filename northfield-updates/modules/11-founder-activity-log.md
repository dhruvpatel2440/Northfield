# Module 11 — Founder centralized activity log

**Dependencies:** 01–10. Implement with master and shared contracts.

## Current foundation
`routes/console.tsx` audit tab, `components/app/LiveFounder.tsx` audit view, `lib/founder.server.ts`, `founder-contract.ts`, existing founder/space/billing/subscription/design/meeting/studio operation histories and audit SQL. Inspect actual sources before adding a table. Notebook asks display each and every log; interpret as meaningful business/security activity, not raw secrets or every HTTP request.

## Work
- Create a founder-only unified audit read model over existing authoritative histories, or add a durable minimal event record for gaps. Prefer projection/reuse, not duplicate conflicting histories. Cover authentication outcomes (safe metadata only), account/workspace provisioning and changes, client/project/website CRUD/publication, design lifecycle, files, payment attempts/verification/rejection/refund, template product changes, subscription offers/activation/renewal/expiry, meetings, support, notification operations and settings as applicable.
- Record actor ID/role (system when scheduled), organization/customer where appropriate, event kind, target ID/type, timestamp UTC/IST display, result, request/correlation ID and safe change summary. Preserve original event history and append-only semantics. For auth failures avoid storing sensitive identifiers beyond approved redacted metadata; never record OTP, password, session token, secret, reset link, raw proof, full bank reference, private notes or full request payload. No logs editable/deletable by ordinary founder UI.
- Show searchable, filterable activity list in existing audit page. Filters category, actor/client, result, date range and target; deterministic server-side cursor pagination by timestamp+stable ID and bounded page size. Apply authorization/filter before paging. Preserve scroll and filter state. Drill into permitted source record; unknown/deleted record shows safe status. Keep existing founder org filter where useful.
- Historical coverage: use available events with actual timestamps and actor where retained; mark missing historical categories as unavailable. Do not synthesize historical logs or claim complete retrospective audit. Add event instrumentation transactionally for future operations only where existing history lacks it. Logging failure for money/access/publication must not leave contradictory state.

## Database/API and security
Use MFA founder gate at route, server and RPC. Keep private schemas, narrow grants, safe search_path, appropriate indexes, no public/client access. If a central event table is necessary, prevent browser writes and link immutable source event id/key to dedupe. Add migration and owner validation for grants, indexes and duplicate/integrity counts. Do not read live log data or credentials without approval.

## UI mandate
Keep current founder audit page, workspace panels, record list typography and status style. Add category filters and paging only. No new console visual system or chart overload.

## Acceptance
Each new meaningful local operation appears once with accurate actor/target/result, no secret content; rollback or duplicate retry no misleading success log. Historical records retained and coverage clearly labeled. Client and non-MFA founder direct API/RPC denied. Stable pagination, filters and direct links tested across devices. Existing founder audit and reporting functionality preserved.

**Deliver:** coverage matrix (source, existing/new, historical limitation), tests, migration/validation if needed, UI evidence.
