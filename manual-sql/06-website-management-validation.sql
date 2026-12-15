-- READ ONLY; run after 05 succeeds. No website records or access grants are created here.
begin read only;
select jsonb_build_object(
 'columns',(select coalesce(jsonb_agg(jsonb_build_object('name',column_name,'nullable',is_nullable,'default',column_default) order by column_name),'[]') from information_schema.columns where table_schema='public' and table_name='space_websites' and column_name in ('revision','updated_at')),
 'rpc_grants',(select coalesce(jsonb_agg(jsonb_build_object('name',p.proname,'anon_execute',has_function_privilege('anon',p.oid,'execute'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),'security_definer',p.prosecdef,'config',p.proconfig)),'[]') from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('website_workspace','website_action')),
 'client_direct_insert',has_table_privilege('authenticated','public.space_websites','insert'),
 'client_direct_update',has_table_privilege('authenticated','public.space_websites','update'),
 'rls_enabled',(select relrowsecurity from pg_class where oid='public.space_websites'::regclass),
 'client_policies',(select coalesce(jsonb_agg(jsonb_build_object('name',policyname,'command',cmd,'using',qual)),'[]') from pg_policies where schemaname='public' and tablename='space_websites'),
 'local_adapter_enabled',position('website_workspace' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0 and position('website_action' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0
) as northfield_websites_check;
commit;
