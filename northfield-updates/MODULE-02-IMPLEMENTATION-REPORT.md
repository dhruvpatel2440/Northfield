# Module 02 implementation report

## Outcome

Module 02 is implemented locally on `codex/module-02-client-workspace`, with canonical client scope, all 14 existing Client Space tabs, profile/security context and retained workspace state. Files 15/16 are prepared for the owner's SQL Editor run. Hosted application, metadata validation and authenticated hosted acceptance remain pending.

Owner result received after implementation. File 15 is owner reported applied, inferred from the successful supplied post-migration metadata, and file 16 is owner reported metadata validation passed. Boundary/preserved counts are 11/9, authenticated boundary execution is 11, all checked forbidden execution/configuration counts are zero, and invalid mappings are zero. This supersedes the pending application/metadata wording below. SQL Editor application remains distinct from migration-ledger registration.

The result includes one unassigned multiple-membership account. The metadata count includes founders, whose Console path remains privileged. Optional read-only manual file 17 is prepared to identify the account and legitimate memberships before any owner-approved client primary assignment. No account assignment was performed. Hosted signed-in acceptance remains pending.

The owner subsequently supplied file 17's result and explicitly approved dhruv as the verified client's primary workspace. File 18 contains the guarded assignment and private transactional audit, with canonical schema-only migration 20261216080000_workspace_assignment_audit.sql for the audit table. Local PGlite success/private-grant/changed-role/rollback checks passed. File 18 is now owner reported applied and validation passed. The supplied JSON confirms the approved primary UUID, two memberships, retained QA owner membership, one audit row, audit RLS and denied direct authenticated audit inserts. Its audit identifies the actual database principal and SQL Editor source.

This completes the Module 02 SQL and approved primary-assignment checkpoints. No repeat SQL is required. Earlier pending execution wording below is historical. Hosted signed-in workflow acceptance remains separate and pending.

Starting HEAD is `9cfb03b919c0cf6839f865274c34d7152de5f06d`. The approved Module 00/01 work remains uncommitted in the shared working tree alongside the owner's ServicePage, service-model, tilted-grid and design-print/media changes. This module preserves those changes. No hosted SQL, real test data, email, paid service, secret upload or deployment was performed. Module 03 has not started.

## Implemented behavior

- The client organisation dropdown is removed. The context panel shows the registered business, assigned workspace when its name differs, signed-in email and existing Refresh access action. Founder filters remain in their existing components.
- `/api/space` resolves onboarding through Module 01, returns only canonical organisation context, and rejects a supplied different organisation even when that account has a secondary legitimate membership. It rechecks identity/membership after onboarding to reflect newly created memberships. Missing/incomplete/ambiguous assignment returns empty scoped records and an explicit client state.
- Account and workspace identity key retained panels, list preferences, pagination positions and scroll coordinates. A confirmed identity change remounts protected content. Ordinary saves and refreshes preserve drafts and selected files. Visited file-project panels remain mounted when changing project selection.
- The existing overview cards still use actual projects, milestones, websites, approvals and tickets. An organisation owner also receives billing and care summaries from the existing authorized RPCs. The invoice count is labelled as the latest billing records because the existing reader is bounded. Summary failures show unavailable states. Financial summaries are omitted for members.
- My Profile displays the current email, verified status and password-recovery entry alongside existing validated edit fields. Successful saves refresh workspace business context while preserving the form. Profile edits update contact metadata. Assigned organisation names and memberships stay under existing studio policy.
- Existing published websites and safe links, permission-recorded aggregate analytics, projects/revisions/feedback/approvals, support tickets/responses, shared communications, meeting operations, design lifecycle, plan/billing operations and buyer library remain active. No provider sync or chat workflow was added.

## Affected route and scope map

The route stays `/space?tab=...`. Existing `/space/$section` aliases still redirect through the same tab validation and protected shell.

| Tab | Active component and data boundary | Module 02 treatment |
| --- | --- | --- |
| Overview | LiveClientSpace → WorkspaceOverview → FinanceBento, `/api/space` | Canonical published records and owner-only billing/care summaries |
| My profile | ClientProfileForm, `/api/auth/profile` | Own verified account, normalized contact edits, saved business context and security entry |
| Websites | LiveClientSpace, `space_websites` | Canonical organisation and published-only RLS, existing safe live/preview links |
| Projects | LiveClientSpace Projects, `space_projects` and related projections; `space_action` | Canonical project scope, existing revision checks and owner-only approval |
| Design requests | Design, `design_workspace` / `design_action` | Canonical guard before existing domain authorization and transitions |
| Meetings and notes | Meetings, `meeting_workspace` / `meeting_action` | Existing verified-email participant scope preserved; no organisation picker exists |
| Files | ProjectFileLibrary / ProjectFiles, `project_files` | Canonical published project guard, original private storage/file checks and design-history protection; per-project selection retention |
| Communications | LiveClientSpace, shared `space_updates` | Canonical published updates and existing support direction |
| Subscription | Subscriptions, `subscription_workspace` / `subscription_action` | Canonical reads and ID-derived mutation guard, existing owner consent retained |
| Billing | ClientBilling, `billing_read` / `billing_action` | Primary workspace owner invoices plus personal Market invoices; independent reconciliation unchanged |
| Support | LiveClientSpace Support, tickets/comments and `space_action` | Canonical ticket reads/mutations, existing ticket status and responses |
| Website analytics | ClientAnalytics, `site_metrics` | Canonical scope plus original explicit publication and permission metadata |
| Template orders | ClientBilling, `billing_read` | Personally purchased packs remain buyer-scoped |
| My Library | ClientBilling, `billing_read` / `billing_asset` | Existing buyer entitlement and private delivery checks retained |

