-- READ ONLY. Return metadata only; no emails, codes, secrets, Auth session rows or IDs.
select jsonb_build_object(
 'auth_sessions_present',to_regclass('auth.sessions') is not null,
 'session_columns',(select jsonb_object_agg(column_name,udt_name) from information_schema.columns where table_schema='auth' and table_name='sessions' and column_name in ('id','user_id','not_after')),
 'founder_accounts',(select count(*) from public.founder_admins),
 'verified_founder_accounts',(select count(*) from public.founder_admins a join auth.users u on u.id=a.user_id where u.email_confirmed_at is not null),
 'current_guard_hash',(select md5(replace(prosrc,E'\r','')) from pg_catalog.pg_proc where oid='northfield_private.founder_mfa_satisfied()'::regprocedure),
 'email_objects_absent',to_regclass('northfield_private.founder_email_sessions') is null and to_regclass('northfield_private.founder_email_limits') is null and to_regprocedure('public.founder_email_service(text,uuid,uuid,text,uuid,text,text,bigint)') is null,
 'direct_aal_functions',(select coalesce(jsonb_agg(n.nspname||'.'||p.proname order by n.nspname,p.proname),'[]') from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','northfield_private') and p.prokind='f' and p.prosrc like '%aal2%')
) as founder_email_preflight;
