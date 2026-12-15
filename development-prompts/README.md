# Northfield Studio development prompts

> Current implementation: the app has progressed beyond the original demo frontend. Read [the handoff](../NEXT-ACCOUNT-HANDOFF.md), [current development evidence](../DEVELOPMENT-PROGRESS.md) and feature documents before interpreting the older setup/prototype descriptions below. The existing React/TanStack implementation remains the chosen codebase.

Start with [00 Master build prompt](00-master-build-prompt.md). Give your coding agent the master prompt, [shared platform contracts](platform-contracts.md), and the prompt for the module you want implemented. Keep this folder in the project so the agent can read the linked files. For a frontend prototype, use the separate [Lovable frontend prompt](lovable-frontend-prompt.md).

The unpublished [Northfield Studio prototype in Lovable](https://lovable.dev/projects/5048f3ea-9cf7-4d2d-b35d-f88287fad54f) contains the opening hero and page shells. Lovable stopped at the workspace credit limit. The [frontend brief](lovable-frontend-prompt.md#resume-the-existing-lovable-prototype) includes a continuation prompt for that project.

The [completed local frontend](../frontend/README.md) builds on the saved Lovable hero and includes the rest of the public site and both demo workspaces. It is ready to run with local sample data.

## Build order

| Order | Prompt | Result |
| --- | --- | --- |
| 00 | [Technical foundation](modules/00-foundation.md) | App scaffold, database migration workflow, shared UI and host compatibility |
| 01 | [Brand, responsive UI and cinematic homepage](modules/01-cinematic-frontend.md) | Original Northfield identity, six-chapter 3D landing page and mobile fallback |
| 02 | [Web services, portfolio, pricing and lead capture](modules/02-public-sales.md) | Search-ready case studies, service pages, pricing, booking and project briefs |
| 03 | [Identity, tenancy and private files](modules/03-identity-and-tenancy.md) | Auth, invites, role checks, RLS and controlled file access |
| 04 | [Northfield Space](modules/04-client-space.md) | Client projects, milestones, websites, files, approvals and support |
| 05 | [Northfield Console](modules/05-admin-console.md) | Founder CRM, publishing, operations and reporting |
| 06 | [Manual UPI billing and subscriptions](modules/06-billing-and-upi.md) | Invoices, reconciled payment approval, refunds and manual renewals |
| 07 | [Northfield Market](modules/07-market-and-library.md) | Canva catalog, order flow, entitlements and private buyer library |
| 08 | [Northfield Design](modules/08-design-services.md) | Design briefs, quotes, revisions, approvals and delivery |
| 09 | [Brevo and meetings](modules/09-communications-and-meetings.md) | Verified transactional mail, reminders, meeting requests and shared notes |
| 10 | [QA, hosting and launch](modules/10-launch-and-qa.md) | End-to-end verification, staging, recovery, production gates and operating cadence |

Run modules in order for a fresh build. Module 02 persists leads and enqueues notifications immediately. Its live mail and meeting acceptance checks close in Module 09 after provider setup. Module 05 introduces the Console shell and reporting interfaces. Modules 06–09 fill in the billing, market, design and comms screens backed by real data.

## Source map

Based on [Northfield Studio Complete Project Blueprint v1.0](../Northfield_Studio_Complete_Project_Blueprint.pdf), dated 11 December 2026. Page references use PDF page numbers.

| Pages | Where the plan is carried into the build |
| --- | --- |
| 1–3 | Master prompt and this index cover the studio identity, five product areas, audience and early-client capacity. |
| 4–6 | Module 01 and Lovable cover the brand, orbital motif, six chapters, rendering budgets and fallbacks. |
| 7–8 | Modules 02 and 08 cover public routes, conversion, portfolio, web and custom design services. |
| 9–10 | Modules 02, 06, 07 and 08 cover proposed pricing, Canva products, commercial caveats and economics. |
| 11–12 | Modules 04–05 cover Space and Console, membership-scoped work and founder operations. |
| 13–15 | Modules 00, 03, 06–07 and the shared contracts cover hosting, data model, access, manual UPI and fulfillment. |
| 16–17 | Modules 03, 06, 09–10 cover Brevo, meetings, privacy, security and reliability. |
| 18–20 | The master prompt and Module 10 cover phases, acceptance, costs, launch, risk and founder decisions. |

## Decisions to take into implementation

- Baseline from the blueprint is one Next.js application and one Supabase project per environment, with separate staging and production data. Cloudflare Workers is the budget-first candidate. Confirm adapter compatibility in Module 00. Lovable is a frontend prototype and component source.
- The prompts propose exact private paths, state identifiers, role names, test viewports, and queue and refund mechanics where the PDF leaves implementation open. Treat them as defaults and record substitutions before dependent work starts.
- Pricing and pack names are proposed seed data. Use published values only after the founder confirms them, and require actual products and permission-cleared media before enabling purchases.
- Keep provider credentials, merchant configuration, real pricing decisions, name/domain clearance, legal terms, asset rights, and launch reliability in the [release decision list](modules/10-launch-and-qa.md#founder-decisions-before-production). Local development can proceed with clearly labeled synthetic fixtures.
