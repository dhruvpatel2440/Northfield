-- Read-only. Expected: true for every field except anon_execute,
-- authenticated_execute, and direct_service_table_access, which must be false.
select
  c.relrowsecurity as rls_enabled,
  p.prosecdef as security_definer,
  p.proconfig @> array['search_path=""'] as empty_search_path,
  has_function_privilege('service_role', p.oid, 'EXECUTE') as service_execute,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
  has_table_privilege('service_role', c.oid, 'SELECT, INSERT, UPDATE, DELETE') as direct_service_table_access
from pg_proc p
cross join pg_class c
where p.oid = 'public.consume_auth_otp_limit(text,text,text)'::regprocedure
  and c.oid = 'northfield_private.auth_otp_limits'::regclass;
