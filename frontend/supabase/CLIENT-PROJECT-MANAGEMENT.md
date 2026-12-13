# Client and project management

Implemented from development-prompts Modules 03, 04 and 05, retaining both workspace themes.

Project review, approval history, work previews and shared-update workflows are documented in [Project reviews](PROJECT-REVIEWS.md).

Open `/console?tab=organizations` (Clients & organisations). Add a client's name, email, optional phone/company and owner/member role. Create a separate workspace for each unrelated client, or explicitly choose an existing organisation to add a colleague. Review the recipient, organisation and role before saving. This does not send email or set someone else's password.

Verified accounts connect immediately. Other contacts remain pending. An internal Auth database trigger attaches pending contacts to the exact email only after Supabase marks it verified. Registration and verification continue through the existing Brevo OTP flow. User-editable profile metadata never grants access. Clients register their own account on `/login` using the email entered by the founder.

Open `/console?tab=projects`. Select the client's organisation, enter scope and deadline, and choose **Share in Client Space now**. Unchecked projects remain private drafts. The same visibility control is available when editing a project; edits advance its revision. Milestones and explicitly shared updates appear in `/space?tab=projects`. Access belongs to all members of the selected organisation, not to an individual project assignee.

The client directory supports search, editing contact details and reviewed removal of workspace access. Removing access also cancels pending attachment; it retains the user's account and project history. Project management supports organisation/status filters and search. Client Space reloads access when the browser regains focus, and retains its Refresh access button.

Migration `20261213091006_client_project_management.sql` is applied to the hosted project. Contacts live in the private schema with RLS and no browser table grants. Existing membership/project policies still scope all client reads. Founder writes still require founder assignment plus production MFA (or the explicitly guarded local development adapter). Mutations retain request-key deduplication, actor audit and existing revision checks. Existing membership roles are never silently overwritten.

Validation: 28 targeted API/database tests passed, covering onboarding, verified/pending attachment, cancelled access, duplicates, private drafts, tenant isolation, contact updates, production MFA and existing founder/billing operations. Real browser testing used disposable Auth accounts against the hosted database and local app: founder login → client creation → shared project and milestone → client login → project/milestone visible; client calls to the Founder API returned 403. Responsive checks covered 390, 768 and 1440 pixels. Reviewed removal of workspace access was also tested through the real UI and confirmed by a subsequent client API read. Temporary accounts, founder assignment, workspace, projects, audit fixtures and local credential files were removed after testing; no customer passwords were changed.

Supabase advisors after deployment reported no new issues. The existing intentionally guarded SECURITY DEFINER RPC notices and the project's existing disabled leaked-password protection setting remain documented in the billing/auth setup notes.
