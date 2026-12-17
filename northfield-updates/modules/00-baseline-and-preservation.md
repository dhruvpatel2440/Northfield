# Module 00 — Baseline, compatibility and UI preservation

**Dependency:** None. Read master and shared contracts. This is a preflight, not a scaffold or redesign.

## Objective
Establish the exact current application, database assumptions and design baseline before changing a working platform. Protect owner changes and identify gaps between the notebook and current behavior.

## Inspect
- `AGENTS.md`, `NEXT-ACCOUNT-HANDOFF.md`, `DEVELOPMENT-PROGRESS.md`, `manual-sql/STATUS.md`, `frontend/package.json`, CI, server and route tree; active `/space` and `/console` components, `styles.css` and existing design kit.
- Map each of the 14 client tabs and 19 existing founder tabs to active components, API handlers, RPCs and tests; identify any legacy demo components not used by active paths.
- Review existing migrations, owner-reported application status and latest repository commits. Do not assume the migration ledger equals SQL Editor application. If hosted schema evidence is required, prepare read-only owner-run SQL.
- Establish current auth, scope, billing and subscription flows; inventory current product and plan sources (static vs database), private file permissions and provider configuration requirements. Never expose environment values.

## Work
Record branch/HEAD and dirty files. Run baseline typecheck, lint, focused auth/workspace/billing tests and build if possible. Capture local screens with synthetic data for landing, login, client overview and founder overview, plus impacted modules at 390/768/1440; use 320 and 1024 for final coverage. Do not start a worker that sends mail or modifies hosted subscriptions. Record existing errors as baseline rather than masking them.

Produce a requirement-to-code map with current behavior, required delta, migration need, dependency and acceptance test. Record plan features, grace policy, multi-membership accounts and QR-provider policy as approval decisions. Do not modify current styles or code except necessary, separately reviewed baseline repairs. If tests fail, state evidence and identify fixes without unrelated refactoring.

## Acceptance
- Confirm existing route structure and component primitives; identify exact current theme tokens.
- No source replacement, no data mutation, no unapproved dependency upgrades.
- Baseline test results and UI screenshots documented; historic and fresh results distinguished.
- Owner receives a clear implementation plan, migration ordering and known blockers.

**Exit:** owner reviews preflight; proceed to Module 01 only after baseline is understood.
