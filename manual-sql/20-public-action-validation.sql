-- Read only. Run after file 19 commits.
select jsonb_build_object(
 'ownership_rls',(select relrowsecurity from pg_class where oid='northfield_private.intake_actors'::regclass),
 'anonymous_intake',has_function_privilege('anon','public.northfield_submit_verified_intake(uuid,uuid,text,jsonb,text,text)','execute'),
 'authenticated_intake',has_function_privilege('authenticated','public.northfield_submit_verified_intake(uuid,uuid,text,jsonb,text,text)','execute'),
 'service_verified_intake',has_function_privilege('service_role','public.northfield_submit_verified_intake(uuid,uuid,text,jsonb,text,text)','execute'),
 'service_legacy_intake',has_function_privilege('service_role','public.northfield_submit_intake(uuid,text,jsonb,text,text)','execute'),
 'service_pre_studio_intake',has_function_privilege('service_role','public.pre_studio_submit_intake(uuid,text,jsonb,text,text)','execute'),
 'direct_actor_insert',has_table_privilege('authenticated','northfield_private.intake_actors','INSERT'),
 'direct_request_insert',has_table_privilege('authenticated','northfield_private.intake_requests','INSERT'),
 'anonymous_checkout',has_function_privilege('anon','public.billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'authenticated_checkout',has_function_privilege('authenticated','public.billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'preserved_checkout_execution',has_function_privilege('authenticated','northfield_private.module03_billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'ownership_rows',(select count(*) from northfield_private.intake_actors),
 'unlinked_legacy_requests',(select count(*) from northfield_private.intake_requests r where not exists(select 1 from northfield_private.intake_actors a where a.request_key=r.request_key)),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'security_definer',p.prosecdef,'configuration',p.proconfig))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('northfield_submit_verified_intake','billing_action'))
) as northfield_public_action_check;
