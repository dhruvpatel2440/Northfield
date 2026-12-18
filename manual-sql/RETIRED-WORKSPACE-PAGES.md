# Retire the four removed workspace pages

The owner confirmed: keep the remaining screens/design/features and separate their shared dependencies. This is module retirement, not a platform restart or a new copy of every table.

## Current checkpoint

18 December 2026: owner supplied successful file 45 metadata; file 44 is inferred applied. Every validation boolean is true, and all eight shared counts match the owner preflight exactly (4 projects, 1 update, 6 files, 6 inbox items, 3 invoices, 1 document, 28 mail events, 24 outbox rows). Dedicated website/measurement tables and obsolete functions are removed; shared tables/RLS/grants and records are preserved. **Do not rerun file 44.**

Compatible backend deployment `dpl_AGnyqFUNnFjMR63neWvi3U1LT1hp` remains the release checkpoint. Avoid rolling back to the older app that queries the removed website table. No agent-run hosted SQL occurred. Ordinary signed-in post-cleanup workflows are a separate acceptance check. The historical execution steps below are retained for documentation, not a request to repeat them.

## What is removed

- Websites: HTTP handler, request schema, founder RPCs and URL helper; `public.space_websites` and its rows.
- Website Analytics: HTTP read path, analytics write action/schema, studio analytics projections and RPCs; `northfield_private.site_measurements` and its rows.
- Communications / Founder Email management: console list/retry HTTP actions and `public.notification_console(text,uuid)`. There is no separate Communications table: the delivery outbox is shared with live billing, design, project and meeting workflows.
- Files standalone page: its frontend was already removed. Its attachment service is now consumed only by remaining Project/Design screens; it has no exclusive page database table to drop.

## Remaining module ownership

| Remaining module | Preserved dependencies |
| --- | --- |
| Projects | `space_projects`, `space_updates`, milestones, approvals/feedback, project file service |
| Projects and Design | `northfield_private.project_files`, private Storage bucket/objects, upload/download boundaries |
| Notifications and transactional delivery | inbox, event/outbox tables, email service, webhook, scheduled dispatcher and deduplication |
| Billing, Care, Orders, Library | invoices, proofs, credits, refunds, fulfillment, entitlements, documents |
| Portfolio, Settings, Reporting, Activity | studio tables/functions with analytics removed; historical audits retained |

Existing shared tables already belong to those remaining modules. Reusing them keeps record IDs, storage paths, version history, foreign keys and payment/email deduplication intact. No duplicate replacement tables or account reseeding are required. Historical website audit/operation records in shared history remain; a removed website target reports unavailable rather than querying a dropped table.

## Required sequence

1. Keep the existing Supabase project. Do not rerun earlier migrations. Prerequisites are the existing schema through Modules 00–12 and owner files 41/42. New canonical migration: `frontend/supabase/migrations/20261218010000_retire_workspace_pages.sql`.
2. In Supabase SQL Editor, open **43-retired-pages-preflight.sql**. Run this read-only file and return the complete `retirement_preflight` JSON. Do not run 44 yet. Expected function hashes: `studio_workspace=6cb8676599b1368e2cdd17bea504def6`, `studio_action=c2d249369fd3a5134c7ba77c70d3dfb7`. Expected dependent views: empty. Expected table-referencing function names: `northfield_private.module02_site_metrics`, `public.website_workspace`, `public.website_action`, `public.studio_workspace`, `public.studio_action`, and `public.founder_activity` (order does not matter). Any additional function/view requires review. Counts are informational and require owner review; zero is not assumed.
3. Ensure the compatible backend release is deployed first. The earlier frontend-only release is not enough: its `/api/space` still reads the old website table. New code stops those reads, retires website/metrics endpoints with HTTP 410, rejects analytics mutations, and removes email-console list/retry while preserving protected processing/webhook delivery. Wait for the actual preflight review and backend deployment checkpoint.
4. Export/back up the two dedicated tables if their records must be retained outside the app. File **44-retire-workspace-pages.sql** permanently drops their tables and rows. It does not copy or delete shared module records or Storage objects. Keep the backup locally; do not paste private records into chat.
5. After the prior checks, open a fresh SQL Editor query and run file **44** once as the project database owner. Expected: Success / No rows returned. It is identical to the canonical migration. It checks the reviewed studio function bodies, patches only the retired local-adapter/activity branches, and uses explicit DROP statements without CASCADE. An unexpected schema/dependency mismatch aborts everything. If it fails, issue `rollback;` in that SQL Editor session, return the error, and stop; do not add CASCADE or manually delete dependencies.
6. Open **45-retired-pages-validation.sql** in a fresh query. Run it read-only and return the complete `retirement_validation` JSON. Every boolean should be true. Shared counts should not decrease due to the cleanup; normal concurrent application writes may increase them.
7. Then verify signed-in Projects/Design attachments, notifications, portfolio/settings/reporting, billing/documents, and historical Activity through the ordinary app. No test email, fake payment, hosted fixture, or admin-key write is needed for these metadata checks.

No remote SQL or table deletion has been performed by the agent. Existing historical migrations remain unchanged for reproducible schema installation; the new cleanup migration runs after them. Do not apply the new migration to an earlier database without all prerequisites.
