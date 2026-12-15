# Release operations and remaining owner gates

This is a release checklist, not a production sign-off. Local implementation, local checks, owner-run SQL metadata, hosted authenticated acceptance and production infrastructure evidence are separate.

## Runtime and local development

The existing app remains React/TanStack Start/Vite with the Node-server Nitro preset. No framework migration or alternate platform was created. `.node-version` records the verified workstation version, 24.12.0. The Node runtime is the implementation substitution for the original prompt's framework/Workers proposal; the actual production host remains an owner decision.

From `frontend/`, use `npm.cmd ci` only when dependencies need installation. Verification commands are `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test -- --maxWorkers=2`, then `npm.cmd run build`. The production-shaped output is `.output/server/index.mjs`; `npm.cmd run preview` loads the existing private `.env.local` for loopback use. `npm.cmd start` starts the built Node server using environment injected by the hosting operator. Do not use the local MFA exception on production or public tunnels.

Commit `frontend/package-lock.json` with dependency changes. Both GitHub Actions and the prepared Render build use `npm ci`; Actions also uses this file for its npm cache key. Validate lockfile changes with a clean install, since an existing `node_modules` directory can hide dependency inconsistencies. The historical Bun lockfile is not used by these npm builds.

The GitHub workflow runs install, typecheck, lint, two-worker local tests and build without production secrets or live integrations. PGlite replays feature migrations; Cron/provider behaviour is not simulated as a real hosted service. CI has been prepared in source; a GitHub-hosted run is not claimed until its actual result exists.

## Environment and indexing

Keep all existing server secrets server-only and retain production founder MFA. Do not print `.env.local`. Inject environment through the approved production host's secret configuration under the owner's control. Use the existing environment inventory and local OTP/access documents; no new analytics or publishing provider secret is required.

`NORTHFIELD_PUBLIC_INDEXING=1` is a new opt-in release flag. Indexing remains disabled unless the runtime is production and `NORTHFIELD_APP_ORIGIN` is a credential-free HTTPS origin. Loopback/development remain blocked. Do not enable this flag until public content, policies and production checks are approved. `/robots.txt` blocks all crawling by default. When enabled, `/sitemap.xml` includes public pages and published work/products; private/account/transaction URLs remain excluded. Root canonical links use the configured origin. Nonpublic/error responses retain noindex headers.

Responses add no-sniff, no-referrer, frame denial, restrictive device permissions and a baseline CSP while preserving download sandboxing, private cache headers and auth cookies. HSTS applies only to the configured indexing-enabled HTTPS production origin. This is a baseline, not an exhaustive security audit or a script-nonce CSP rollout.

## Owner gates before production

- Choose and verify the production host and canonical domain, TLS, trusted proxy/IP configuration, secure cookies and callback origin. The application has not been deployed externally by the agent.
- Approve the real name/domain, all public artwork/case-study facts, actual template counts/assets/Canva requirements and publishing permissions. Keep unreviewed products disabled for sale.
- Approve final privacy/retention/service/template/refund policies and commercial/tax configuration with appropriate review. The public service-information page describes current application behaviour and no longer falsely calls live checkout a browser-only demo; it does not substitute for final approved policies.
- Authorise and execute a controlled hosted acceptance matrix with two unrelated organisations, separate buyers, a lower-privilege member, a multi-org owner and the founder. Cover revoked membership, wrong-org IDs, stale approvals, private file downloads, price tampering, duplicate/concurrent payment approval, refunds, cancelled design work and subscription renewal/grace. New real test accounts/records/emails require explicit owner authorisation; local mocks are not evidence that these live journeys passed.
- Verify actual transactional sender/domain authentication, allowlist/live-mode configuration, webhook authentication, quota and dispatcher operation. No new real test emails were sent in this work. Database scheduling alone does not prove mail delivery.
- Take an owner-controlled restricted database/storage backup, restore representative records and file mappings into an isolated environment, and record the actual restore result. Establish retention, backup cadence and recovery ownership; no backup or restore is claimed from this document.
- Run the real-device/accessibility/performance matrix: 320/390/768/1024/1440 widths, Android/iOS Safari, tablet orientations, 200% zoom, keyboard/focus, reduced motion and blocked WebGL. Synthetic desktop viewport checks cover only their recorded scope. Record Lighthouse lab results separately from field LCP/INP/CLS.

## Daily operation and incident recovery

Review leads, delivery blockers, actual bank credits, disputed invoices and notification failures daily. Review due dates, renewals, backups and capacity weekly. Keep cash reconciliation separate from MRR. Investigate Cron last-run failures and notification queue age; check provider acceptance versus actual delivery before retrying uncertain messages. Existing notification Console retries preserve deduplication and recipient eligibility.

If an app release fails, retain the previous built artifact and restore the prior app version with the same compatible database. Do not rerun every migration. Use a reviewed forward fix for data/schema issues; financial and design histories must be preserved. Disable sales or pause intake deliberately through authorised controls when reconciliation/delivery is unhealthy. Never fabricate bank credits or remove customer records as a recovery shortcut.

Before a release, record date, environment, build identity, local/CI results, owner SQL results, hosted acceptance, backup/restore evidence, rollback artifact location and the responsible operator. A missing item remains **not yet verified**.

## Deliberate current limits

The existing founder-reviewed contact/email-verification onboarding is preserved; it is not a newly implemented expiring invitation-link system. No claim is made for replay/expiry tests of a nonexistent link flow. Large queues retain existing bounded latest-record reads (design 100, leads 200); full cursor pagination remains additional work before those limits are exceeded. Analytics are authorised aggregate imports; automatic provider sync, deeper analytics, gateway/AutoPay and calendar integration remain deferred in the master prompt. These limits must not be described as all prompt acceptance criteria complete.
