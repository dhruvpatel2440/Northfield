# Module 00 implementation report

## Scope and repository

Module 00 establishes a preflight for the existing application. It uses the update pack's baseline module and shared contracts, with the original foundation prompt as historical context. The active stack is React 19, TypeScript, TanStack Start/Router, Vite 8, Tailwind 4, Motion, Nitro's Node server preset and Supabase. The deployment configuration and CI use Node 24.12.0.

- Starting branch was `main` at `9cfb03b919c0cf6839f865274c34d7152de5f06d`, aligned with the locally recorded `origin/main`. The working branch is `codex/module-00-baseline` at the same HEAD. Recent local commits are `9cfb03b` (notification card test), `028c7de` (CI lockfile), `58470c2` (system development) and `8b38c1c` (subscriptions and renewals).
- At entry, `frontend/src/components/site/ServicePage.tsx` was modified. `My Work/`, `frontend/public/media/design-prints/`, `frontend/src/components/site/ServiceModel.tsx`, `frontend/src/components/site/service-model.css`, `frontend/src/components/ui/tilted-grid-hero.tsx`, and `northfield-updates/` were untracked. The baseline includes these source changes where used by active routes.
- Deliverables are this report, an entry in `DEVELOPMENT-PROGRESS.md` and local browser evidence. Application source, lockfile and migrations received zero edits. No hosted SQL, remote test data, email, deployment, push or dependency upgrade occurred. Manual SQL status is unchanged.
- Review covered the active route tree, workspace and public components, server handlers and contracts, migration chain, tests, feature notes, CI, and the design kit catalogue. Historical credential-bearing scripts and files were excluded. This is a source and local runtime baseline, with hosted status attributed separately.

## Runtime and visual baseline

`src/routes/__root.tsx` supplies the document shell. Public paths are `/`, `/work`, `/work/$slug`, `/services/web`, `/services/design`, `/market`, `/market/$slug`, `/market/collections/$slug`, `/pricing`, `/about`, `/legal`, `/start`, `/book`, `/cart`, `/checkout`, `/checkout/reference`, `/checkout/status`, `/login` and `/register`. Protected routes are `/space` and `/console` with validated tab search, plus legacy section aliases. `src/server.ts` dispatches API routes, Auth, health and discovery, guards both workspace route families before SSR, and adds response hardening. CI performs clean install, typecheck, lint, tests with two workers and build. It sets both workers and indexing off.

| Surface | Active visual baseline |
| --- | --- |
| Global | `styles.css` uses Space Grotesk for display and Inter for body. Core tokens are ink `#151710`, ivory `#f4efe4`, lime `#d8fa35`, lavender `#b8a0f3`, coral `#ff8066`, focus ring `#4d32a3` and rule `#c6c2b5`. |
| Public landing and related pages | `.landing-theme` sets background `#f4f3e9`, ink `#24372d`, ivory `#f8f7ef`, card `#fffdf6`, primary `#36542c`, and gradient `#eef3e9 → #f8f7ee → #f4f3e9`. Preserve the SiteHeader glass navigation, landing text reveals, Core fallback/3D, responsive layout and reduced-motion rules. |
| Client Space and Founder Console | Both use `corbel-sales-dashboard.tsx` with distinct workspace config/navigation plus shared `.corbel-console` CSS. Light page `#f7f7ef`, glass `#fffef8ed`, dock `#fffef8f2`, dock ink `#29382a`. Light card bases `#e2edde`, `#e9e1f4`, `#f5e8d6`. Dark page `#171814`, glass `#272920d9`, dock `#1a1c13f1`, foreground `#f4efe4`; dark section fills remain existing gradients. Both overview routes use `WorkspaceOverview` and `FinanceBento`. |
| Workspace primitives | `WorkspaceLayout.tsx` supplies `WorkspaceBoard`, `FormPages`, `RecordPages` and scoped list preferences. `Workspace.tsx` supplies `Panel` and `Status`. Checkout and billing use existing action, form and status primitives. `RetainedViews` keeps visited panels mounted and hidden. Stable IDs and scroll helpers support refresh/navigation. The client tree remounts on scope change and confirmed denial clears or unmounts protected views. |
| Reference kit | `Northfield_Design_Kit/index.html` groups 43 static references by Public, Market, Client and Admin. The implementation's CSS and running pages are the visual baseline. |

