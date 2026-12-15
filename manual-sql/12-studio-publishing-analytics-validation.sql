-- Read only, after file 11 has committed. No client data or private notes returned.
begin read only;
select jsonb_build_object(
 'tables',(select jsonb_agg(jsonb_build_object('name',c.relname,'rls',c.relrowsecurity,'client_select',has_table_privilege('authenticated',c.oid,'select'),'client_insert',has_table_privilege('authenticated',c.oid,'insert'),'client_update',has_table_privilege('authenticated',c.oid,'update')) order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='northfield_private' and c.relname in ('studio_portfolio','studio_settings','site_measurements','studio_operations','studio_history')),
 'rpc_grants',(select jsonb_agg(jsonb_build_object('name',p.proname,'anon_execute',has_function_privilege('anon',p.oid,'execute'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),'service_execute',has_function_privilege('service_role',p.oid,'execute'),'security_definer',p.prosecdef,'config',p.proconfig) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('studio_catalog','studio_workspace','studio_action','site_metrics','northfield_submit_intake','pre_studio_submit_intake')),
 'intake_settings_present',(select count(*)=1 from northfield_private.studio_settings where singleton=true),
 'invalid_portfolio_records',(select count(*) from northfield_private.studio_portfolio where not northfield_private.valid_portfolio(content)),
 'cross_org_measurements',(select count(*) from northfield_private.site_measurements m join public.space_websites w on w.id=m.website_id where m.organization_id<>w.organization_id),
 'local_adapter_enabled',position('studio_workspace' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0 and position('studio_action' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0
) as northfield_studio_check;
commit;
