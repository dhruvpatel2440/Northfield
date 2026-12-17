-- Read-only Module 11 metadata/counts. No source bodies, account identities or secrets.
select jsonb_build_object(
 'gap_rls',(select relrowsecurity from pg_class where oid='northfield_private.activity_gaps'::regclass),
 'private_table_access',(select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and has_table_privilege(rolname,'northfield_private.activity_gaps','select,insert,update,delete')),
 'private_view_access',(select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and has_table_privilege(rolname,'northfield_private.activity_feed','select,insert,update,delete')),
 'private_execution',(select count(*) from pg_roles r cross join (values('northfield_private.activity_immutable()'),('northfield_private.capture_activity_gap()'),('northfield_private.capture_activity_role()')) f(signature) where r.rolname in ('anon','authenticated','service_role') and has_function_privilege(r.rolname,f.signature,'execute')),
 'anonymous_activity',has_function_privilege('anon','public.founder_activity(text,jsonb)','execute'),
 'authenticated_activity',has_function_privilege('authenticated','public.founder_activity(text,jsonb)','execute'),
 'service_direct_activity',has_function_privilege('service_role','public.founder_activity(text,jsonb)','execute'),
 'anonymous_auth_writer',has_function_privilege('anon','public.record_auth_activity(uuid,text,text,uuid)','execute'),
 'authenticated_auth_writer',has_function_privilege('authenticated','public.record_auth_activity(uuid,text,text,uuid)','execute'),
 'service_auth_writer',has_function_privilege('service_role','public.record_auth_activity(uuid,text,text,uuid)','execute'),
 'append_only_trigger',exists(select 1 from pg_trigger where tgname='activity_append_only' and tgenabled='O' and tgrelid='northfield_private.activity_gaps'::regclass),
 'capture_triggers',(select count(*) from pg_trigger where tgname in ('activity_auth_account','activity_membership','activity_primary_workspace','activity_client_file','activity_email_state','activity_role_billing','activity_role_design','activity_role_meeting','activity_role_care','activity_role_lead','activity_role_studio') and tgenabled='O'),
 'activity_indexes',(select count(*) from pg_indexes where schemaname='northfield_private' and indexname in ('activity_gap_page','activity_gap_actor','activity_gap_org','activity_gap_category','activity_founder_page','activity_space_page','activity_billing_page','activity_meeting_page','activity_design_page','activity_care_page','activity_lead_page','activity_studio_page','activity_product_page')),
 'local_adapter',position('founder_activity' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0,
 'duplicate_events',(select count(*) from (select event_id from northfield_private.activity_feed group by event_id having count(*)>1) d),
 'duplicate_gap_keys',(select count(*) from (select source_key from northfield_private.activity_gaps group by source_key having count(*)>1) d),
 'unsafe_gap_fields',(select count(*) from northfield_private.activity_gaps where changes-'published'-'state'-'role'-'status'<>'{}'::jsonb),
 'future_gap_rows',(select count(*) from northfield_private.activity_gaps),
 'retained_founder_rows',(select count(*) from northfield_private.founder_audit),
 'available_activity_rows',(select count(*) from northfield_private.activity_feed),
 'functions',(select jsonb_agg(jsonb_build_object('name',proname,'security_definer',prosecdef,'configuration',proconfig) order by proname) from pg_proc where oid in ('public.founder_activity(text,jsonb)'::regprocedure,'public.record_auth_activity(uuid,text,text,uuid)'::regprocedure))
) northfield_founder_activity_check;
