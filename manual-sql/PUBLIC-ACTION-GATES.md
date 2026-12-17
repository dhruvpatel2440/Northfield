# Module 03 SQL Editor instructions

File 19 is owner reported applied, inferred from the supplied post-migration metadata, and file 20 is owner reported metadata validation passed. All inspected grants, RLS and function settings match expectations. Ownership rows are zero and unlinked legacy requests are three, consistent with retained historical data before new verified submissions. The instructions below remain for reference. This checkpoint requires no repeat SQL. Hosted signed-in/provider acceptance remains pending.

Dependencies are the existing migration chain through Studio, Module 01 onboarding and Module 02 scope enforcement. Their owner-reported checkpoints remain complete. File 18's approved primary assignment remains complete.

1. Open a new SQL Editor query in the existing project.
2. Review and run the full `19-authenticated-public-actions.sql` once.
3. Expect a successful transaction, commonly “Success. No rows returned.” Return the exact error before retrying if any statement fails.
4. After success, run `20-public-action-validation.sql` in a separate query.
5. Return `northfield_public_action_check`.

| Field | Expected |
| --- | --- |
| ownership_rls | true |
| anonymous_intake | false |
| authenticated_intake | false |
| service_verified_intake | true |
| service_legacy_intake | false |
| service_pre_studio_intake | false |
| direct_actor_insert | false |
| direct_request_insert | false |
| anonymous_checkout | false |
| authenticated_checkout | true |
| preserved_checkout_execution | false |
| ownership_rows | Initially 0, increases through ordinary verified submissions |
| unlinked_legacy_requests | Existing historical count, potentially greater than zero |

The functions array contains `northfield_submit_verified_intake` and `billing_action`, both SECURITY DEFINER with empty search paths.

Canonical migration is `frontend/supabase/migrations/20261216090000_authenticated_public_actions.sql`. File 19 matches it exactly. SQL Editor application and migration-history registration remain separate.

## Effect and dependencies

The single transaction adds private `intake_actors` with RLS and denied direct access. The application obtains verified identity through Supabase Auth and invokes a service-only intake function with that actor. SQL independently checks the stored verified email and request ownership. A different actor cannot reuse a request key. A legacy unlinked request key cannot be claimed by a new caller. The original lead/meeting triggers, pause rules, rate limits, retries, intake source/history and outbox remain inside the installed implementation.

Direct service execution of the old intake function is revoked. Browser roles already lack direct intake/table writes. This closes the old entry while permitting only the new actor-bound server path.

The installed public billing mutation function moves into the private schema behind the new price-review wrapper. Its direct execution is revoked. The new public function preserves its signature and delegates all non-checkout operations to the installed implementation. New checkouts require reviewed per-product integer-paise prices. Product rows are locked through snapshot creation. Changed prices return price_changed before invoice creation. Confirmed retries keep their original invoice despite later catalogue changes. Existing scope, independent bank reconciliation, quote, refund and fulfillment rules remain inside the preserved function.

No historical records are backfilled, removed, repriced or reassigned. No mail, job, provider setting, product sale flag or merchant price is changed by this migration. Legacy unlinked requests are expected and remain intact.

## Application rollout and forward fix

The new application intake path depends on file 19. The new checkout request body includes expected_prices. Use the updated app with this migration and refresh cached app tabs. Old checkout clients receive a validation failure for new invoices until refreshed. Confirmed original requests retain the old idempotency records.

Intake always uses the existing hosted application database through its trusted server transport. The historical standalone local PGlite fallback was removed from the application path. New tests use independent mocks and isolated PGlite fixtures.

If a run fails, inspect its exact error and transaction outcome before retrying. Preserve the private implementations and ownership rows when preparing a forward fix. Removing the ownership table or restoring unscoped intake access would discard the new authorization boundary.

After owner metadata validation, hosted authenticated submission, duplicate retries, browser return and provider acceptance require explicit authorized account testing. The agent has executed no hosted SQL or live test mail.
