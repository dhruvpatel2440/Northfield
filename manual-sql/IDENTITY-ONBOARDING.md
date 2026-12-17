# Module 01 SQL Editor instructions

File 13 is owner reported applied and file 14 is owner reported metadata validation passed. The owner supplied the expected result. The execution instructions below are retained for reference. This checkpoint requires no repeat SQL. Hosted workflow and provider acceptance remain pending.

Dependencies include the existing identity, Client Space, founder/contact linkage and private schema migrations already recorded in STATUS.md. Keep those applied migrations intact.

1. Open the existing Supabase project's SQL Editor.
2. Open `13-identity-onboarding.sql` locally, review and copy its full contents into a new query, then run once.
3. Expect a successful transaction. It adds two private RLS tables and two authenticated RPCs. It does not backfill, delete or reassign existing records.
4. Only after success, run `14-identity-onboarding-validation.sql`. Return `northfield_identity_check` or the exact error.
5. Expect tables 2, anonymous_onboarding false, authenticated_onboarding true, anonymous_recovery false, direct_mapping_write false, invalid_mappings 0. Both functions should be security definer with an empty search_path.

The canonical migration is `frontend/supabase/migrations/20261216060000_identity_onboarding.sql`. File 13 matches it exactly. SQL Editor application is separate from migration-history registration.

At runtime, a verified caller's Auth row is locked while its workspace mapping is resolved. A single existing membership keeps its role. New complete profiles create a separate organisation even when the typed name matches another business. Multiple memberships without an established mapping return assignment_required. A removed mapped membership also returns assignment_required. Founder accounts bypass client provisioning. Account metadata supplies only display/contact values.

Existing customers retain access and get a profile-completion prompt. Production gating for their existing work remains an owner decision. No historical contact field is overwritten by the migration. Phone is contact information.

For ambiguous primary assignment, the owner should inspect that account's legitimate memberships and approve one. No browser-facing primary assignment or arbitrary account merge is introduced in Module 01. Prepare an account-specific, guarded operator SQL update only after that decision.

Recovery grants use a signed, HTTP-only ten-minute cookie bound to the verified account, plus an authenticated one-use nonce ledger. The ledger is consumed before password mutation. A failed mutation requires a fresh link. Successful updates request global provider session sign-out. Supabase may allow already issued JWTs until expiry, according to its session policy.

Forward fixes are preferred. Removing the mapping tables would lose onboarding and recovery replay history. Preserve them and their records when disabling a future caller. Back up before structural removal.

## Provider setup

Keep email confirmation enabled in Supabase. Configure the approved app origin, allowed callback URL and provider token expiry. Brevo mode generates a provider recovery token and mails an app callback containing its token hash. Supabase verifyOtp consumes it before the app grants password-change access. The fallback provider uses resetPasswordForEmail and PKCE exchangeCodeForSession, including its verified recovery redirect type. Recovery links and session cookies must be excluded from proxy/access logging. Auth callback responses use no-referrer and no-store.

The existing server-only Supabase, Brevo and NORTHFIELD_OTP_SECRET configuration is required. No provider settings or real mail were changed during implementation. Recovery email uses the current sender and existing server transport configuration. Validate delivery only with explicit owner authorization and an approved inbox.

Provider contracts were checked against [generateLink](https://supabase.com/docs/reference/javascript/auth-admin-generatelink) and [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp).
