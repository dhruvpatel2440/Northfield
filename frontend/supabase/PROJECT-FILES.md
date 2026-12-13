# Project assets and deliverables

Implemented from Modules 00, 04 and 05 using the existing Client Space and Founder Console themes. Migration `20261213130828_project_files.sql` is applied to the hosted project.

## Using files

Clients open `/space?tab=files`, choose a shared project and upload their assets. All members of that organisation and the studio can download these assets. A client can remove their own asset after reviewing the confirmation.

Founders open `/console?tab=files`, choose an organisation/project, download client assets and upload deliverables. Deliverables start private. **Share with client** requires confirmation, exposes the deliverable to the project organisation, advances the project revision and requests review. An earlier approval does not approve this new revision. **Make private** stops new client downloads and creates another review revision. Removing a shared deliverable also advances the revision. The Files controls are additionally available inside each project's disclosure panel.

The file library identifies private draft projects and disables client-sharing controls until their project is shared. Draft project membership checks still deny client reads at the database boundary. Refreshing file visibility preserves the founder's selected project; client asset removal refreshes its file list without resetting the organisation view.

Uploads accept PNG, JPEG, WebP, PDF and ZIP, up to 20 MiB each. Other source formats can be packaged in ZIP. Capacity is initially limited to 100 retained files per project and 200 MiB per organisation; new upload reservations are limited to five per account per minute. These limits count pending and unpurged objects, preventing failed uploads from bypassing capacity limits.

## Access and integrity

- The `northfield-project-files` Storage bucket is private. A restrictive Storage policy blocks direct browser access even if another bucket has a broad permissive policy. No public or signed download URLs are issued.
- `/api/project-files` verifies the signed-in, email-verified account. Every operation rechecks the actual project and organisation membership in the database. Founder calls require current founder assignment and production MFA, or the existing explicitly guarded local development adapter. No browser-supplied user ID, path or admin claim grants access.
- Client uploads are assets on shared projects. Only founders can upload or publish studio deliverables. File metadata is held in the private schema with RLS and no browser table grants.
- The server checks filename, size, extension and binary signature. It computes SHA-256 before reserving capacity. Random object IDs and `upsert: false` prevent overwriting an existing file. Retrying the same request returns the original file; changed bytes cannot reuse that request key.
- An upload is ready only after Storage confirms an object with matching size and MIME metadata. Lost responses can be retried without creating duplicate files. Failed uploads never become visible as completed files.
- Downloads pass through the authenticated server, use attachment disposition, `application/octet-stream`, `nosniff`, a restrictive CSP and private/no-store headers. Membership revocation, unsharing and removal stop subsequent downloads without waiting for a signed link to expire.
- Publication/removal retain request-key deduplication. Founder changes are attributable in the existing audit log. Client uploads retain their verified uploader ID.

The app does not render arbitrary uploaded content inline, decompress archives or claim to scan files for malware. Signature validation and attachment delivery are not antivirus scanning. Keep uploaded content untrusted when opening it outside the application.

## Storage lifecycle and hosting

Removal first revokes metadata access, then attempts deletion through the Storage API. Capacity is released only once Storage no longer contains the object. File-list requests run bounded service-only housekeeping for removed objects and upload reservations older than 15 minutes. A storage outage can delay physical cleanup, while the download remains denied. There is no scheduled cleanup job in this delivery slice; active file-library requests drive retries.

The server-only Supabase secret is needed for private object writes/downloads and housekeeping. It remains in ignored environment configuration and is never sent to the browser. This is implemented for the current Node runtime with bounded upload buffering; a future host must support the configured 20 MiB request size or use an appropriately designed resumable upload flow.

## Validation

The full regression suite passed: 94 tests, including database access, Storage policy isolation, quotas, upload bursts, retries, garbage collection, production MFA, file-type validation, safe attachment downloads and component interactions. Five focused component tests then passed after adding the private-project sharing guard. TypeScript, lint and production build checks passed.

Real authenticated API tests used temporary founder/client accounts and the hosted Storage bucket: client PNG upload → founder download → private PDF upload → explicit sharing → byte-identical client download. They also confirmed private deliverables are absent from client lists, public/anonymous downloads fail, share retries advance the revision once, unsharing and removal stop downloads, and revoking membership blocks an already signed-in client. Temporary objects, records, accounts and credential files were removed afterward.

Browser automation for the full upload flow was rejected by automatic approval review. Real transfers were verified through the authenticated application API, and upload/retry/share/cancel/project-switch controls were verified with component interaction tests. This does not claim an end-to-end browser test of the native file picker on physical devices.

Supabase advisors flag the new authenticated SECURITY DEFINER file RPC alongside the existing guarded RPCs. Its exposure is intentional: the function checks membership, founder/MFA status, action and record scope before accessing private data. Browser access to the housekeeping RPC remains revoked. See the [Supabase function-permission advisory](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) when reviewing future permission changes.
