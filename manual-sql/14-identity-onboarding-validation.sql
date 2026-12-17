-- Read-only. Run after file 13 commits successfully.
select jsonb_build_object(
 'tables', (select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='northfield_private' and c.relname in ('account_workspaces','recovery_uses') and c.relrowsecurity),
 'anonymous_onboarding',has_function_privilege('anon','public.account_workspace()','execute'),
 'authenticated_onboarding',has_function_privilege('authenticated','public.account_workspace()','execute'),
 'anonymous_recovery',has_function_privilege('anon','public.consume_recovery(uuid)','execute'),
 'direct_mapping_write',has_table_privilege('authenticated','northfield_private.account_workspaces','INSERT'),
 'invalid_mappings',(select count(*) from northfield_private.account_workspaces a
   where not exists(select 1 from public.memberships m where m.user_id=a.user_id and m.organization_id=a.organization_id)),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'security_definer',p.prosecdef,'configuration',p.proconfig))
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname in ('account_workspace','consume_recovery'))
) as northfield_identity_check;