Inactive workspace demos include `ClientSpace.tsx`, `FounderConsole.tsx` and `Operations.tsx`. They must not be used as feature entry points. `site/Checkout.tsx` is an active re-export of `LiveCheckout`. The mock modules still power active cart state, product presentation metadata, public fallback content and static plan cards. The Corbel shell also reads the demo audit model for a local recent-activity affordance. The active Founder Activity Log tab reads server records.

## All active workspace tabs

Components are under `frontend/src/components/app/` unless indicated. Endpoints map to the matching `src/lib/*.server.ts` handlers via `src/server.ts` (`/api/site-metrics` also uses `studio.server.ts`). Test references below omit `.test.ts[x]`. A related test indicates coverage at its stated layer. Some tabs have no dedicated UI spec.

### Client Space

| Tab | Active view | Read/write boundary | Existing test evidence |
| --- | --- | --- | --- |
| My profile | `ClientProfileForm` | `/api/auth/profile`, Supabase Auth verified user and own metadata | `auth` |
| Overview | `WorkspaceOverview` via `LiveClientSpace` | `/api/space`, member-scoped projections | `app-routing`, `workspace-layout`; browser capture |
| Websites | `LiveClientSpace` website panel | `/api/space`, published `space_websites` | `websites-migration` |
| Projects | `Projects` in `LiveClientSpace` | `/api/space` projections and `space_action`; file disclosures use `project_files` | `founder-migration`, `project-files-api`, `workspace-file-focus` |
| Design requests | `Design` | `/api/design` → `design_workspace`, `design_action`; shared files via `project_files` | `design-api`, `design-ui`, `design-migration` |
| Meetings and notes | `Meetings` | `/api/meetings` → `meeting_workspace`, `meeting_action` | `meetings-api`, `meetings-ui`, `meetings-migration` |
| Files | `ProjectFileLibrary` | `/api/space` projects; `/api/project-files` → `project_files`, server-only cleanup and storage | `project-files-api`, `project-files-ui`, `workspace-file-focus` |
| Communications | `LiveClientSpace` updates | `/api/space` → shared `space_updates` | `founder-migration`; no dedicated inbox spec |
| Subscription | `Subscriptions` | `/api/subscriptions` → `subscription_workspace`, `subscription_action`; invoice payment via billing | `subscriptions-api`, `subscriptions-ui`, `subscriptions-migration` |
| Billing | `ClientBilling` | `/api/billing` → `billing_read`, `billing_action` | `billing-api`, `billing-migration` |
| Support | `Support` in `LiveClientSpace` | `/api/space` → `space_tickets`, `space_ticket_comments`, `space_action` | `founder-migration` |
| Website analytics | `ClientAnalytics` | `/api/site-metrics` → `site_metrics` | `studio-api`, `studio-migration` |
| Template orders | `ClientBilling` | `/api/billing` → buyer projection of `billing_read` | `billing-api`, `billing-migration` |
| My Library | `ClientBilling` | `/api/billing` → `billing_read`, buyer entitlement check in `billing_asset` | `billing-api`, `billing-migration` |

### Founder Console

