# Northfield implementation evidence — 15 December 2026

This record compares the development prompts with the current implementation. It is not a claim that every original acceptance criterion or production gate has passed. Existing owner changes, account assignments, themes, prices and local secrets were preserved.

## GitHub CI repair — 15 December 2026

Run `49611376653` failed in `actions/setup-node` because its cache dependency path, `frontend/package-lock.json`, did not exist in Git. The npm lockfile is now committed and includes Linux native dependencies. A clean isolated install without `.env.local`, local typecheck and lint passed. Follow-up GitHub run `49613756813` also passed dependency setup, install, typecheck and lint, then exposed one stale notification test (195 of 196 tests passed). The test expected list items after the existing paginated UI switched to articles; it now checks visible notification articles, distinct acceptance/delivery states, filtering and the absence of uncertain-send retry controls. Both focused notification tests passed locally. Check the latest workflow for final suite/build status; the original 188-test checkpoint below is historical. No application behaviour, hosted SQL, credentials or mail configuration changed in this repair.

## Work completed in the current continuation

| Area | Current implementation |
| --- | --- |
| Lead CRM | Existing new lead module verified with its 13 focused local tests. Owner SQL 07/08 was already confirmed. No duplicate rebuild or migration replay against the hosted project. |
| Custom design | New request/scope/quote/owner acceptance/payment gate/draft/revision/approval/delivery/closure/cancellation flow. Immutable scope/review history, current-version approval, revision allowance, no-payment branch, existing billing and private file integration. Named shared-file selector replaces internal-ID entry. Transactional notifications preserve recipient eligibility. |
| Portfolio | New draft/edit/classification/rights/explicit publication controls, private operation history and server-rendered published projections across Work, detail, services and homepage. Unpublished slugs fail with 404; configured database errors do not resurrect hidden fixture content. |
| Settings | Actual server-enforced pause for new project briefs, preserved successful retries and independent booking intake. The active Settings route no longer resets browser demo data. |
| Website analytics | Permission-recorded aggregate imports, named source/date range, explicit client sharing and unconfigured states. Private evidence remains founder-only. Automatic provider sync is not claimed. |
| Reporting | Authoritative paid-term MRR, rolling verified cash/refund records, open leads, active delivery clients and payable invoice counts with stated definitions. |
| Market visibility/pricing | Server-rendered catalogue reads now gate product/collection/homepage entries and current prices. Hidden products no longer initially render static prices/details before a browser refresh. Existing payment/delivery/rights gates remain. No new product was enabled for sale. |
| Documents/files | Existing private project library retained, filename search added, selected uploads retained. Design history protects referenced files against silent removal/replacement. |
| Release plumbing | Production-shaped Node start command, CI definition, response hardening, opt-in indexing, canonical metadata, dynamic robots and published-only sitemap. Corrected service information that falsely described live checkout as a browser-only demo. |
| Hosting preparation | Reviewed Render Starter/Singapore candidate and prepared `render.yaml` with manual secrets, automatic deployment/indexing/dispatch disabled. No external service, domain purchase or paid deployment occurred. |

## Checks actually run

- Fresh typecheck and lint passed.
- Full local suite: **188 tests across 39 files passed**, two workers. PGlite/mocks were used; these are not hosted financial tests.
- The subsequent build exposed one invalid UTF-8 sequence in the email source. It was repaired; **production build then passed**, and 12 focused email/API tests passed again after the repair. Build log: ignored `frontend/.northfield/remaining-build.log`.
- Six synthetic local screens (design, portfolio, settings, analytics, reporting, client analytics) passed 390/768/1440-pixel overflow checks: 18 combinations. Expanded portfolio also passed 390 px. Design draft retention through a real-browser refresh passed. Screenshots are in ignored `frontend/output/playwright/`; these checks used mocked application requests, not hosted fixtures.
- Built public client files were checked for the actual configured server secret values without printing them: **zero matches**.
- New build restarted at `http://127.0.0.1:4173/`. Health, home, Work, a published case, Market/product and Design service returned 200. Unknown work returned 404. Signed-out Console/Space returned 303 to login; Design/Studio APIs returned 401. Preview robots blocks indexing and sitemap returns 404 intentionally. Security/noindex headers were observed.
- No new real email, account, payment, hosted fixture or remote SQL was created by the agent during these checks. The synthetic component preview and its browser were stopped.

## SQL checkpoints

The owner supplied expected metadata for Design files **09/10** and Studio files **11/12**. Application and metadata validation are recorded as owner reported in `manual-sql/STATUS.md`. All new tables have RLS and deny direct browser table access; public/privileged function grants and safe search paths match expectations. Integrity counts are zero. Do not rerun completed migrations. SQL Editor execution is distinct from registering a migration ledger entry.

## Authorised next live check

The owner explicitly authorised controlled synthetic records and test mail to **dhruvkhirsariya590@gmail.com**, and delegated the hosting recommendation. This does not authorise fabricated bank credits, unrestricted sending, secret upload, domain purchase or a paid deployment. Existing manual-SQL preference remains unchanged.

The existing browser is signed out at `/login`. Next: owner signs into the existing founder account, then run the ordinary application workflows with synthetic, clearly labelled records. Prefer the zero-price design branch; money invariants remain covered locally without inventing real bank reconciliation. Inspect the notification queue before enabling/processing a controlled message. Record provider acceptance and delivery separately. Prepare exact owner-run cleanup only after actual fixture IDs/dependencies are known; do not run historical `.northfield` scripts.

Background subscription/email workers remain paused in the current preview process to prevent uncontrolled queue draining. No production deployment or public indexing was enabled. CI on GitHub, target-host runtime, signed-in hosted write acceptance, real-device/performance acceptance and backup/restore still need actual results.

## Original-prompt differences and remaining work

The existing React/TanStack/Node implementation is preserved instead of migrating to the original Next.js/Workers proposal. Founder-approved contact/email-verification onboarding is the current access mechanism; expiring invitation-link acceptance is not implemented or tested. Large queues retain bounded latest-record reads (design 100, leads 200); cursor pagination is not yet implemented. These are explicit product gaps, not completed acceptance criteria.

Final policies, real product assets/licences, factual case studies, approved production domain/hosting spend, backup/restore evidence and the complete hosted role/device matrix remain release gates. See `frontend/LAUNCH-RUNBOOK.md` and `frontend/HOSTING-PLAN.md`. This continuation closes substantial remaining features; it does **not** declare every prompt module finished or the platform launch-ready.
