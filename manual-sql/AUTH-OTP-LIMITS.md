# Vercel signup and verification

Vercel needs a shared OTP rate limiter. The local Node host continues to use its existing local database. The shared limiter stores keyed hashes and counts for ten-minute windows. It stores no addresses, passwords or verification codes.

1. Open the existing Northfield project's Supabase SQL Editor. File 41 depends on the existing `northfield_private` schema and the standard Supabase roles.
2. Paste and run [41-auth-otp-limits.sql](41-auth-otp-limits.sql) once. Expect success with no result rows.
3. Run [42-auth-otp-limits-validation.sql](42-auth-otp-limits-validation.sql). Expect one row with `rls_enabled`, `security_definer`, `empty_search_path` and `service_execute` true. Expect `anon_execute`, `authenticated_execute` and `direct_service_table_access` false.
4. Share the validation result before testing registration on Vercel. The Vercel build must include the updated limiter before registration can use the new function.
