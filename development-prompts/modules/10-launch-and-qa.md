# Module 10 · QA, deployment and launch

> Take the implemented modules through staging, release verification and founder handoff. Use the [master prompt](../00-master-build-prompt.md), [shared contracts](../platform-contracts.md) and Modules 00–09. Blueprint pp. 14, 17–20. Keep any production action within the operator's authorization.

## Staging and recovery

- Run lint, type checks, database migration replay, relevant integration and browser checks, production build and platform runtime preview. Keep CI and staging isolated from live billing, user records and mail. Test published routes, sitemap, metadata, secure cookies, private cache controls and expired/reset/invite flows. Check authorization on every protected read, mutation and download.
- Run the release matrix below on staging. Use two unrelated orgs, two buyers and a founder. Add a member with lower privileges, a multi-org profile, rejected evidence and stale records. Prefer automated tests for ledger, RLS and lifecycle invariants and real devices for the public and authenticated touch UX.
- Verify rate limits, form abuse protection and server validation, XSS-safe rendering, session/CSRF controls where applicable, secret redaction, private uploads, audit immutability and founder MFA. For production policy, publish approved privacy, service terms, template license, refunds, retention and contact policies. Document access/export/delete requests and records that need lawful retention. Minimize data collection throughout.
- Back up database and permitted original design assets outside the live project with restricted access. Restore a representative database and storage sample into an isolated environment and validate records, permissions and file mapping. Record recovery steps, environment variables, safe re-drive procedure, last known good deploy and database rollback/forward fix plan. Make destructive schema changes only after protected backup and an intentional rollout. Define incident ownership and how to disable checkout when the ledger or dependencies are unhealthy.
- Record quota, uptime, error and mail-monitoring owners. Cover Workers runtime, Supabase pause/storage/egress, outbox backlog, scheduled jobs, backups and payment queue. Verify current provider terms and actual usage allowances in the selected accounts before promising cost or uptime. Free tiers, merchant QR eligibility and affordable tooling are planning assumptions. Domain, branded email, Canva assets and later reliability/gateway upgrades can add costs.

## Release matrix

| Journey | Pass condition |
| --- | --- |
| Mobile discovery | 320/390 px and real Android/iPhone tests. Block WebGL or use reduced motion. Navigate to work and pricing, then submit a lead successfully on a throttled connection. |
| Responsive private app | On tablet portrait/landscape and laptop, navigate Space and Console with keyboard and touch where supported. Confirm focus, 200% zoom, headings, status announcements and action availability. |
| Tenant and buyer isolation | Across UI, API and storage, each actor sees only authorized data. Revoked access stops new grants; stale sessions and signed link expiry behave as defined. |
| Operations | Qualify a lead, onboard once, update a project milestone and website, manage a support ticket and share approved meeting notes. |
| Billing | Price tampering, rejection, duplicate/concurrent approval, expiry, transactional rollback, manual renewal and refund reconcile to correct invoice, access and cash reporting. |
| Market | Browse, order, verify and download on the intended account. Validate denied and refunded access, already-owned behavior and private delivery emails. |
| Design | Request, agree scope, pay if required, review, revise, approve and deliver correct version. Cancel with recorded effects where applicable. |
| Communications | Controlled live Auth/app messages, meeting changes, deduped retries, callback validation and outbox visibility work. |
| Hosting recovery | Runtime smoke checks pass for app/data/storage/jobs. Staging restore and app rollback are demonstrated and documented. |

Record each check's date, environment, device/viewport, result, evidence and blocker if any. Treat field performance targets as field metrics, and report lab results separately. Record deferred or unavailable real devices explicitly.

## Founder decisions before production

- Confirm working name clearance, domain, social handles, final wordmark and rights to every published visual. Use permission-cleared case studies and original 3D source or documented licenses.
- Supply the bank-approved merchant account/VPA/QR and eligible intent behavior. Confirm reconciliation access and refund handling. Confirm final prices, scope boundaries, quotation/renewal/cancellation/grace rules and merchant details.
- Confirm Canva ownership and licenses, Pro requirement disclosures, product counts, source links and how refunds affect access. Get approved privacy, contract and consumer-facing policies and have a qualified professional review applicable Indian invoicing, tax, refund and privacy obligations. Enable GST invoicing only with approved business configuration.
- Confirm production host/runtime, production and staging provider setup, sender verification, backup ownership, on-call or manual review cadence and upgrade budget. Leave paid services and live checkout gated until approved and verified.

## Early operations

Create the café digital menu, retail catalog and salon/gym inquiry demos plus a sample festival and café design collection. Qualify suitable businesses, share a relevant demo and a personalized offer, and record discovery-call objective, audience, assets, budget, timeline, domain ownership and maintenance expectations. Use written scope, pricing, milestones and payment terms. Onboard two to three concurrent customers initially. Get permission for public work and testimonials.

Review leads, requests, actual bank credits and blockers daily. Review milestones, pipeline, design queue and backups weekly. Reconcile invoices and compare time, cash and infrastructure capacity monthly. Blueprint scenarios are illustrations for internal planning. Two or three ₹1,499/mo bundled clients produce ₹2,998/₹4,497 in gross monthly service fees. Add ten ₹299 packs to the three-client example for ₹7,487 gross, or to seven bundled clients in a later capacity scenario for ₹13,483. These omit setup fees, costs, taxes, refunds and founder time. Keep upgrade decisions tied to collected revenue, quota trends, manual verification load and contractual service promises.

## Delivery

Ship setup and operations instructions, migration and environment config inventory, staging evidence, unresolved founder gates, and launch/rollback steps. Describe deferred work such as gateway/AutoPay, deeper analytics, calendar integration, reusable client templates and workflow automation.

[Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [Vercel usage policy](https://vercel.com/docs/plans/hobby) · [Supabase pricing](https://supabase.com/pricing) · [Blueprint references](../../Northfield_Studio_Complete_Project_Blueprint.pdf#page=20)
