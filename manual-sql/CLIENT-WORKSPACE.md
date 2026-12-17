# Module 02 SQL Editor steps

File 15 is owner reported applied, inferred from the supplied post-migration metadata, and file 16 is owner reported metadata validation passed. The owner supplied all expected values and one unassigned multiple-membership account. The instructions below remain for reference. This checkpoint requires no repeat 15/16 execution. Hosted workflow acceptance remains pending.

Optional read-only `17-multiple-membership-review.sql` returns the unresolved account's UUID, founder flag, email verification flag and organisation names/IDs/roles. It omits emails and credentials. Return `northfield_multiple_membership_review` to review whether a client primary assignment is needed. Founder Console access uses its existing privileged path. A client assignment requires the owner's explicit choice of an existing membership before a guarded mapping update is prepared.

## Approved primary assignment

File 18 is now owner reported applied and validation passed. The returned JSON matches the approved dhruv primary mapping, both retained memberships, one audit row, enabled audit RLS and denied direct authenticated audit inserts. The instructions below are retained for reference. This completed checkpoint requires no repeat file 18 or separate canonical audit-table migration on the existing project. Hosted signed-in workflow acceptance remains pending.

The owner supplied file 17's result and explicitly selected dhruv for client 03217a55-7f6b-437c-a922-111983b91326. Run `18-assign-approved-primary-workspace.sql` once in SQL Editor. It includes both the new audit-table DDL and the exact approved mapping in one transaction. The schema-only canonical migration is 20261216080000_workspace_assignment_audit.sql. Apply file 18 only for this operation.

Expect `northfield_primary_assignment_check` with primary_organization `e1ee2b9b-3609-4955-aab0-0f904bfeb1c2`, membership_count 2, qa_owner_membership_retained true, assignment_audit_count 1, audit_rls true and direct_audit_insert false.

The script locks the verified client row and existing memberships and refuses founder accounts, changed role/membership sets, a changed target name or an existing primary mapping. Its private audit records the actual database principal and explicit SQL Editor source. Both owner memberships remain intact. The canonical client resolver then selects dhruv. If any guard fails, return the exact error before retrying. The full transaction rolls back on failure.

The local PGlite check verified the approved assignment, retained memberships, one private audit row, rejection after a role change and atomic rollback of schema/mapping on rejection. The owner's supplied result separately confirms hosted application and the listed validation checks.

Prerequisites are the existing migration chain through Studio and Module 01 file 13. Module 01 files 13/14 are already owner-reported applied and metadata validated. Apply only the new file 15 for this module.

1. In the existing Supabase project's SQL Editor, open a new query.
2. Review and paste the complete `15-client-workspace-scope.sql`, then run it once.
3. Expect a successful transaction, usually “Success. No rows returned.” If an error occurs, return the exact error before retrying.
4. After success, run the complete `16-client-workspace-validation.sql` in a separate query.
5. Return the `northfield_client_workspace_check` JSON result.

| Validation field | Expected |
| --- | --- |
| boundary_count | 11 |
| preserved_count | 9 |
| anonymous_boundary_execution | 0 |
| authenticated_boundary_execution | 11 |
| authenticated_preserved_execution | 0 |
| service_preserved_execution | 0 |
| unsafe_boundary_configuration | 0 |
| invalid_mappings | 0 for intact mappings |
| unassigned_multiple_memberships | Existing account-dependent count, potentially greater than zero |

If invalid_mappings is nonzero, a previously mapped membership may have been removed. The resolver denies that stale scope. Return the result so the owner can review an account-specific forward fix. Unassigned multiple memberships enter the explicit assignment-required state. Preserve those memberships and obtain an owner-approved primary assignment before preparing a scoped operator update.

The canonical migration is `frontend/supabase/migrations/20261216070000_client_workspace_scope.sql`. It matches manual file 15. The migration runs in a transaction. It changes function and policy definitions and moves nine installed business implementations into the private schema, revoking direct execution from browser and service roles. The public RPC names, argument names/defaults and JSON return types remain in place through guarded wrappers. The wrappers call the installed implementations so existing business rules, quote handling, transactional fulfillment, revision checks and notifications remain intact.

Two helpers derive verified canonical membership and constrain billing scope. A private helper checks existing founder assignment/MFA. Direct organisation reads and Client Space record RLS use the canonical resolver. Founders continue through the existing privileged operations and guarded local adapter. Personally purchased Market packs remain buyer-scoped.

No rows are backfilled, deleted, renamed or reassigned by this migration. There is no provider configuration, Cron change, new job or mail dispatch. After application, authenticated app operations may perform the existing Module 01 provisioning as designed.

SQL Editor application and migration-history registration are distinct. The agent has executed only local PGlite/mocked checks. Hosted role/device/workflow acceptance remains separate.

## Forward fix

Preserve the private implementations and existing records. If application or validation fails, capture the exact error and transaction outcome before proceeding. Prepare a focused forward migration. Reapplying file 15 would encounter already-created functions or renamed implementations after a successful commit. Structural removal of these helpers while dependent wrappers/policies remain would break access.