## Source delta

| Files under frontend/ | Change |
| --- | --- |
| `src/lib/space.server.ts`, `space-contract.ts` | Canonical response/context, mismatched query denial, account identity, explicit onboarding status, role refresh and owner summary projection |
| `src/components/app/LiveClientSpace.tsx` | Remove client selector, show registered context, explicit empty/assignment/profile states, refresh profile context and key state by identity/scope |
| `src/components/app/ClientProfileForm.tsx`, `src/lib/auth.server.ts`, `src/routes/login.tsx` | Verified email/security display, profile-save callback and existing recovery mode entry |
| `src/components/app/WorkspaceOverview.tsx` | Reuse existing Panel for actual authorized billing/care summary |
| `src/components/app/WorkspaceLayout.tsx`, `useWorkspaceScroll.ts` | Scope client list/position/scroll preferences by account and organisation. Founder preference keys keep their existing format |
| `src/components/app/AuthGate.tsx` | Remount protected child content after confirmed account identity change |
| `src/components/app/ProjectFiles.tsx` | Reuse RetainedViews for visited authorised project upload/search/list panels |
| `src/test/client-scope-migration.test.ts`, `space-api.test.ts`, `workspace-file-focus.test.tsx` | Direct SQL/RLS scope, API context and query denial, and native selected-file retention across project navigation |

No global CSS, typography, theme, layout shell, icon system, public service page or animation source was changed by Module 02. Existing Panel, WorkspaceBoard, RecordPages, RetainedViews, file controls, responsive navigation and scroll handling remain the UI primitives.

## SQL architecture and manual application

Canonical migration is `frontend/supabase/migrations/20261216070000_client_workspace_scope.sql`. It matches [15-client-workspace-scope.sql](../manual-sql/15-client-workspace-scope.sql).

The verified stable resolver `client_workspace_id()` validates the Module 01 primary mapping against current membership. An account with exactly one legitimate membership can resolve it before a mapping is persisted. Multiple memberships without an approved primary, removed mappings, guests and unverified users resolve no canonical scope. Editable business metadata supplies no authorization.

The migration updates direct organisation-read policy and the existing `space_member` helper to use this scope. Nine installed JSON RPC implementations move into the private schema with direct browser/service execution revoked. Public wrappers preserve the original signatures/defaults and delegate after their canonical scope checks. Existing project/file/record ownership, publication, owner/member, founder/MFA and financial rules continue inside the preserved implementations. Invoice and subscription record IDs are checked against authoritative stored organisation IDs. Project file guards verify both canonical organisation and published project.

The founder bypass requires existing founder assignment and `founder_mfa_satisfied()`, including its existing guarded service-only local path. A client-supplied founder flag cannot create that privilege. The original functions still validate their own founder flags and roles.

Personal Market invoices and library entitlements remain attached to the buyer. Organisation invoice attempts/refunds returned by billing are filtered to the same allowed invoices. Existing billing readers remain bounded, so this change does not claim complete long-history pagination.

The migration has one transaction and changes definitions and grants. It performs no row backfill, deletion, organisation rename, membership reassignment, job configuration or mail dispatch. Preserved business implementations retain their transaction/fulfillment/idempotency boundaries.

Owner run sequence:

1. Existing Module 01 file 13 is already owner-reported applied and file 14 metadata validation passed.
2. Run the complete new file **15** once. Expect a successful transaction.
3. After success, run [16-client-workspace-validation.sql](../manual-sql/16-client-workspace-validation.sql).
4. Return `northfield_client_workspace_check` or the exact error before further dependent hosted testing.

Expected metadata is boundary_count 11, preserved_count 9, authenticated_boundary_execution 11, with anonymous_boundary_execution, authenticated_preserved_execution, service_preserved_execution and unsafe_boundary_configuration all zero. Intact mappings yield invalid_mappings zero. The count of unassigned_multiple_memberships depends on existing accounts and can exceed zero, triggering an explicit assignment state. [SQL instructions and forward-fix notes](../manual-sql/CLIENT-WORKSPACE.md)

