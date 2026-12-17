# Module 02 — Client Space: own workspace, no organization dropdown

**Dependencies:** 01. Implement with master and shared contracts.

## Current code
`routes/space.tsx`, `space_.$section.tsx`, `components/app/LiveClientSpace.tsx`, `WorkspaceLayout.tsx`, `WorkspaceOverview.tsx`, `ClientProfileForm.tsx`, `ProjectFiles.tsx`, `StudioOperations.tsx`, `lib/space.server.ts`, `space-contract.ts`, `project-files.server.ts`, website/studio handlers and scoped SQL. The shared selector in LiveClientSpace currently changes `organization`; GET `/api/space` defaults to the first accessible organization. Remove selection in the client UX, not the tenancy model.

## Work
- Introduce/reuse a server-side client workspace resolver from Module 01. For client routes, resolve canonical organization using trusted membership; no implicit first record. Validate supplied org/project/website/file IDs against this scope on reads and mutations. Keep founder filters and owner/member checks. Buyer-level marketplace access remains independent of membership. Handle no workspace, incomplete profile and ambiguous mapping explicitly.
- Remove the global client org selector and any duplicated client-only selectors in modules. Show registered business name as non-editable workspace context where appropriate; preserve existing header/sidebar and navigation state. Keep internal org IDs in RPCs and project selectors where needed. No cross-tenant cache/draft leakage; clear scoped state on legitimate identity change.
- Overview: show own business, actual published project/milestone status, assigned websites and relevant billing/subscription summary when available. No invented metrics. Keep existing dashboard cards and hierarchy.
- My Profile: show current name, business, phone, email/verified state, city and account security; edit allowed fields with validation. Synchronize business display with authorized organization rename only if policy allows, never reassign membership by profile edit. Existing email change should follow provider verification, not raw metadata editing.
- Websites: only published records assigned to client; keep existing safe live/preview links and founder-controlled settings. Analytics: retain permission-recorded aggregate imports, explicit sharing, dates/source, Not Connected state; do not add fake automatic provider sync.
- Projects: preserve existing milestones, previews, published updates, review/approval, feedback and revisions; compute progress from real existing fields and preserve draft/selection state.
- Files: reuse private `ProjectFileLibrary`; existing filename search; arrange upload project assets and file search/list in current WorkspaceBoard layout as in notebook. Retain project selection, safe upload/download, shared visibility and design-history file protections.
- Communications: preserve shared project updates, support links and existing UI; reserve extension for notification module, no invented chat system. Support: preserve scoped tickets and comments, show actual status and founder responses.
- For design, meetings, subscription, billing, template orders and library, remove organization picker now; keep current working domain behavior until modules 05–12 extend them. Avoid broken placeholder pages.

## UI preservation
Keep `RetainedViews`, `useWorkspaceScroll`, existing `Panel`/`RecordPages`, card typography, spacing and responsive sidebar. Remove only unwanted selector/unused gap; no global CSS or theme changes. On mobile avoid overflow; retain filters, selected project/files, scroll, drafts and correct focus on saves/tab changes.

## Tests and acceptance
- All 14 tabs open without client org selection; founder org filters still work.
- Two isolated local client fixtures: A cannot access B website, project, file, support, analytics, billing or design records via URL/API/RPC manipulation.
- Owner/member boundaries, published-only visibility, no workspace fallback, invalid/multi-membership behavior verified.
- Profile persists and shows current authorized context; changes do not reassign permissions.
- File search/upload/download and project approval regression tests; mobile/tablet/laptop screenshots.

**Deliver:** affected-route scope map, targeted UI/API/SQL tests and additive migration only if needed. No UI redesign.
