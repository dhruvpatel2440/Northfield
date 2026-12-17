-- Read only. Run after file 15 commits.
with boundary as (
 select p.oid,p.proname,p.prosecdef,p.proconfig
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in (
  'client_workspace_id','space_member','space_action','design_workspace',
  'design_action','site_metrics','project_files','subscription_workspace',
  'subscription_action','billing_read','billing_action')
), preserved as (
 select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='northfield_private' and p.proname in (
  'module02_space_action','module02_design_workspace','module02_design_action',
  'module02_site_metrics','module02_project_files','module02_subscription_workspace',
  'module02_subscription_action','module02_billing_read','module02_billing_action')
)
select jsonb_build_object(
 'boundary_count',(select count(*) from boundary),
 'preserved_count',(select count(*) from preserved),
 'anonymous_boundary_execution',(select count(*) from boundary where has_function_privilege('anon',oid,'execute')),
 'authenticated_boundary_execution',(select count(*) from boundary where has_function_privilege('authenticated',oid,'execute')),
 'authenticated_preserved_execution',(select count(*) from preserved where has_function_privilege('authenticated',oid,'execute')),
 'service_preserved_execution',(select count(*) from preserved where has_function_privilege('service_role',oid,'execute')),
 'unsafe_boundary_configuration',(select count(*) from boundary where not prosecdef or not ('search_path=""'=any(coalesce(proconfig,'{}'::text[])))),
 'invalid_mappings',(select count(*) from northfield_private.account_workspaces a where not exists(
   select 1 from public.memberships m where m.user_id=a.user_id and m.organization_id=a.organization_id)),
 'unassigned_multiple_memberships',(select count(*) from (
   select m.user_id from public.memberships m left join northfield_private.account_workspaces a on a.user_id=m.user_id
   where a.user_id is null group by m.user_id having count(*)>1
 ) ambiguous)
) as northfield_client_workspace_check;
