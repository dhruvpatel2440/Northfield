# Prepared hosting choice

Owner delegated the hosting choice on 15 December 2026. Selected candidate: **one Render Starter Node web service in Singapore**, retaining the existing Supabase project. Keep the in-process mail dispatcher with the app; do not add a second paid worker or a new database for this initial small deployment.

Render advertises always-on hosting from **US$7/month**; this is a compute baseline, not a total operating cost guarantee. Domain, provider usage, taxes and upgrades are separate. Sources checked on 15 December 2026: [Render pricing](https://render.com/pricing), [always-on hosting baseline](https://render.com/hosting/docker), [Blueprint reference](https://render.com/docs/blueprint-spec), [Node version selection](https://render.com/docs/node-version), [health checks](https://render.com/docs/health-checks).

The reviewable definition is `../render.yaml`: Node native runtime, Singapore, Starter, one instance, frontend root, dependency install/build, `npm start`, `/api/health` and automatic deployment disabled. The production Node version is pinned to Render's documented current default patch, 24.24.0; the actual workstation checks ran on 24.12.0. CI/target-runtime verification is still needed before promoting that runtime. No provider account, service, domain, deployment or charge was created by the agent.

No brand/domain availability or rights clearance has been established. Use the service's actual assigned `onrender.com` HTTPS address as the initial canonical origin after service creation, and configure its exact value manually. Do not assume `northfield-studio.onrender.com` is available. A custom domain can follow after the owner approves and acquires it.

## Owner-controlled deployment steps

1. Review the paid Starter service and this exact configuration. Confirm the recurring spend before service creation. No payment/account terms are accepted automatically.
2. Connect the intended repository to Render and review the Blueprint. Keep automatic deployment disabled. No new Postgres, storage or Redis service is needed.
3. Enter the existing server configuration manually in Render's secret/environment UI. `sync: false` placeholders deliberately contain no credentials. Never commit, paste into chat, upload `.env.local` or send credentials through agent tools. Set `NORTHFIELD_APP_ORIGIN` to the actual assigned HTTPS origin. Preserve the existing Supabase project and account assignments.
4. Review the Auth redirect/callback allowlist manually for that exact origin. Production MFA remains required; all local exceptions are explicitly off. Keep indexing, notification dispatch and app lifecycle workers off during the first runtime smoke test. The existing database Cron is separate and must not be disabled as a deployment shortcut.
5. Build and start the service; inspect actual health, homepage, public catalogue, auth redirects, private caching, uploads and Node memory. These checks have not been run on Render. The 512 MB Starter class needs observed memory headroom; upgrade only from real measurements and owner approval.
6. Run the controlled acceptance matrix before allowing customer traffic. The owner authorised synthetic records and test messages only to `dhruvkhirsariya590@gmail.com`. Keep test mode/allowlist until broader live sending is separately approved. Starting a worker can drain earlier queue events, so inspect queued recipients and uncertain states first.
7. After valid sender/webhook/queue results, explicitly enable dispatch and lifecycle operation as appropriate. Verify actual delivery separately from provider acceptance. Approve content/policies/backup/recovery and then opt into public indexing. Do not enable all template sales as part of deployment.
8. Record build identity, host logs, SQL checkpoint, restore evidence, actual service URL and rollback artifact in the release record. Preserve the previous deploy for app rollback; never replay historic SQL to roll back an application build.

This plan is prepared for review. A production deployment or its costs have not been approved by mere file creation, and production readiness is not claimed.
