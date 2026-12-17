# Module 08 — Client design requests: shared project or new independent design

**Dependencies:** 01, 02, 05. Implement with master and shared contracts.

## Existing code and gap
`components/app/Design.tsx`, `lib/design-contract.ts`, `design.server.ts`, `ProjectFiles.tsx`, design workflow and project files migrations. Current UI requires a published shared project; API `project: z.uuid()` and DB `project_id` mandatory. Brief has 10,000-character limits in UI, contract and SQL. Existing design lifecycle includes scope/quote, acceptance, verified payment (or zero-price branch), draft, revision, approval, delivery, closure/cancellation with immutable history.

## Required behavior
- Remove client organization selection. Show two request paths: Existing shared project and New design request. Existing path only lists authorized published projects. New path supports standalone poster/logo/social media/etc. design brief without requiring pre-existing project. Preserve founder's ability to scope/manage across clients.
- Recommended implementation: create a dedicated internal design project and request atomically when standalone request is submitted; reuse existing file, approval and delivery relations. Inspect current project publication, project type and required columns first. An alternate nullable project relationship is acceptable only if every downstream file, quote, review, approval, delivery, notification and access path is adapted and tested. Do not create a placeholder shared project in another org or expose private founder details. Use a stable request key and rollback on either write failure.
- Keep request title, objective/brief, deadline and reference assets. Remove restrictive visible objective length counter and unnecessary short cap; align UI, server request body limits, Zod and SQL checks for substantially longer briefs. Preserve a documented, generous technical bound (bytes and characters) and rate limit to prevent abuse; no promise of truly unlimited payload. Long text stays intact, including Unicode, line breaks and paste. Avoid destructive truncation; clear validation and draft retention.
- Keep notebook layout: search/header, Submit a design brief on left, Design requests history on right using current WorkspaceBoard; stack on mobile. Attach supporting assets with existing project file library and permission checks; if independent project creation precedes file upload, provide safe post-create upload step and recoverable state rather than orphaning assets.
- Founder receives request in existing design management tab, can review, define scope and deadline, issue quote, process payment through existing gate, submit versioned drafts, handle revisions and deliver final asset. Keep current zero-price path, owner-only acceptance/approval, included revision limit, current-version checks, immutable history and file reference protection. Never accept stale approval or deliver before required verification.

## DB/API
Extend `designAction` request discriminator and `design_action` RPC to support existing/new mode, infer org server-side, validate all related records. Adapt `design_workspace` projection and request/brief constraints. Ensure every new write and event is transactional, owner/member rules unchanged, no direct client private-table writes. Add new migration, not edit 20261215103000. Prepare validation for FK, cross-org integrity, grants, new brief constraint and legacy design compatibility.

## Acceptance
- Client can request a design with or without a shared project, including client with no prior projects; retry creates exactly one request/project.
- A cannot reference B's project, private file or org. Long text round-trip, oversized payload rejected safely, no truncation or layout overflow.
- Both paths complete scope/quote/accept/payment or zero-price/draft/revision/approval/delivery/close; stale versions, invalid files and unpaid delivery denied.
- Existing design history/files untouched; founder view and notifications preserved; desktop two-panel and mobile single-column match current theme.

**Deliver:** chosen project strategy and rationale, schema/API tests, local UI flow, owner SQL and validation.
