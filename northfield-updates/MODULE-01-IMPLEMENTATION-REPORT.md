# Module 01 implementation report

## Outcome and review boundary

Module 01 source and additive SQL are prepared. File 13 is owner reported applied and file 14 is owner reported metadata validation passed. Hosted workflow and provider delivery acceptance remain pending. The agent executed no hosted SQL or real mail.

The owner's supplied validation confirms two RLS tables, zero invalid mappings, denied anonymous onboarding/recovery execution, allowed authenticated onboarding execution and denied direct authenticated mapping inserts. Both functions are SECURITY DEFINER with empty search paths. This supersedes pending application/metadata wording in the original implementation-stage sections below. No repeat SQL is needed. SQL Editor application does not establish migration-ledger registration.

The branch is `codex/module-01-identity`, based on `9cfb03b919c0cf6839f865274c34d7152de5f06d`. The existing Module 00 documentation and owner service-page/media/component changes were retained. Module 02 remains outside this implementation.

## Source changes

| Files under frontend/ | Behavior |
| --- | --- |
| `src/lib/profile-contract.ts`, `src/components/app/ClientProfileForm.tsx` | Full name, business name and valid phone required for registration/profile save. Business limit is 100 to match organisations. Phone separators are removed consistently by the shared UI/server schema. City stays optional. Existing stored profiles remain readable without destructive backfill. Phone is contact information. |
| `src/lib/auth.server.ts`, `src/routes/login.tsx` | Server checks matching confirmation for signup and recovery password save. Signup fallback refuses immediate-session access. OTP still uses existing signed challenge, expiry and rate limits. Successful client auth resolves onboarding transactionally. Founder default and AAL2/local exception remain. Forgot password uses provider recovery links. Password mutation requires a recovery grant and consumes its nonce before calling Auth. Successful changes request global session sign-out. |
| `src/lib/brevo-otp.server.ts` | Existing signup/resend provider retained. Added recovery generateLink and Brevo delivery. The provider token hash is consumed by verifyOtp on the fixed application callback. Unknown accounts receive the same recovery-request success message. Provider problems use generic errors. No tokens or links are logged by these additions. |
| `src/lib/recovery.server.ts` | Signed ten-minute HTTP-only, SameSite Strict recovery cookie bound to the verified account, secure on HTTPS. A private database nonce ledger prevents replay/concurrent password changes. Invalid, expired or forged grants fail closed. |
| `src/lib/auth-destination.ts` | Shared allowlist accepts cart, project brief, booking and UUID invoice checkout paths. External URLs, arbitrary paths and sensitive extra query parameters are rejected. Auth requests/callbacks carry the allowlisted destination across signup OTP and MFA. Recovery returns to login after password change. |
| `src/lib/space.server.ts` | Uses the trusted primary mapping for default workspace, then fetches current RLS-visible organisations. It preserves the existing explicit authorised organisation navigation for Module 02. There is no first-organisation fallback. |
| `src/components/app/AuthGate.tsx`, `LiveClientSpace.tsx` | Existing incomplete profiles receive a completion prompt. Ambiguous default workspace shows an assignment message. Existing work and personal purchases remain accessible through their current authorization paths. |
| `src/test/auth.test.ts`, `onboarding.test.ts`, `recovery.test.ts` | Direct API contact/confirmation checks, ordinary-session password denial, verified recovery grant, invalid provider token, signed-cookie expiry/forgery, destination restrictions and local SQL onboarding/idempotency/role tests. |

## SQL and data preservation

Canonical migration `frontend/supabase/migrations/20261216060000_identity_onboarding.sql` matches `manual-sql/13-identity-onboarding.sql`. It adds private RLS-protected `account_workspaces` and `recovery_uses`, plus authenticated `account_workspace()` and `consume_recovery(uuid)`. Direct table access and anonymous execution are denied. Functions use SECURITY DEFINER, explicit Auth identity and empty search paths.

Onboarding locks the verified caller's Auth row to serialize retries. Founder accounts bypass client provisioning. A single legitimate membership is mapped with its existing owner/member role. Multiple memberships return assignment_required. A new verified account with a complete profile creates its own organisation and owner membership, with an idempotent mapping. User input supplies a display name only. There is no organisation ID parameter, domain matching or name-based tenant claim. A mapping whose membership was removed returns assignment_required and cannot recreate access.

The existing Auth contact-link trigger runs before application onboarding, preserving pending founder assignments. Concurrent founder access changes remain subject to their existing transaction and role checks. Local tests cover serialized concurrent retry calls in PGlite. True multi-connection hosted contention remains an acceptance step after owner application.

The migration adds empty tables and functions. It changes existing records only when the authenticated application later performs onboarding. There is no historical backfill, deletion or role elevation.

