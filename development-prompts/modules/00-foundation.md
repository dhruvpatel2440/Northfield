# Module 00 · Technical foundation

> Implement Northfield's app foundation. Read the [master prompt](../00-master-build-prompt.md) and [shared contracts](../platform-contracts.md). Blueprint pp. 3, 14–15, 18–20. This module provides the conventions and deployable skeleton for all subsequent modules.

## Implement

1. Scaffold or adapt one Next.js App Router app with strict TypeScript, React, linting and a committed dependency lockfile. Separate public pages, Auth, Space and Console through boundaries such as route groups. Keep feature code grouped by domain and restrict server-only imports. Establish shared semantic layout, navigation, form, status and error patterns. Add default metadata, an intentionally sparse home shell, 404 and safe error handling.
2. Set up local Supabase services and version-controlled migrations, generated types, synthetic seeds, and production-safe bootstrap instructions. Document database reset for local data, migration testing, and environment-specific application setup. Keep secrets out of git and fixtures. Document which values go in the browser (Supabase URL and publishable key) and which stay on trusted runtimes (privileged project credentials, Brevo tokens, job signing keys and other secrets). Ensure public pages render with a local development fixture when external credentials are absent.
3. Confirm the deployment target in a small real-runtime spike. Start with Cloudflare Workers and its current supported Next.js deployment path. Test public server rendering, auth cookies and redirects, trusted server handlers, Supabase access, private response headers, dynamic asset loading and a scheduled HTTP/job entry. Test CPU and upload budgets, using authorized direct-to-storage uploads when appropriate. Pin the selected compatible runtime and record the trade-offs. Keep an eligible paid Vercel deployment as a fallback, or assess a React/Vite and Workers/Supabase split if the founder chooses it. Preserve prerendering for public pages in a fallback.
4. Establish CI commands for formatting/lint, type checks, local migration replay, test and production build. Use clean data and synthetic accounts for local and preview. Document a single setup path and staging variables. Add an application health signal without user data and structured error logs with redaction. Keep app and DB preview safe from live merchant, SMTP and customer integrations.

## Acceptance

- A clean checkout boots with documented commands, builds without live credentials and renders the skeleton on phone, tablet and laptop. Local migrations replay from an empty database.
- Target-runtime preview passes the deployment spike or the work records a specific incompatibility and demonstrates the selected replacement. Verify private headers and secrets separation and read back committed deployment config.
- The next module can work in this app without creating a second production repo, stack or auth system.

[Cloudflare Next.js guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/) · [Cloudflare limits](https://developers.cloudflare.com/workers/platform/limits/) · [Vercel Hobby policy](https://vercel.com/docs/plans/hobby) · [Supabase pricing](https://supabase.com/pricing)
