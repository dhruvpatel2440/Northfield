# Module 09 — Meetings and notes: embedded booking and two-way invitations

**Dependencies:** 01, 02, 03. Implement with master and shared contracts.

## Current behavior
`components/app/Meetings.tsx` client Book a call links to `/book`, which leaves Client Space; notebook reports apparent logout. Navigation is confirmed in source; actual session loss must be reproduced before claiming root cause. `lib/meetings-contract.ts`, `meetings.server.ts`, intake handlers and meetings SQL currently handle founder confirm/reschedule/cancel/complete/notes and client request_change. Keep them.

## Client updates
- Remove organization selector via Module 02. Replace public navigation with an embedded booking form/dialog/panel within Meetings and Notes; retain auth cookie/session, current tab and drafts. Use existing booking fields/layout where practical, prefill verified profile, client identity and workspace. Public Book CTA should require authentication and resume this form as specified by Module 03.
- Client can initiate a meeting invitation to founder: topic/title, preferred date/time IST, duration/agenda and associated project if needed. Submit creates a single pending invitation, not automatically confirmed. Show upcoming, pending, completed and cancelled meetings, status and shared notes. Keep existing request-change behavior. Allow recipient to accept/decline/propose time; define which side can cancel and audit change. Do not require a client to supply an arbitrary founder email.

## Founder updates
- Preserve current Meetings page, management actions, meeting editor, confirmed schedule and note privacy. Add Invite Client form: select authorized client/workspace, topic, proposed start/end, agenda and optional project. Recipient identity must be selected from trusted existing records, not arbitrary user input. Invitation displayed in client inbox and email via existing outbox subject to eligibility.
- Both sides see same canonical meeting record and status. Confirm only after required recipient acceptance and existing scheduling checks; founder retains ability to provide/validate existing Google Meet link. Do not claim automatic calendar or Meet provisioning if not configured. Keep private notes founder-only; shared notes only after explicit publication. Record revisions and cancellation/reschedule history.

## Backend and database
Extend meeting contract/RPC to support authenticated creation and invitation response with initiator, recipient, status and safe agenda; reuse existing intake/meeting records and notification patterns without duplicate independent booking tables if avoidable. Preserve existing verified-email linkage while using authoritative user/membership IDs for new records. Use explicit actor/recipient authorization, idempotency and revision, UTC storage/IST display, duration and past-date validation, overlap/concurrency constraints for confirmed intervals. Preserve public intake history and existing records; no external invitations or real test emails without owner approval. New migration and validation for authorization, overlap, recipient mapping and notes scope.

## UI mandate
Reuse current Meetings layout, panel, calendar/date/time controls, existing editor and status badges. Add embedded form and founder Invite Client button in matching design. No landing theme changes or external redirect from client Book button. Mobile focus, cancel and return behavior preserved.

## Acceptance
- Book a call opens in current authenticated page; no logout, full page navigation or lost session/draft. Reproduce original symptom where possible; report actual cause separately.
- Client -> founder and founder -> client invitation, accept/decline/propose, confirmation, join, reschedule/cancel and notes. Duplicate/stale actions safe; wrong recipient and overlap denied, including concurrency.
- A cannot see B's meetings or founder private notes. Existing meeting/booking records and current links remain functional. Notifications emitted once per meaningful transition; tests use local fixtures.

**Deliver:** bug reproduction/fix evidence, API/RPC tests, local flow screenshots and owner SQL.
