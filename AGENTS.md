# Northfield project instructions

Read `NEXT-ACCOUNT-HANDOFF.md` before continuing development. Use the existing implementation and the relevant `development-prompts/modules/` file; do not restart the platform.

## Owner's manual Supabase SQL preference

The owner runs Supabase SQL personally. Unless the owner explicitly changes this preference:

- Do not execute remote database queries/migrations/cleanup, change cloud policies, deploy database functions, configure cloud jobs/hooks or upload secrets through connectors, CLI, browser automation or admin APIs.
- Provide exact SQL files, dependencies, expected results, validation queries and SQL Editor steps under `manual-sql/`. Keep canonical migrations under `frontend/supabase/migrations/` too.
- If live schema inspection is needed, provide read-only SQL for the owner. Wait for their actual result before dependent live testing or claiming a remote change succeeded. Continue independent local work meanwhile.
- Do not bypass this preference with scripts that seed accounts, grant access, fabricate payments, apply migrations or delete fixtures using server/admin keys. Existing `.northfield` scripts are historical QA artifacts and must not be run automatically.
- Ordinary application operation remains allowed within the user's requested feature work. Prefer local mocks/PGlite for new tests; get explicit authorization before sending real test email or creating live test data.

## Preserve the project

- Keep the existing public aesthetic and the Client Space and Founder Console themes. Support mobile, tablet and laptop.
- Preserve drafts, filters and selected files across ordinary saves, background refreshes and workspace tab navigation. Retain auth denial and organisation scope protections.
- Keep `.env.local` private and local. Never print/upload its contents, expose server secrets in browser code, or commit credentials.
- Keep production MFA required; preserve the existing guarded local-only exception.
- Preserve organisation isolation, independent bank reconciliation, atomic fulfillment and notification deduplication.
- Inspect repository status before editing and preserve the owner's changes. Run commands from `frontend/`; use focused tests, then appropriate checks. Prefer `npm.cmd run test -- --maxWorkers=2` on this Windows workstation.
- Do not use paid generation tools or delegate to sub-agents unless the owner asks.
- Treat the subscription cleanup/build checkpoint in the handoff as unverified until checked. Do not claim all modules are finished or launch-ready from historical documentation.
