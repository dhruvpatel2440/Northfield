-- Read only. Run after file 25 commits. No customer/private-offer text is returned.
select jsonb_build_object(
 'private_tables',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='northfield_private' and c.relname in ('care_policy','plan_versions') and c.relrowsecurity),
 'direct_private_access',(select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='northfield_private' and c.relname in ('care_policy','plan_versions') and (has_table_privilege('authenticated',c.oid,'SELECT') or has_table_privilege('authenticated',c.oid,'INSERT'))),
 'plan_columns',(select count(*) from information_schema.columns where table_schema='northfield_private' and table_name='subscription_plans' and column_name in ('description','setup_paise','features','capabilities','intervals','terms','revision','archived_at','created_at')),
 'subscription_columns',(select count(*) from information_schema.columns where table_schema='northfield_private' and table_name='subscriptions' and column_name in ('plan_revision','features','capabilities','offer_owner_id','offer_expires_at','offer_status')),
 'care_request_column',exists(select 1 from information_schema.columns where table_schema='public' and table_name='space_tickets' and column_name='care_capability'),
 'anonymous_catalog',has_function_privilege('anon','public.subscription_catalog()','execute'),
 'anonymous_subscription_action',has_function_privilege('anon','public.subscription_action(text,uuid,uuid,integer,jsonb,uuid)','execute'),
 'authenticated_subscription_action',has_function_privilege('authenticated','public.subscription_action(text,uuid,uuid,integer,jsonb,uuid)','execute'),
 'anonymous_capability',has_function_privilege('anon','public.subscription_capability(uuid,text)','execute'),
 'authenticated_capability',has_function_privilege('authenticated','public.subscription_capability(uuid,text)','execute'),
 'direct_private_capability',has_function_privilege('authenticated','northfield_private.paid_care_capability(uuid,text,timestamptz)','execute'),
 'preserved_boundary_execution',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='northfield_private' and p.proname in ('module06_subscription_action','module06_subscription_workspace','module06_space_action','module06_billing_action','module06_founder_workspace') and (has_function_privilege('authenticated',p.oid,'execute') or has_function_privilege('service_role',p.oid,'execute'))),
 'billing_lock_boundary',position('northfield-subscription-billing' in pg_get_functiondef('public.billing_action(text,uuid,uuid,jsonb,uuid)'::regprocedure))>0,
 'policy',(select jsonb_build_object('approved',approved,'version',version,'feature_grace',feature_grace,'approved_on',approved_on) from northfield_private.care_policy),
 'incomplete_published_plans',(select count(*) from northfield_private.subscription_plans where enabled and archived_at is null and (length(description)<10 or jsonb_array_length(features)=0)),
 'missing_current_plan_versions',(select count(*) from northfield_private.subscription_plans p where not exists(select 1 from northfield_private.plan_versions v where v.plan_id=p.id and v.revision=p.revision)),
 'overlapping_open_plans',(select count(*) from (select organization_id from northfield_private.subscriptions where status<>'cancelled' group by organization_id having count(*)>1) invalid),
 'legacy_scope_snapshots',(select count(*) from northfield_private.subscriptions where plan_revision is null),
 'existing_plans',(select jsonb_agg(jsonb_build_object('id',id,'monthly_paise',monthly_paise,'yearly_paise',yearly_paise,'enabled',enabled,'version',version) order by id) from northfield_private.subscription_plans where id in ('starter','growth','premium')),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'security_definer',p.prosecdef,'configuration',p.proconfig)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('subscription_catalog','subscription_action','subscription_workspace','subscription_capability','space_action','billing_action','founder_workspace'))
) as northfield_plans_check;