| Tab | Active view | Read/write boundary | Existing test evidence |
| --- | --- | --- | --- |
| Overview | `LiveFounder` → `WorkspaceOverview` | `/api/founder` → `founder_workspace` | `founder-api`, `workspace-layout`; browser capture |
| Leads | `FounderLeads` | `/api/leads` → `lead_workspace`, `lead_action` | `leads-api`, `leads-ui`, `leads-migration` |
| Clients & organisations | `LiveFounder` | `/api/founder` → `founder_workspace`, `founder_action` | `founder-api`, `founder-migration` |
| Projects | `LiveFounder` | `/api/founder` → `founder_workspace`, `founder_action`; files use `project_files` | `founder-api`, `founder-migration`, `project-files-ui` |
| Client websites | `FounderWebsites` | `/api/websites` → `website_workspace`, `website_action` | `websites-api`, `websites-ui`, `websites-migration` |
| Project files | `LiveFounder` → `ProjectFileLibrary` | `founder_workspace` projects; `/api/project-files` → `project_files`, private server storage and cleanup | `project-files-api`, `project-files-ui`, `workspace-file-focus` |
| Design requests | `Design founder` | `/api/design` → `design_workspace`, `design_action` | `design-api`, `design-ui`, `design-migration` |
| Support tickets | `LiveFounder` | `/api/founder` → `founder_workspace`, `founder_action` | `founder-api`, `founder-migration` |
| Template products | `FounderBillingLive` | `/api/billing` → `billing_read`, `billing_action(configure_product)` | `billing-api`, `billing-migration` |
| Orders | `FounderBillingLive` | `/api/billing` → `billing_read`, related payment actions via `billing_action` | `billing-api`, `billing-migration` |
| Payment verification | `FounderBillingLive` | `/api/billing` → `billing_read`, `billing_action` for reconciliation, refunds, quote | `billing-api`, `billing-migration`, `billing-notifications-migration` |
| Plans and renewals | `Subscriptions founder` | `/api/subscriptions` → `subscription_workspace`, `subscription_action`; service worker uses `subscription_service` | `subscriptions-api`, `subscriptions-ui`, `subscriptions-migration` |
| Meetings | `Meetings founder` | `/api/meetings` → `meeting_workspace`, `meeting_action` | `meetings-api`, `meetings-ui`, `meetings-migration` |
| Email management | `ProjectNotifications` | `/api/notifications` → `notification_console`; service worker and webhook use `notification_service` | `notification-console`, `notifications`, `billing-notifications-migration` |
| Portfolio | `StudioOperations` | `/api/studio` → `studio_workspace`, `studio_action`; public SSR uses `studio_catalog` | `studio-api`, `studio-ui`, `studio-migration`, `public-site` |
| Website analytics | `StudioOperations` | `/api/studio` → `studio_workspace`, `studio_action` | `studio-api`, `studio-ui`, `studio-migration` |
| Studio reporting | `StudioOperations` | `/api/studio` → `studio_workspace` aggregates | `studio-api`, `studio-ui`, `studio-migration` |
| Settings | `StudioOperations` | `/api/studio` → `studio_workspace`, `studio_action`; intake enforces brief pause | `studio-api`, `studio-ui`, `studio-migration`, `intake-migration` |
| Activity log | `LiveFounder` audit view | `/api/founder` → `founder_workspace` audit projection | `founder-api`, `founder-migration`; no cross-domain audit UI spec |

## Data boundaries and sources

