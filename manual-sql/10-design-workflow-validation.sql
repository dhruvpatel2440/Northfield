-- READ ONLY after file 09 commits successfully. Returns metadata only, no personal/request/file data.
begin read only;
select jsonb_build_object(
 'tables',(select jsonb_agg(jsonb_build_object('name',c.relname,'rls',c.relrowsecurity,'client_select',has_table_privilege('authenticated',c.oid,'select'),'client_insert',has_table_privilege('authenticated',c.oid,'insert'),'client_update',has_table_privilege('authenticated',c.oid,'update')) order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='northfield_private' and c.relname in ('design_requests','design_history','design_operations')),
 'rpc_grants',(select jsonb_agg(jsonb_build_object('name',p.proname,'anon_execute',has_function_privilege('anon',p.oid,'execute'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),'security_definer',p.prosecdef,'config',p.proconfig)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('design_workspace','design_action')),
 'helpers',(select jsonb_agg(jsonb_build_object('name',p.proname,'anon_execute',has_function_privilege('anon',p.oid,'execute'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),'config',p.proconfig)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='northfield_private' and p.proname in ('preserve_design_file','enqueue_design_notification','notification_eligible','pre_design_notification_eligible')),
 'file_history_trigger',(select tgenabled from pg_trigger where tgrelid='northfield_private.project_files'::regclass and tgname='preserve_design_file'),
 'notification_kinds',(select pg_get_constraintdef(oid) from pg_constraint where conrelid='northfield_private.notification_events'::regclass and conname='notification_events_kind_check'),
 'local_adapter_enabled',position('design_workspace' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0 and position('design_action' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0
) as northfield_design_check;
commit;
