> Current checkpoint: files 01–12 have owner-reported application/validation results as applicable, including subscription cleanup, websites, leads, design and studio operations. Do not follow older pending-step paragraphs below as a request to rerun completed SQL. See [STATUS.md](STATUS.md).

# Owner-run Supabase SQL

Use these steps for this project and ask the next account to follow the same workflow for future changes.

1. Sign in to your own Supabase account.
2. Open the existing Northfield project. Check its reference is **tgwcsdqpfmgvciyophmy**. Do not create a new project for a new ChatGPT account.
3. Open **SQL Editor → New query**. You can start at <https://supabase.com/dashboard/project/tgwcsdqpfmgvciyophmy/sql/new>.
4. Open the numbered `.sql` file locally, review its comments, and copy its exact SQL into the editor. Do not paste `.env.local` or API keys.
5. For this handoff, run `01-handoff-verification.sql` first. It contains read-only queries, changes no application data, and returns one JSON result named `northfield_handoff_check`. Copy that result back into chat.
6. If checking Cron, run `02-scheduler-verification.sql` after confirming the first file reports that `pg_cron` is installed. If not installed, do not run that second file; tell the new account.
7. Send the new account the relevant result table or exact error text. Remove personal information if any appears. These supplied checks do not request email addresses, payment references or credentials.
8. For future migrations, have the account explain the change first and supply separate change/validation files. Apply them in the stated order. Keep a backup before destructive changes. Run validation after success.
9. If SQL fails, stop and send the error. Do not repeatedly run every migration or bypass an error by dropping tables or disabling RLS.
10. After a successful code/SQL change, restart the local app when instructed and test the feature. Record the result in `STATUS.md`.

The first four historic migrations were applied manually; their absence from a migration-history table alone does not prove they need rerunning. The original `frontend/supabase/migrations/` folder is an existing history, not a batch to paste into a populated database.

Manual execution reduces remote tool use, but writing/debugging code and queries still uses your ChatGPT account's allowance. This workflow does not promise zero credit usage.

## Remaining synthetic subscription fixture

The owner has supplied file 01's result. The tables/migrations are present, and the named QA organisation remains. Next run `03-subscription-fixture-review.sql` and send its single JSON result. Run 02 as well to inspect the installed Cron job.

`04-clean-synthetic-subscription.sql` is optional **data deletion**, not a required migration. Do not run it before reviewing 03 and confirming the named organisation has never been used for real work. Save a restricted backup of the fixture if rollback may be needed. Once committed, restoration requires that backup; this script does not provide a fabricated inverse migration.

The cleanup checks exact IDs, name, plan/price, synthetic invoice/credit markers, expected record counts and absence of projects/websites/tickets/quotes before deleting. It removes the matched QA history and financial/notification records, then only that test contact/membership and organisation. It preserves real user accounts, other memberships, plans, merchant configuration and Cron. It cannot recall emails already delivered. It does not reset invoice numbering. It is not yet executed or validated against the owner's live records. If any guard fails, stop and share the error; do not remove guard conditions.

Update: the owner has now confirmed files 01–04, including zero remaining QA organisation/subscription/invoice counts and successful scheduler runs. The earlier pending-cleanup wording above is historical. Do not rerun cleanup.

## Next feature: client website management

Run `05-website-management.sql` once to add website editing/sharing in Founder Console. Then run `06-website-management-validation.sql` and share its single JSON result. This migration adds columns/functions and leaves existing website visibility and memberships unchanged. Do not execute old migrations or run validation before 05 succeeds. See `frontend/WEBSITE-MANAGEMENT.md` (one directory up from this folder) for behaviour, checks and rollback limits.