- **Identity.** `auth.server.ts` verifies the Supabase Auth user and confirmed email, then reads founder assignment, memberships and assurance. SSR, `AuthGate` and the server/RPCs enforce their roles. HTTP-only cookies carry the session. `profile-contract.ts` requires name, with business and phone currently optional. Signup uses OTP verification; recovery currently supports the Brevo OTP path and a Supabase callback path. Verified registration alone leaves a personal account. Founder-created contact records can link after exact-email verification. `space.server.ts` uses RLS-visible organisations ordered by name, defaults to the first returned organisation and allows selecting another authorized organisation. Founder AAL2 remains required outside the explicitly guarded local exception.
- **Products.** Public SSR calls `billing_catalog` for publication, sale state and current prices. Seeded slugs are Café Collection ₹299, Festival Edition ₹499, Wedding Edit ₹399, Campus Collection ₹349, Bakery Specials ₹249 and Night Market ₹449. Amounts are seed values. `billing_products` and private `billing_assets` hold commercial and delivery records. Local `mock/data.ts` still provides display metadata and disconnected previews. Current configuration edits a seeded product; the active presentation catalog is not yet arbitrary product CRUD or fully database-backed.
- **Billing.** `billing_read`, `billing_action` and `billing_asset` enforce buyer, organisation owner and founder boundaries. Market and accepted project quotes reach authoritative invoices; the subscription and design integrations use the same verified payment boundary. Amounts are integer paise. UTR/reference submission is pending until a founder independently reconciles bank credit, recipient, amount, currency and date. Unique credits, transactional fulfillment, idempotent entitlement or paid-term activation, immutable invoice snapshots and refund allocation remain safety invariants. Current UI can display a configured merchant QR or amount-filled UPI intent. Checkout evidence is reference-led. There is no invoice-specific generated QR, screenshot upload or core invoice/receipt PDF path in the active flow.
- **Plans.** `/pricing` uses the static catalog and `pricing.ts` for display. Static Starter setup/monthly/yearly is ₹2,999/₹499/₹4,990, Growth ₹5,999/₹999/₹9,990, Premium ₹11,999/₹1,999/₹19,990. Private `subscription_plans` seeds the matching recurring amounts, with authoritative live offer and invoice terms in SQL. Founder offers, owner acceptance, care invoices, paid terms, manual renewal, 7/3-day reminders, 7-day grace, expiry and cancellation/resume are implemented. First/late approval starts the term; early and grace payments preserve continuity. The lifecycle uses India calendar arithmetic and does not automate website shutdown. Static marketing feature copy is not a database entitlement matrix.
- **Private files.** `northfield-project-files` is private with restrictive direct-browser storage rules. `project_files` checks actor, project, organisation and visibility before server-side Storage use. Client assets, founder deliverables, explicit publication and attachments via authenticated server download retain private keys. The handler caps uploads at 20 MB, validates PNG/JPG/WebP/PDF/ZIP bytes, hashes/reserves uploads and supports safe retry. Cleanup is service-only. Design migration adds protection for file history. Billing proof and generated documents would require separate reviewed scope and storage rules.
- **Provider configuration categories.** Supabase requires `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; privileged storage/intake/workers use server-only `SUPABASE_SECRET_KEY`. Origin/cookie and indexing use `NORTHFIELD_APP_ORIGIN` and `NORTHFIELD_PUBLIC_INDEXING`. Brevo OTP and mail use `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, provider mode and OTP/rate secrets. Delivery requires explicit enablement, live or allowlisted mode, quota configuration and an authenticated webhook using `BREVO_NOTIFICATION_WEBHOOK_SECRET`. The lifecycle worker has a separate `NORTHFIELD_SUBSCRIPTIONS_ENABLED` gate and database Cron. Meetings use manually assigned Google Meet links. No bank API, automatic debit or new provider configuration was introduced. Only setting names and configuration categories were reviewed.

## Migration status and ordering

Module 00 requires no migration or owner SQL step. The local canonical chain contains 21 migrations. Apply only future reviewed deltas after verifying prerequisites. The sequence is:

1. Intake → identity → Client Space → founder operations.
2. Billing checkout → billing indexes → guarded local founder adapter → client project management → project reviews.
3. Project files → project notifications → queue fairness → meetings → billing notifications.
4. Subscriptions → scheduler → scheduler safety (`20261213151539`).
5. Websites (`20261215045019`, manual 05/06) → leads (`20261215051037`, manual 07/08) → design (`20261215103000`, manual 09/10) → studio publishing/analytics (`20261215110000`, manual 11/12).

`manual-sql/STATUS.md` records the owner's prior validation. The subscription cleanup result was zero fixture organisations, subscriptions and invoices. The owner reported an active five-minute scheduler with five successful runs. The later website, lead, design and studio migration/metadata checkpoints are owner-reported complete. SQL Editor execution and migration ledger registration are distinct. No independent live schema, current scheduler execution, hosted signed-in writes or mail delivery were exercised in this module. Existing evidence is sufficient for preflight. If a later module needs additional hosted facts, prepare a narrowly scoped read-only SQL Editor file and wait for the result before dependent testing.

## Requirement-to-code and implementation order

Migration entries below are planning assessments for later owner review. The dependency column gives module numbers and preserves the update pack's order.

