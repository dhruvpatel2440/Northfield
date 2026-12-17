# Module 08 — independent design requests and long briefs

Prepared 16 December 2026. Owner file 30 metadata received and passed; file 29 is inferred applied. All expected values match and integrity/private-access counts are zero. Two legacy requests are retained and zero standalone requests is expected. No repeat files 29/30, cleanup, seed or backfill is needed. Hosted workflow acceptance remains pending. The agent executed no hosted SQL or cloud changes. The execution steps below are retained for reference.

## SQL Editor steps

Dependencies: the existing design/file/notification/billing workflow (including owner-validated original design files 09/10), Module 01 onboarding, Module 02 primary-workspace scope and Modules 05–07 billing wrappers. File 28 metadata was supplied successfully. Do not replay files 01–28, reinstall the scheduler or seed a project for this migration.

1. In the existing Northfield Supabase project's SQL Editor, create a new query using the administrative role. Paste **all** of [29-independent-design-requests.sql](29-independent-design-requests.sql), including `begin;` and `commit;`.
2. Run once. Expect **Success. No rows returned**. The migration is one transaction. On error, return the exact error before retrying or running file 30. Do not run selected fragments or replay a successfully committed migration.
3. After success, create a separate query containing all of [30-independent-design-validation.sql](30-independent-design-validation.sql). It is read-only and returns `northfield_independent_design_check` JSON.
4. Send that complete JSON. It contains metadata/counts only; no private brief, customer detail, bank reference, file key or feedback is selected.

Canonical migration: [20261216140000_independent_design_requests.sql](../frontend/supabase/migrations/20261216140000_independent_design_requests.sql), identical to file 29. Run only one copy. Both have SHA-256 `8256A7A96F2D41667123C502DE857B90A1665364AF66AEB4DCE65830FB7FF791`. SQL Editor application is distinct from migration-history registration.

## Expected file 30 result

| Field | Expected |
| --- | --- |
| project_kind_column | true |
| request_mode_column | true |
| brief_constraint | CHECK with length between 20 and 100000, and trimmed meaningful minimum 20 |
| standalone_unique_index | true |
| project_scope_fk | true; existing composite project/organisation FK retained |
| private_tables_rls | 3 |
| direct_private_access | 0 |
| anonymous_action / anonymous_workspace | false / false |
| authenticated_action / authenticated_workspace | true / true; internal membership/owner/founder/MFA checks remain |
| preserved_boundary_execution | 0 |
| cross_org_requests | 0 |
| invalid_standalone_projects | 0 |
| orphan_design_projects | 0 |
| invalid_briefs | 0 |
| legacy_requests | Informational count of existing/shared-project requests; retained |
| standalone_requests | 0 immediately after migration, unless ordinary new requests have since been submitted |
| file_history_trigger | O |
| notification_kinds | 2 |
| local_adapter | true; existing guarded adapter retained |
| functions | Two functions; each security_definer true with configuration containing search_path="" |

If a grant, constraint or integrity value differs, return the result for a targeted forward correction. Do not delete requests/history or manufacture a project to make validation pass.

## Chosen project strategy

Each standalone request creates a dedicated project and request in one transaction, using the client's server-resolved primary organisation. Existing project publication is required by the established file, billing quote, review, delivery and notification paths; the container is therefore published to that same organisation, with only client-supplied title/deadline and a neutral design-scope message. It is marked `project_kind='design'`. It is not a website/hosting purchase and contains no founder-private data.

The original required composite `(project_id, organization_id)` foreign key is retained. A partial unique index permits one standalone request per dedicated container. Managed design projects are excluded from the reusable shared-project picker, while their request/file history remains accessible through the original permission boundaries. The generic project surface may show the container; the design request's lifecycle is authoritative for its design progress. No nullable-project cascade or alternate file relation was introduced.

Existing projects receive `project_kind='client'`; existing requests receive `request_mode='existing'`. Historical text, statuses, scopes, invoices, dates and history are not rewritten or fabricated. New standalone containers are created only by an ordinary authorised request after application, not by the migration itself. No membership is granted or organisation created automatically for an ambiguous/unassigned account.

## Bounds, transactions and unchanged rules

- New briefs allow up to **100,000 Unicode characters/code points**, with at least 20 meaningful characters. Brief text is stored exactly; leading/trailing whitespace and line breaks are not destructively trimmed. The textarea has no native maxlength/paste truncation or live length counter; explicit review gives an actionable validation error and preserves the draft.
- The complete request JSON is limited to **1,250,000 bytes** at HTTP and direct-RPC boundaries. UTF-8 and JSON escaping count toward this bound. Non-request actions retain their existing 24,000-byte HTTP bound and existing scope/note limits. Larger reference documents use the current guarded file upload, up to its existing 20 MiB per-file limit and supported signatures.
- The existing **five new requests per actor per minute** limit applies to both paths. Actor/request-key locking and canonical input comparison make retries repeat-safe. Validation/rate checks run before container creation. Project, request, history, event, operation and audit writes commit together; a write failure rolls them all back.
- Clients omit organisation selection; the RPC resolves the primary workspace from trusted mappings/membership, rejects conflicting supplied scope, and retains member request versus owner acceptance/approval rules. Founders still choose the client and require existing production MFA. New wrappers use empty search paths/qualified SQL; preserved implementations deny browser/service execution.
- Non-request actions delegate to the existing design lifecycle. No price, license, revision allowance, refund/cancellation policy, banking rule, notification schedule, bucket, job, secret or provider hook is changed. Independent payment verification and actual credit are still required before paid work starts. Zero-price acceptance remains supported. Version/file history protections remain.

After the request is saved, the UI offers **Add reference assets to saved request**, opening its existing file library. Upload failure is recoverable without resubmitting the brief or creating another project. Existing project references must be published/authorised; private/other-project draft files are rejected by the original lifecycle.

Apply/validate before activating the new build against hosted Supabase. Hosted signed-in storage/payment/provider and real-device acceptance remain separate after the owner returns file 30. No destructive rollback is supplied: retain financial/design history and prepare a focused forward fix if needed. Synthetic local tests do not establish hosted provider acceptance.
