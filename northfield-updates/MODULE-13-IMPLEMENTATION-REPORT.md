# Module 13 integrated verification and release readiness

Module 12 was accepted for scope advancement based on local implementation and owner-returned SQL metadata. The legal and deployed acceptance gates carry forward.

| Journey | Local verification sources | Remaining acceptance |
|---|---|---|
| Identity | Auth, Brevo issue, recovery, onboarding and client-scope suites | Real OTP delivery, resend, recovery links and production MFA |
| Public | Public action migration/UI and intake tests, public route screenshot comparison | Production publishing, provider-backed sign-in and device checks |
| Client scope | Workspace scope migration, Space API, workspace file focus and browser route smoke | Hosted A/B owner/member checks with separately authorized existing identities |
| Founder | Founder role and workspace tests, product and plan management, billing, meeting, audit and browser route smoke | Hosted founder operations under real MFA |
| Market | Products, orders, shared payments, QR, payment proof and local checkout tests | Reconcile only a genuine transaction when authorized, then verify delivery |
| Subscription | Plan, subscription and payment suites, frozen terms, capability and scheduler checks | Real renewal and worker behavior |
| Design | Design API, independent design migration and UI, project/file tests | Hosted approval and private final delivery |
| Meetings | Meeting invitation migration, API and UI and existing meeting coverage | Real two-party session and device acceptance |
| Notifications and audit | Inbox and activity migration/API/UI, notification provider mocks | Real approved mail delivery and production audit pipeline |
| Documents | PDF, migration, API and UI, plus browser download replay | Real authorized record downloads and issuer compliance |

The full suite includes local PGlite replay and application-level authorization tests. This combines integration coverage, mocks and browser smoke. Independent concurrent production sessions, provider delivery, and exhaustive browser replay of every positive and negative branch remain outside the evidence. Browser screenshots are simulated. Prior module reports provide targeted historical keyboard, touch, file and retention evidence, separate from this run.

## Database and CI

**SQL to run: none.** The canonical sequence ends with `20261217120000_system_documents.sql`. Owner SQL Editor files 13–38 are accounted for in [manual SQL status](../manual-sql/STATUS.md). File 38 matched its expected metadata and implies file 37 applied. That history is distinct from a Supabase CLI migration ledger. Module 13 adds no migration, backfill or hosted fixture.

Latest GitHub run at review was [Local-safe checks #49614258621](https://github.com/dhruvpatel2440/Northfield/actions/runs/49614258621), successful on `main` at `9cfb03b919c0cf6839f865274c34d7152de5f06d`. The integrated working tree contains uncommitted changes outside that run. Review included the tracked diff summary and earlier Module 00–12 handoffs. Existing owner files and uncommitted implementation are preserved.

## Owner decisions and release

| Item | Status |
|---|---|
| Plan matrix and grace | Approved in Module 06. Existing terms retained and seven-day grace applies to payment recovery. |
| Ambiguous membership | Approved primary workspace assignment verified in Module 02. Both memberships retained. |
| Payment provider and merchant | Existing manual independent reconciliation retained. Production merchant and provider settings and actual operation are unverified in this checkpoint. |
| Issuer legal identity | Existing branding/payee approved. Legal and tax compliance approval remains pending. |
| Deployment and indexing | Separate owner authorization and release approval required. |

Recommend holding production release until authorized hosted acceptance and issuer compliance are complete. The rollout operator should preserve a database backup and the previous application artifact, check migration records and worker settings, and verify signed-in role and payment/document behaviors with authorized existing records. For an application regression, restore the known-good application artifact while retaining the additive database data. For a database issue, preserve the evidence and prepare an owner-reviewed forward fix. Restore from backup only through the owner’s recovery process after assessing later writes. No automatic rollback, seed, deployment, indexing change or provider change was performed.

Current status: code implemented through Module 12, owner SQL metadata validated through file 38, hosted workflow acceptance pending, release approval pending. Module 13 changes are verification evidence and handoff documentation only.

## Fresh technical and browser evidence

- Typecheck and lint passed. A clean `npm ci` and Node production build passed in an isolated temp directory with no `.env.local`. Two initial workspace builds failed with Windows `EBUSY` on a PDFKit asset copy. A subsequent workspace build also passed.
- The first full run had 391 passing tests, two timed-out tests and one public action UI file that lost its worker. Both affected test files passed a focused rerun with five passing tests. The final full rerun passed **397 tests across 77 files**, with exit code 0.
- The built-server browser run completed 42 viewport measurements with zero horizontal overflow. Thirty match Module 00 route/width pairs for landing, login, web service, design service and both workspace overviews at 320, 390, 768, 1024 and 1440 CSS px. These comparisons measure overflow. They are not pixel equivalence assertions.
- Route smoke reached all 15 current Client Space entries and 20 current Founder Console entries. Those counts include the Notifications entries added by the update. A route smoke check is not proof of every action within a tab.
- Local health and robots returned 200. Signed-out Client Space returned 303 to login. A cross-origin billing mutation was denied with 403. Synthetic invoice, receipt and care confirmation downloads succeeded. Permission checks, private cache headers, stable PDF bytes, care draft retention and document retry passed.
- Fresh extraction rechecked six synthetic PDFs, including A4 sizing, synthetic labels, private sentinel exclusion and Hindi extraction across the 13-page stress sample. No PDF renderer marker or common secret identifier/token marker matched in the isolated public JavaScript scan. The scan did not read secret values.
- The install audit flagged transitive `minimatch` (low), `semver` (moderate) and `ws` (high). The production dependency tree reported only `semver` through the TanStack/Babel build chain among those three. Review the advisories in the release dependency process. Module 13 did not change the lockfile.
- Four additional screenshots taken after workspace data loaded showed zero overflow on both overviews at 390 and 1440 px. The mobile Client Space retained the shell, card palette and navigation, with the workspace identity panel and notification badge added since Module 00. No organisation selector was present on the loaded overview. Landing, login and design service each focused a visible Skip to content link first with reduced motion enabled. [Loaded workspace and focus evidence](../frontend/output/playwright/module-13/loaded-results.json)

Browser screenshots and machine-readable measurements are in [results.json](../frontend/output/playwright/module-13/results.json). Test and build logs are under `frontend/.northfield/module-13-*`. The first browser attempt timed out waiting for login page load. The retry used DOM readiness for routes and checks on the actual download controls. Fresh browser coverage used simulated viewports. Physical-device, landscape, public 3D rendering parity and complete keyboard/touch replay remain open.

The isolated browser and local fixture server were stopped. Port 4195 had no remaining listener. The verification changed this report, the handoff and development progress notes, and added local screenshots and logs.