| Module / dependency | Current implementation and required delta | Expected schema need | Acceptance to run in that module |
| --- | --- | --- | --- |
| 00 / none | Active runtime, visual tokens, source/SQL map, baseline and decisions documented here | None | Local checks, responsive evidence, owner review |
| 01 / 00 | Auth/OTP and founder assignment work. Require business/phone for new onboarding, resolve a private workspace idempotently, handle old profiles, ambiguous membership and recovery-link flow | Additive scope/onboarding RPC and any required data compatibility | Verify existing users keep roles; signup retry yields one workspace; test expired/replayed recovery and client/founder MFA boundaries |
| 02 / 01 | All 14 tabs exist. Adopt trusted workspace resolution and remove client organisation picker after handling existing memberships. Complete personal/workspace feature states within current shell | Reuse RLS, adjust projections/RPCs where required | Wrong-organisation denial, retained drafts/files/filters across tabs/refresh and usable incomplete/unassigned states |
| 03 / 01, 02 | Public brief and meeting intake accept guest requests; cart/checkout shell allows guest browsing while billing requires auth. Gate actions and preserve safe post-login destination | Likely narrow RPC/grant changes to close direct guest mutation paths | Guest browse works; direct guest mutation denied; verified resume returns to intended form or basket |
| 04 / 00, 01 | Existing Founder product configuration covers predefined slugs. Add arbitrary draft/edit/publish/archive and drive product detail/list/collection presentation from database | Extend existing product schema/projections, backfill static metadata additively | New product appears only after publication; archive preserves orders and assets; sale gates and current prices hold |
| 05 / 01, 04 | Existing independent manual UPI payment and quote path. Complete shared checkout/QR policy, private proof and payment status as approved | Additive invoice metadata/proof policies or RPCs if needed | Exact charge and recipient, wrong/duplicate/late reference cases, proof isolation, preserved quote, atomic verified fulfillment |
| 06 / 01, 05 | Existing plan seeds, offers, owner invoices and renewals. Add plan CRUD/self-service and approved feature/expiry rules | Extend plan catalog and policy/snapshot tables | Existing terms unchanged; early/grace/late renewal, archived plans, access policy and replay checks |
| 07 / 03–05 | Active account orders/library and browser cart. Add in-dashboard market/cart and keep purchases buyer-scoped | Reuse billing; only add schema for approved persistence needs | Two buyers in one organisation cannot share packs; refund and verified access regression |
| 08 / 01, 02, 05 | Live design lifecycle already strong. Extend independent/existing-project intake and objective/sketch layout | Prefer current model; additive fields only for data it cannot represent | Both entry paths, long objective, sketch handling, no-payment path, revisions, approval and delivery |
| 09 / 01–03 | Existing meeting operations and notes. Embed booking and add bilateral invitations/approval | Extend scheduling actions and event metadata | Participant authorization, private/shared notes, confirm/reschedule/retry and duplicate event suppression |
| 10 / 05–09 | Shared client updates and founder mail queue exist. Add recipient-scoped categorized in-app inbox/read state | Additive recipient projection/read state | Cross-user isolation, safe paging, stable deduplication, distinct inbox vs mail delivery states |
| 11 / 01–10 | Founder audit has limited projections. Centralize safe events with bounded, deterministic pagination | Additive safe audit projection/indexes, reuse events | Actor/role scope and filtering before pagination, no private payload leakage |
| 12 / 05–07 | No active core commercial PDF flow. Add private invoice, receipt and subscription confirmation documents | Additive metadata/Storage only as needed | Authorized download, immutable totals, verified-only receipt, refund/history and protected files |
| 13 / 00–12 | Local CI and hosting config exist; target-host/device and full acceptance remain open | Only owner-approved test/validation SQL as needed | Role/device matrix, release regression, restore and hosted evidence |

Sequence each later schema change as expand/backfill, validate, then enable its dependent route or permissions. Keep historical data and the quote/fulfillment/inbox guarantees intact. Scope SQL Editor runs to new canonical migrations and matching validation files. Keep all production policy changes behind explicit owner decisions.

## Owner decisions for later modules

| Decision | Current baseline and approval boundary |
| --- | --- |
| Existing multi-membership clients | Today they can select among RLS-visible organisations. Before removing the selector, approve the deterministic scope/remediation rule. Preserve every legitimate membership and require an explicit ambiguous state. |
| Plan features and expiry | Existing marketing copy and current prices above are the starting point. Approve which actions or content each plan unlocks. Confirm if seven-day grace remains a renewal-only recovery window or retains specified access. Keep the website-hosting and financial-history behavior. |
| QR/payment proof | Keep manual merchant UPI reconciliation. Approve merchant-issued QR vs a locally generated standard invoice intent QR, and what fallback to show. Approve the role of a screenshot and whether a reference is mandatory. A timer cannot block later transfers. New provider or spend requires owner approval. |
| Identity and documents | Confirm email OTP and required contact phone without SMS verification for onboarding. Before document release, provide approved tax identity, invoice wording and any requirements beyond core PDFs. |

