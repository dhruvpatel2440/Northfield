# Founder access during local development

The requested MFA skip is explicit and disabled by default. It never makes a client into a founder, skips verified login or changes a user's actual MFA session level.

For this local workstation, ignored `.env.local` sets `NORTHFIELD_LOCAL_MFA_SKIP=1`. `npm run preview` uses `scripts/local-host.mjs`, which accepts this only on a loopback bind and outside production; it starts the local runtime with `NODE_ENV=development` and `NORTHFIELD_RUNTIME=local`. Vite development accepts the same flag. The server also requires the request origin and configured app origin to match a loopback address and rejects forwarded/proxy requests. Hostname alone cannot enable the skip.

Only a verified user with a current `founder_admins` assignment receives `localMfaBypass: true`. `mfa` remains the real provider result. The Console shell, route guard and APIs use the separate flag. A banner identifies the local exception.

Database operations use a narrow `service_local_founder` RPC with the existing server-only secret. Browser roles cannot execute it. It rechecks the verified founder assignment, permits only the five studio RPCs, uses an explicit local transaction marker and records its actor and operation in the founder audit. It does not mint an aal2 JWT, return the server key or grant any founder assignment. Ordinary public/authenticated calls to existing RPCs still require real MFA. The service role already has administrative database access; this adapter confines the application's use of it to the guarded local path.

Before deployment, remove `NORTHFIELD_LOCAL_MFA_SKIP` and use `NODE_ENV=production`. The production guard rejects the skip even if the local flag is accidentally retained. Starting the local preview helper with that flag in a production runtime fails closed. Never publish the loopback development server through a tunnel or reverse proxy as a substitute for production deployment.

To return to MFA locally, remove the flag and restart. Existing verified authenticators and all production browser/session policies remain intact. Sign in using the already assigned founder account, then open `/console`. New personal/client accounts cannot enter this workspace.

Validation: migration 20261213085254 is applied to the hosted project. The signed-in local Founder Console and payment review panels load real database data. Hosted checks confirmed browser aal1 calls remain denied and the service adapter is inaccessible to browser roles. The production startup guard rejects the local flag. TypeScript/build checks and 31 targeted authentication/database tests passed.
