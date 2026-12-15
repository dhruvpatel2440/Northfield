# Publishing, settings, reporting and basic website analytics

Console Portfolio, Settings, Website analytics and Studio reporting now use `/api/studio`, with server founder/MFA checks and independently guarded Postgres RPCs. Client analytics use `/api/site-metrics?organization=...` and current membership checks. Existing workspace themes and retained tab state are preserved.

Portfolio supports new private drafts, existing content edits, classification (concept/personal/client), public cover images, rights/permission notes and explicit publication. Review precedes each write. Public server loaders read only the published projection; private rights notes never enter it. Unpublished slugs return 404. Configured database failures fail visibly rather than resurrecting static content. No-credential local builds retain the original labelled concept fixtures. Existing public concept records were preserved by the migration; their continued presence does not certify asset rights for production.

Public Work, homepage and service selections share this source. Market, collection, detail and homepage template loaders also read the authoritative published billing catalogue during server rendering, including current prices. Checkout still independently validates price, rights/delivery readiness and entitlement grants. Product details and cover assets remain curated source content; this feature does not invent real template assets, counts or permissions, and no product was enabled for sale by the agent.

Settings control actual **new brief intake**, not browser demo data. The service-only intake wrapper enforces pause, preserves already-successful retries, and leaves booking requests independent. It keeps form drafts on a recoverable paused response. Existing approved merchant configuration and prices are untouched.

Website analytics accept **aggregate imports** from an authorised report: named source, inclusive date range, visitors and pageviews. Permission evidence remains founder-only. Both measurement sharing and website sharing are required for client visibility. No visitor identifiers, third-party tracking, provider credentials or automatic analytics synchronisation are introduced. The client sees the measured range/source/update time or an honest unconfigured state. Prior snapshots are retained in private operation history.

Reporting separates active paid-term MRR from recorded verified cash and refunds over a rolling 30-day window. MRR divides each active unexpired term's price by its interval in months; grace/expired terms are excluded. Credits and refunds use their reconciliation record creation timestamps. Active delivery clients have unfinished projects; payable invoice counts exclude expired invoices. Dates are displayed in India time. This is operational reporting, not an accounting statement.

All writes use canonical retry identities, revision checks, transaction locks and private before/after audit history. Ordinary refreshes/filters preserve drafts; newer versions require explicit draft reset. No browser table-write grants, role changes or live email sends were added.

## SQL checkpoint

Prerequisites: website 05/06, leads 07/08 and design 09/10. The owner supplied file 12's metadata result on 15 December 2026, confirming file 11 application, all five RLS/private tables, expected RPC grants, safe search paths, local adapter and zero integrity errors. **Do not rerun file 11 or earlier migrations.** SQL Editor application is distinct from migration-history registration.

Canonical migration: `supabase/migrations/20261215110000_studio_publishing_analytics.sql`; owner files: `manual-sql/11-studio-publishing-analytics.sql` and `12-studio-publishing-analytics-validation.sql`. No remote SQL was executed by the agent. Signed-in hosted write acceptance is separate from metadata and local PGlite/API/component tests.

Transactions roll back on failure. After real content/history exists, use a reviewed forward correction or backup/restore; dropping records is not a safe rollback. Existing intake RPC callers retain the original public signature; its older implementation is callable only from the definer wrapper.
