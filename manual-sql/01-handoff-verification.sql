-- READ ONLY. Run in the existing Northfield project: tgwcsdqpfmgvciyophmy.
-- Returns ONE JSON result to copy back. Changes no application data.
-- If this reports a missing relation, stop and send the exact error; do not recreate tables.
begin read only;
select jsonb_build_object(
 'tables', (select coalesce(jsonb_agg(jsonb_build_object('schema',table_schema,'table',table_name) order by table_schema,table_name),'[]'::jsonb)
   from information_schema.tables
   where (table_schema='public' and table_name in ('organizations','memberships','founder_admins','space_projects'))
      or (table_schema='northfield_private' and table_name in ('meetings','billing_invoices','notification_events','notification_outbox','subscription_plans','subscriptions','subscription_cycles','subscription_job'))),
 'migrations', (select coalesce(jsonb_agg(jsonb_build_object('version',version,'name',name) order by version),'[]'::jsonb) from supabase_migrations.schema_migrations),
 'rpc_grants', (select coalesce(jsonb_agg(jsonb_build_object(
    'function',p.proname,'arguments',pg_get_function_identity_arguments(p.oid),
    'anon_execute',has_function_privilege('anon',p.oid,'execute'),
    'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),
    'service_execute',has_function_privilege('service_role',p.oid,'execute')) order by p.proname),'[]'::jsonb)
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname in ('subscription_workspace','subscription_action','subscription_service','notification_service','billing_read','meeting_workspace')),
 'fixture_organization', (select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'name',o.name)),'[]'::jsonb)
   from public.organizations o where o.id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
 'fixture_subscriptions', (select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'organization_id',s.organization_id,'status',s.status,'cancel_at_period_end',s.cancel_at_period_end)),'[]'::jsonb)
   from northfield_private.subscriptions s where s.id='81e72833-6c7f-4d34-8f8a-c9ac1919bb4f' or s.organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
 'fixture_record_counts', jsonb_build_object(
   'projects',(select count(*) from public.space_projects where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
   'invoices',(select count(*) from northfield_private.billing_invoices where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
   'memberships',(select count(*) from public.memberships where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6')),
 'scheduler', (select jsonb_build_object('status',status,'last_run',last_run,'last_success',last_success,'next_at',next_at,'error_code',error_code) from northfield_private.subscription_job where singleton),
 'pg_cron', (select coalesce(jsonb_agg(jsonb_build_object('name',extname,'version',extversion)),'[]'::jsonb) from pg_extension where extname='pg_cron')
) as northfield_handoff_check;
commit;
