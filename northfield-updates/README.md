# Northfield Studio | Client & Founder Upgrade Pack

**Purpose:** Incremental implementation prompts for the nine-page owner notebook and subsequent founder/client review. These are instructions to a coding agent, not completed features, migrations, or a new UI specification.

**Repository:** https://github.com/dhruvpatel2440/Northfield.git  
**Reviewed baseline:** `main`, tree `9cfb03b919c0cf6839f865274c34d7152de5f06d` (verify current HEAD before editing).  
**Design mandate:** Preserve the current production-shaped Northfield frontend and UX. No redesign, theme change, template replacement, or framework migration.

## How to use

1. Extract this folder into the repository as `development-prompts/updates/` (or keep it separately and attach the files to your coding agent). Do not replace the original development prompts.
2. Start with `MASTER-UPDATE-PROMPT.md` and `SHARED-CONTRACTS.md`. Give the agent those two files and exactly one module at a time. Complete its exit gate before proceeding.
3. Work on a dedicated branch. Review each code diff and test report. For migrations, run only the new owner-reviewed SQL in Supabase SQL Editor yourself, then provide the validation output. Do not reapply historical SQL.
4. Use the final module for end-to-end checks; do not assume local tests prove production readiness.

## Implementation order

| Order | Prompt | Depends on | Outcome |
|---|---|---|---|
| 00 | [Baseline and preservation](modules/00-baseline-and-preservation.md) | — | Current source/SQL/UI evidence and safe work plan |
| 01 | [Identity and onboarding](modules/01-identity-onboarding.md) | 00 | Required profile fields, email OTP, recovery link and workspace resolution |
| 02 | [Client workspace](modules/02-client-workspace.md) | 01 | Remove organization selector; own data, profile, files and remaining client modules |
| 03 | [Public action gates](modules/03-public-action-gates.md) | 01, 02 | Guest browse only; authenticated form and checkout handoff |
| 04 | [Founder template products](modules/04-founder-template-products.md) | 00, 01 | Dynamic product CRUD and database-backed catalog |
| 05 | [Shared payment engine](modules/05-shared-payment-engine.md) | 01, 04 | Common checkout, invoice QR, proof and founder reconciliation |
| 06 | [Plans and subscriptions](modules/06-plans-subscriptions.md) | 01, 05 | Founder plan CRUD, custom offers, self-service and expiry access |
| 07 | [Template orders and library](modules/07-template-orders-library.md) | 03, 04, 05 | In-dashboard marketplace/cart/orders and verified library |
| 08 | [Design requests](modules/08-design-requests.md) | 01, 02, 05 | Existing or independent design brief; preserve delivery lifecycle |
| 09 | [Meetings and notes](modules/09-meetings-notes.md) | 01, 02, 03 | Embedded booking and bilateral invitations |
| 10 | [Notifications](modules/10-notifications.md) | 05–09 | Role-scoped categorized in-app inbox, existing mail queue preserved |
| 11 | [Founder activity log](modules/11-founder-activity-log.md) | 01–10 | Central audit projection and pagination |
| 12 | [System PDFs](modules/12-system-pdfs.md) | 05, 06, 07 | Secure invoices, receipts and subscription confirmations |
| 13 | [Integration QA and release](modules/13-integration-qa-release.md) | 00–12 | Regression, authorization, responsive and owner-run database gates |

## Notebook coverage map

| Requested area | Module(s) |
|---|---|
| Founder/client distinction; mandatory business and phone, OTP, forgot password | 01 |
| Public landing page read-only for visitors; login before checkout/forms | 03, 07, 09 |
| Overview, profile, websites, projects, files, communications, support, analytics; no organization selector | 02 |
| Design requests: shared project or new design, long objective, two-panel sketch | 08 |
| Meetings & notes: book inside dashboard; invite founder and client | 09 |
| Subscription: all plans, temporary checkout, exact amount QR, UTR/screenshot, verification, expiry | 05, 06, 12 |
| Billing: remaining days, billing history, PDFs | 06, 12 |
| Template orders/cart and My Library | 04, 05, 07 |
| Founder template CRUD, payment verification, keep Offer Project Quote | 04, 05 |
| Founder plans and renewals, custom offers | 06 |
| Founder meetings, activity log, categorized notifications on both sides | 09, 10, 11 |
| System-generated aesthetic PDFs | 12 |

## Decisions to confirm, not silently impose

- Email OTP for signup (phone is required contact information, not SMS-verified unless separately requested).
- Self-signup creates a private workspace for that verified account only, or reuses an already legitimately assigned membership. Handle existing multi-membership accounts explicitly; do not choose the first organization or merge by name/email domain. Preserve existing founder approval paths.
- Keep current plan durations/prices and renewal policies unless the owner changes them. Proposed default: access to subscription-only features ends at paid-through date; seven-day grace can remain a renewal recovery window. Confirm a feature entitlement matrix and grace policy before enabling enforcement in production.
- UTR is recommended as mandatory for ordinary reconciliation, screenshot optional; if screenshot-only is desired, keep it pending until founder obtains and matches an authoritative bank reference. A local QR timer cannot prevent later bank transfers. No payment provider, new pricing, or paid service is authorized by these prompts.
- Archive products/plans with history rather than deleting referenced records. PDFs beyond core commercial documents are optional; tax identity must come from the owner.

## Evidence limits

The earlier review inspected the full GitHub directory tree, relevant source, migrations, theme tokens and progress records, not every line of every file or the running hosted database. These prompts are a plan based on those findings. Module 00 requires verifying the actual current branch and runtime before changes. No repository or database has been modified by creating this pack.