Owner sequence and expected results are in [SQL instructions](../manual-sql/IDENTITY-ONBOARDING.md). Run file 13 once, then [file 14 validation](../manual-sql/14-identity-onboarding-validation.sql) after success. Return the combined JSON or exact error. Both files are prepared locally. No completed migration should be replayed.

## Acceptance coverage

| Requirement | Evidence and remaining gate |
| --- | --- |
| Required trimmed business/phone/name, password and consent | Shared schema and HTML required fields, direct signup tests and confirmation check. Phone normalizes to optional leading plus and 7–15 digits. Existing 12-character password minimum and 128 maximum retained. |
| Verified OTP before client actions | Existing identity rejects unconfirmed accounts. Signup fallback immediate session is signed out and denied. Existing OTP issue/challenge/rate tests retained. Provider-driven expiry and delivery still require authorized provider acceptance. |
| One workspace, legitimate assignment, isolation | Transactional local SQL tests cover unverified denial, repeated/concurrent retries, member-role reuse, ambiguous memberships and least privilege. No client-provided target organisation enters onboarding. |
| Recovery link, valid context, expiry, replay and forged requests | Provider contracts verified, callback errors fail closed, signed cookie tested, one-use SQL ledger tested, valid grant tested through API, ordinary-session password change denied. Existing cross-origin Auth denial tests retained. |
| Safe intended destination and founder MFA | Central allowlist rejects external/arbitrary URLs. Existing founder assignment/MFA and guarded local-access tests retained. Module 03 will wire public form/checkout handoff. |
| Existing accounts | Profile reader preserves old values, prompt encourages completion, existing tenant role/access retained. Strict retroactive access gating remains an owner decision. Existing memberships, invoice and purchase records are untouched by the migration. |
| UI preservation | Existing PageIntro, ProfileFields, form layout, actions, typography, theme and auth composition reused. Responsive captures are linked below. |

## Verification and screenshots

Fresh full local suite passed **204 tests across 43 files**. After further recovery tests, the focused Auth/onboarding/recovery run passed **27 tests across 3 files**. Typecheck and lint passed after moving two temporary Module 00 browser snippets to text files. The production build passed. Final post-adjustment checks are recorded below.

The later focused Auth/Brevo/onboarding/recovery command passed **34 tests across 5 files**. After adding explicit wrong-OTP and verified-onboarding destination regressions, Auth/onboarding/recovery passed **29 tests across 3 files**. Final typecheck, lint, diff whitespace check and production build passed. The manual application file and canonical migration have matching SHA-256 hashes.

The final focused run including the new mocked recovery-email transport checks passed **35 tests across 4 files**. It verifies the provider token hash reaches only the fixed callback and unknown recovery addresses cause no email request. The isolated browser and Node preview were stopped after capture.

The isolated built preview used synthetic provider responses, no server secrets and disabled subscription/mail workers. Existing preview processes were left alone. Auth screenshots cover login, registration and password-reset forms at 320/390/768/1024/1440 CSS px. All 15 measurements showed zero document-level horizontal overflow. Forgot password was also opened through the existing button. No real Auth request or provider email was submitted. Before references remain in Module 00's screenshot folder.

- [Measurements](../frontend/output/playwright/module-01/results.json)
- [Registration phone](../frontend/output/playwright/module-01/signup-390.png), [tablet](../frontend/output/playwright/module-01/signup-768.png), [laptop](../frontend/output/playwright/module-01/signup-1440.png)
- [Login phone](../frontend/output/playwright/module-01/login-390.png), [password reset phone](../frontend/output/playwright/module-01/recovery-390.png), [Forgot password](../frontend/output/playwright/module-01/forgot-password-1440.png)

## Provider and deployment caveats

Supabase email confirmation, approved callback URLs and recovery token expiration must be configured consistently. The existing server-only provider variables and NORTHFIELD_OTP_SECRET are required. Brevo mode sends a provider-generated single-use token hash to the app callback. The fallback provider retains its PKCE exchange and checked recovery redirect type. Configure proxy logs to redact callback query tokens. Email security scanners can consume one-use links, in which case the client requests a fresh link.

The app's password-change grant expires after ten minutes from callback verification. Email token expiry is controlled by Supabase. A failed password mutation consumes its grant and requires a fresh recovery link. Global sign-out follows successful update. Existing issued JWT behavior is governed by Supabase's session policy.

Application deployment depends on file 13. Before it is applied, onboarding and password mutation calls fail closed. Hosted sign-in, concurrent sessions, pending assignment linkage, valid/expired/replayed provider links and real mail delivery remain unverified in this stage. No production readiness claim follows from local evidence.

Existing multi-membership accounts need owner-approved primary assignment. Module 01 returns an explicit assignment state and preserves existing authorised navigation. Existing accounts receive a completion prompt without stricter retrospective gating. These are the compatibility choices made for owner review.

Provider contracts were checked against [Supabase generateLink](https://supabase.com/docs/reference/javascript/auth-admin-generatelink) and [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp).
