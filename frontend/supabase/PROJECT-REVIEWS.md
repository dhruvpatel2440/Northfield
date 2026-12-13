# Project feedback, approvals and updates

This completes the review connection between Client Space (Module 04) and Founder Console (Module 05), using the existing workspace themes, membership roles and MFA guard.

Secure client assets and studio deliverables are now covered by [Project files](PROJECT-FILES.md). Sharing or withdrawing a deliverable creates a new review revision, so existing approvals do not silently cover changed work.

Shared updates, client feedback, owner approvals and shared deliverables now generate [Brevo project notifications](PROJECT-NOTIFICATIONS.md). Private notes remain excluded.

## Founder workflow

Open `/console?tab=projects`. Add a version-specific HTTPS work preview link, confirm the project scope, select **review** status and share the project with its client organisation. Review and save the changes. The current project revision appears beside the preview and in the client review panel.

**Client reviews & approvals** shows feedback text, the verified account email, revision and India-time date. Approval history identifies the approving owner and whether the approval covers the current or an older revision. Overview counts only shared review projects without an approval of their current revision as awaiting approval. Use Refresh data after the client responds; this implementation does not add a realtime subscription.

Expand **Publish updates and manage milestones** to respond. Review the message and explicitly check **Share this update with the client** to publish it. Unchecked updates stay staff-only. Sending an update preserves the project revision and any approval. Editing the scope, status or preview through Project details creates a new revision; an older approval does not transfer to it.

## Client workflow

Open `/space?tab=projects`, review the displayed scope and work preview, and send feedback while the project is in review. Members can send feedback; only organisation owners can approve. Approval requires the confirmation checkbox for the displayed revision. The feedback, approval history and published studio updates remain visible after reload. Refresh access reloads the current server state; regaining browser focus also refreshes the workspace.

Preview links open separately with HTTPS validation and `noopener noreferrer`. The linked website/design must permit client access. Use a version-specific link because external preview content is hosted outside Northfield. These links do not introduce file upload/storage or snapshot external websites.

## Database and access

Migration `20261213093359_project_reviews.sql` is applied to the hosted project. It adds an optional project preview URL, an update revision field and founder-only review projections. Existing updates retain a null revision when the original revision cannot reliably be reconstructed. Existing project, feedback and approval RLS remains unchanged; anonymous users and unrelated organisations gain no access.

Existing `space_action` transactions lock the project and check live membership, owner role, shared visibility, review status and exact revision. Approval uniqueness and request keys prevent duplicate records. Founder mutations retain revision checks, review-before-save and attributable audit history. The server records the update revision rather than trusting client input. Older project editors that omit the new preview field preserve the existing URL.

## Validation

32 targeted API/database tests cover member feedback, owner-only approvals, duplicate requests, stale reviews, tenant isolation, attributed founder reads, shared/private updates, unsafe previews, existing founder operations and the production MFA guard. TypeScript, lint and production build checks passed.

Real local browser tests used disposable Auth accounts against the hosted database: founder creates shared review project → client submits feedback and approves revision 2 → founder reads both and sends private/shared updates → client sees only the shared update → founder changes the preview to revision 3 → client sees the old approval as history and must approve again. An old-revision API approval returned HTTP 409. Both workspaces had no horizontal overflow at 390, 768 and 1440 pixels.

Temporary accounts, memberships, review data, workspace and credential files are cleaned up after validation. No real customer passwords or themes are changed. Supabase advisors reported the same previously documented guarded-function and password-protection notices, with no new findings from this migration.