Do not replay prior migrations. SQL Editor application and migration ledger registration remain distinct.

## Verification

Fresh local checks ran from `frontend/` on Node 24.12.0.

- First auth/workspace/scope run passed 32 tests across 3 files.
- Workspace/file/scope regression run passed 30 tests across 6 files.
- Expanded scope/API/native-file retention run passed 16 tests across 3 files.
- Full `npm.cmd run test -- --maxWorkers=2` passed **223 tests across 45 files**.
- Final scope and API run passed **12 tests across 2 files**, including metadata validation after the direct organisation policy change.
- The final expanded scope/API/file run passed **18 tests across 3 files**, adding guarded local-founder adapter compatibility and protected draft clearing on a confirmed account switch.
- Typecheck, lint, production build and diff whitespace checks passed. The build retains the existing Vite tsconfig-paths informational message.

PGlite replays the local migration chain through Module 01 and the new Module 02 migration with synthetic users. Client A has its primary A and a legitimate secondary membership in B. Direct organisation/project/website RLS exposes A's published records. Cross-scope support, design reads/mutations, files, analytics, billing and subscriptions are denied. B's client can read B. A member cannot approve while A's owner can. Verified founders can filter B through existing operations, while AAL1 founder access fails. Personally purchased Market invoices remain private to their buyer. Ambiguous and removed mappings fail closed. Private preserved RPCs deny direct client execution. File upload/download/type/size/retry and design history protections remain covered by the existing suites.

## Browser evidence

An isolated Node preview used synthetic Supabase responses, disabled mail/lifecycle workers, no private provider keys and blocked external server/browser requests. All 14 tabs opened at **320, 390, 768, 1024 and 1440 CSS px**.

All **70** combinations returned HTTP 200, had zero document-level horizontal overflow, zero client organisation selectors and no visible error alerts. No uncaught page errors were recorded. A support draft retained its text through actual menu/tab navigation and Refresh access. Native selected files retained through focus, workspace refresh and project changes in component tests.

The final overview wording clarifies that invoice counts describe the latest billing records. Its five screenshots were refreshed from the final build and still had zero horizontal overflow. The 14-entry navigation opened, Escape restored focus, keyboard focus remained visible and reduced-motion emulation was enabled. [Final measurements and keyboard checks](../frontend/output/playwright/module-02/final-results.json)

At a touch-emulated 390 px viewport with reduced motion, the menu exposed all 14 entries and opened My profile by tap. The client scope panel contained zero selectors. [Touch check](../frontend/output/playwright/module-02/touch-results.json)

[Browser measurements and draft result](../frontend/output/playwright/module-02/results.json)

| View | Phone | Tablet | Laptop |
| --- | --- | --- | --- |
| Overview | [390](../frontend/output/playwright/module-02/overview-390.png) | [768](../frontend/output/playwright/module-02/overview-768.png) | [1440](../frontend/output/playwright/module-02/overview-1440.png) |
| Profile | [390](../frontend/output/playwright/module-02/profile-390.png) | [768](../frontend/output/playwright/module-02/profile-768.png) | [1440](../frontend/output/playwright/module-02/profile-1440.png) |
| Projects | [390](../frontend/output/playwright/module-02/projects-390.png) | [768](../frontend/output/playwright/module-02/projects-768.png) | [1440](../frontend/output/playwright/module-02/projects-1440.png) |
| Files | [390](../frontend/output/playwright/module-02/files-390.png) | [768](../frontend/output/playwright/module-02/files-768.png) | [1440](../frontend/output/playwright/module-02/files-1440.png) |
| Support | [390](../frontend/output/playwright/module-02/support-390.png) | [768](../frontend/output/playwright/module-02/support-768.png) | [1440](../frontend/output/playwright/module-02/support-1440.png) |

The other nine tabs have matching screenshots in the same folder. The Module 00 folder contains the previous selector/overview baseline. These are local synthetic runtime checks. Real-device behavior and hosted signed-in/provider acceptance remain separate.

The isolated browser and preview were stopped after verification.

## Decisions and remaining gates

Profile business edits update display/contact metadata while the assigned organisation name remains founder-controlled. No organisation-rename policy was inferred. Existing multi-membership accounts require owner-approved primary assignment. This module implements the explicit unresolved state and preserves their memberships.

Meetings retain verified-email participant scope, and Market purchases retain buyer scope. Future notification, meeting invitation, product, plan, payment and document extensions remain in their assigned modules.

Hosted scope enforcement depends on applying file 15 and reviewing file 16's actual result. Hosted workflows remain unverified until that checkpoint and authorized account acceptance. The usual local preview was not restarted for hosted work. Module 03 awaits owner review of this module.
