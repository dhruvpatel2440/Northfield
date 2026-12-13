# Module 03 · Identity, tenancy and private files

> Build real Auth and tenant isolation. Read [shared platform contracts](../platform-contracts.md), Modules 00 and 02. Blueprint pp. 11, 14–17. Use local accounts and staged sender configuration until Module 09.

## Implement

- Use Supabase Auth for buyer signup and verification, login/logout, password reset and client invites. Use trusted server verification of session/cookie state and safe callback redirects. Handle expired, replayed and revoked invites, signed-in email mismatches, missing memberships and multiple org selection. An invite is time-limited, bound to the intended verified email and one-time, with membership creation and acceptance atomically recorded. Keep buyer signup separate from invitation-based org access.
- Implement RLS migrations for exposed tables, starting with default deny and granting only scoped operations. Use a single audited helper or consistent policy convention to check current membership and owner role. Prevent recursive policies and lock private privileged functions to intended callers with a restricted search path. Recheck runtime access for revoked memberships and admins. Admin assignment is server-controlled and bootstrap requires an authenticated founder identity and an explicit protected setup path. Require MFA at the Console security boundary where supported and document recovery.
- Add private buckets for client files, design drafts/finals, payment evidence and Market assets with distinct policy scopes. Plan upload initiation/finalization with server-issued path tied to the record and randomized storage names, size and type allowlists, filename normalization and content validation before publication or attachment. Reject executable or unsafe formats and handle interrupted uploads and safe orphan cleanup. Limit receipts, deliverables and source assets to allowed formats and sanitize previews. Never expose receipt or private storage from public pages.
- Authorize each file against its related record and the current user before issuing a short-lived signed link. Keep signed URL lifetimes short and document their validity window after access changes. Use appropriate response headers, narrow public projections and storage policies. Prefer a guarded download when immediate revocation is required.

## Acceptance

- A verified buyer signs up with no org membership. An invited owner can accept only a valid invitation for their account; replay, wrong user and expired invitation fail cleanly. A multi-org user can switch only among permitted orgs.
- With two unrelated tenants and separate buyers, verify no unintended access to projects, notes, records, private storage or attachments from UI, authenticated API and storage. Remove a membership and verify new access grants stop. Verify a user cannot approve payments, add an admin assignment, change a role or set a file as public from client code.
- Verify owner/member distinctions, signed link expiry, upload rejection, and direct Console access with and without a valid admin session. Do not pass secrets, signatures or outside-tenant hints in logs or responses.
