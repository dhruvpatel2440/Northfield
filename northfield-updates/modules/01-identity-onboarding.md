# Module 01 — Registration, OTP, password recovery and workspace onboarding

**Dependencies:** 00. Implement with master and shared contracts.

## Current code and target
`src/routes/login.tsx`, `register.tsx`, `src/components/app/ClientProfileForm.tsx`, `src/lib/profile-contract.ts`, `auth.server.ts`, `brevo-otp.server.ts`, `otp-limits.server.ts`, `AuthGate.tsx`; identity and founder operations migrations. Existing business name/phone are optional; Brevo signup uses signed email OTP challenges, and Brevo recovery sends a code. Membership is currently trusted-founder provisioned. Retain existing MFA and authentication infrastructure.

## Required behavior
1. Registration: full name, business/organization name, valid phone, email, password, confirmation and consent required; city remains optional. Enforce trimmed values and phone normalization both in the UI and server schema. Preserve existing max lengths and strong password policy; reconcile business name limits with organization schema. Never treat phone as verified merely because it was entered.
2. Verify email via the existing OTP provider before any client business actions. Keep expiry, resend cooldown, rate limits, challenge signature, secure cookies and generic responses. Prevent signup fallback from granting access before confirmed email. Test wrong/expired codes, resend, duplicate account, interrupted OTP, already verified login. No SMS integration unless owner approves.
3. After verified signup, safely create or resolve exactly one isolated workspace. Extend existing provisioning without trusting editable user metadata for roles. Use a transaction and unique onboarding mapping/idempotency guard, avoid duplicate org/membership on retries or concurrent logins. Reuse existing legitimately linked memberships; never match organizations by typed name, email domain or phone. Preserve founder-created pending assignments and member/owner roles. For ambiguous multiple memberships, require owner-approved primary assignment; no arbitrary first org. If signup is intended to remain founder-approved, use an explicit pending state rather than granting existing tenant access.
4. Add an explicit Forgot password action. Email a provider-generated, time-limited single-use recovery link using current Brevo/Supabase configuration; adapt verified callback and recovery-session checks. Avoid logging links/tokens; prevent open redirect and enumeration. Only allow password change through valid recovery context for this flow, confirm password, then return to login and handle sessions according to provider behavior. Keep founder MFA mandatory after sign-in. Verify actual provider callback contracts before implementation.
5. Preserve safe intended destination for checkout/form return, including OTP transitions. Use same-origin allowlisted routes, no arbitrary redirect URLs; don't store credentials or sensitive draft data in URL. Default verified client to `/space`, founder to `/console` after MFA. Module 03 completes public handoff.
6. Existing accounts missing required fields should be prompted to complete profile without losing historical purchases, invoices, projects or recovery access. Decide onboarding gating with owner; preserve legitimate access and avoid destructive backfill.

## UI mandate
Keep existing login/register composition, PageIntro, form fields, button hierarchy, typography, sidebar and theme. Change labels, required markers, validation/error copy and add OTP/recovery controls using existing primitives. Do not redesign auth pages. Make OTP paste and keyboard navigation work, support pending/resend/expired states.

## Database and security
Inspect `founder_admins`, `organizations`, `memberships`, existing pending-client linkage and auth triggers/RPCs. Add only necessary onboarding/primary membership mapping and transactional function, with internal actor verification and least privilege. No public role assignment to an existing org; no service secrets client-side. Keep RLS and founder admin MFA. Provide additive migration and owner-run validation if needed; do not run hosted SQL or send real mail.

## Acceptance
- Missing/blank business or phone rejected by both UI and direct API; valid registration verified before access.
- Concurrent signup/onboarding retries produce one account workspace; existing assignment never duplicated or elevated.
- Client A cannot claim B's workspace by typing B's name or passing B's ID; multi-membership is explicit.
- Recovery valid/expired/replayed/forged links and cross-origin redirects tested; no account enumeration; founder MFA stays required.
- Profile existing-user compatibility, verified destination and guest denial regression tests pass.

**Deliver:** source diff, auth/onboarding tests, migration + owner SQL if needed, provider setup caveats, screenshots and verification report.