## Local evidence

Commands were run in `frontend/` using Node 24.12.0. Fresh `npm.cmd run typecheck` and `npm.cmd run lint` passed. `npm.cmd run test -- --maxWorkers=2 auth local-founder app-routing workspace billing subscriptions project-files` passed **97 tests across 15 files**. `npm.cmd run test -- --maxWorkers=2` passed **196 tests across 41 files**. `npm.cmd run build` passed with the existing Vite tsconfig-paths informational message. This was the current working tree's build, including the owner's service changes. These are fresh local results. The earlier 143 and 188 test checkpoints, and the GitHub runs in DEVELOPMENT-PROGRESS, remain historical.

The built Node runtime was started separately on loopback with synthetic mocked Supabase responses, both background workers disabled, no private provider keys and external fetch blocked. The usual preview was left alone. HTTP health, landing, login, design service and robots returned 200. Signed-out `/space` and `/console` redirected 303 to `/login`. Signed-out Space, Founder, Billing and Subscriptions APIs returned 401. Protected responses carried `private, no-store`; noindex was present and sitemap returned 404 with indexing off.

Playwright with Edge captured the landing, login, Client Space overview, Founder Console overview and both service pages affected by the pre-existing service edit. All **30** combinations at **320, 390, 768, 1024 and 1440 CSS px** returned HTTP 200 with zero document-level horizontal overflow. No uncaught page errors were observed. At 390 px, keyboard checks on landing, login and Design found a visible first focus on the skip link with reduced motion emulated. Touch-emulated workspace navigation exposed all 14 client and 19 founder sections. Tapping to open and close both menus restored focus, and the next keyboard focus was visible. These are browser emulation checks. Real-device, deep tab, provider and hosted signed-in flows still require their own acceptance.

Evidence is under `frontend/output/playwright/module-00/`. [Responsive metrics and screenshot index](../frontend/output/playwright/module-00/results.json) and [touch and focus results](../frontend/output/playwright/module-00/touch-results.json).

| View | Phone | Tablet | Laptop |
| --- | --- | --- | --- |
| Landing | [390](../frontend/output/playwright/module-00/landing-390.png) | [768](../frontend/output/playwright/module-00/landing-768.png) | [1440](../frontend/output/playwright/module-00/landing-1440.png) |
| Login | [390](../frontend/output/playwright/module-00/login-390.png) | [768](../frontend/output/playwright/module-00/login-768.png) | [1440](../frontend/output/playwright/module-00/login-1440.png) |
| Client overview | [390](../frontend/output/playwright/module-00/client-overview-390.png) | [768](../frontend/output/playwright/module-00/client-overview-768.png) | [1440](../frontend/output/playwright/module-00/client-overview-1440.png) |
| Founder overview | [390](../frontend/output/playwright/module-00/founder-overview-390.png) | [768](../frontend/output/playwright/module-00/founder-overview-768.png) | [1440](../frontend/output/playwright/module-00/founder-overview-1440.png) |
| Design service | [390](../frontend/output/playwright/module-00/design-service-390.png) | [768](../frontend/output/playwright/module-00/design-service-768.png) | [1440](../frontend/output/playwright/module-00/design-service-1440.png) |
| Web service | [390](../frontend/output/playwright/module-00/web-service-390.png) | [768](../frontend/output/playwright/module-00/web-service-768.png) | [1440](../frontend/output/playwright/module-00/web-service-1440.png) |

The screenshot set is the before baseline for future modules. With application source unchanged during this preflight, the same capture represents the delivered Module 00 state.

## Exit

The remaining product decisions and hosted acceptance gates above carry forward for review. The next implementation would be Module 01 after owner review of Module 00. No later module was started.
