# Local Brevo verification

Brevo sends Northfield's verification and password recovery codes from the local Node server. Supabase continues to validate passwords, codes, sessions, database access and founder MFA. No cloud email hook is deployed.

Server-only configuration belongs in ignored `.env.local`: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `NORTHFIELD_OTP_SECRET` (at least 32 random characters), `NORTHFIELD_AUTH_EMAIL_PROVIDER=brevo`, and `NORTHFIELD_APP_ORIGIN`.

Restart the server after changing configuration. Never prefix private keys with `VITE_` or put them in browser code.

Codes are requested on registration, resend and password recovery. Enter the code in the same browser within 10 minutes. Challenges are signed HttpOnly cookies; passwords and codes are never stored in them. Successful verification clears the challenge. Supabase validates and consumes each code. Existing password login and founder authenticator MFA continue unchanged.

Local persistent PostgreSQL limits allow three emails and eight verification attempts per email per ten minutes, plus twenty sends globally. Hashed identifiers are stored in ignored `.northfield/otp-limits`. This configuration is for one local server process. Before production deployment, move limits to a shared durable store, configure a verified Northfield sending domain, and test delivery and abuse controls in that environment.

Email design lives in `supabase/functions/_shared/northfield-email.ts`: responsive inline HTML, cream/forest/lime branding and a plain-text alternative. A Brevo message ID acknowledges submission; it does not prove inbox delivery.

## Validation — 13 December 2026

Fresh fictional signup, Brevo submission, OTP verification, password login, persisted profile and logout passed against the real project. Recovery delivery was confirmed by the user; their received code verified successfully, password reset and subsequent login passed, and replaying that code was rejected. Test passwords were generated in memory and discarded. No founder privileges were granted or changed during these tests.

All 39 automated tests, TypeScript, lint and the production build passed. Login and registration fit 320, 390, 768, 1024 and 1440px with no horizontal overflow or browser page errors. Client Space and Founder Console themes were not modified.
