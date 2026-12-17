-- Module 10 read-only metadata/integrity. No inbox titles, recipients or private content.
select jsonb_build_object(
 'inbox_rls',(select relrowsecurity from pg_class where oid='northfield_private.notification_inbox'::regclass),
 'recipient_unique',exists(select 1 from pg_constraint where conrelid='northfield_private.notification_inbox'::regclass and contype='u' and pg_get_constraintdef(oid) like '%source_key, recipient_id%'),
 'inbox_indexes',(select count(*) from pg_indexes where schemaname='northfield_private' and indexname in ('inbox_recipient_page','inbox_recipient_unread','inbox_recipient_category','inbox_event')),
 'capture_triggers',(select count(*) from pg_trigger where not tgisinternal and tgname in ('inbox_from_mail','inbox_onboarding','inbox_support','inbox_support_comment','inbox_file','inbox_refund','inbox_subscription') and tgenabled='O'),
 'direct_private_access',(select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and has_table_privilege(rolname,'northfield_private.notification_inbox','select,insert,update,delete')),
 'direct_sequence_access',(select count(*) from pg_roles where rolname in ('anon','authenticated','service_role') and has_sequence_privilege(rolname,'northfield_private.notification_inbox_position_seq','usage,select,update')),
 'private_execution',(select count(*) from pg_roles r cross join (values('northfield_private.inbox_put(text,uuid,boolean,text,text,text,uuid,uuid,text,uuid)'),('northfield_private.capture_inbox_mail()'),('northfield_private.capture_inbox_domain()'),('northfield_private.inbox_access(uuid,uuid,boolean)')) f(signature) where r.rolname in ('anon','authenticated','service_role') and has_function_privilege(r.rolname,f.signature,'execute')),
 'anonymous_inbox',has_function_privilege('anon','public.notification_inbox(text,jsonb,boolean)','execute'),
 'authenticated_inbox',has_function_privilege('authenticated','public.notification_inbox(text,jsonb,boolean)','execute'),
 'service_direct_inbox',has_function_privilege('service_role','public.notification_inbox(text,jsonb,boolean)','execute'),
 'anonymous_mail_service',has_function_privilege('anon','public.notification_service(text,jsonb)','execute'),
 'authenticated_mail_service',has_function_privilege('authenticated','public.notification_service(text,jsonb)','execute'),
 'service_mail_service',has_function_privilege('service_role','public.notification_service(text,jsonb)','execute'),
 'local_adapter',position('notification_inbox' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0,
 'duplicate_recipients',(select count(*) from (select source_key,recipient_id from northfield_private.notification_inbox group by source_key,recipient_id having count(*)>1) d),
 'invalid_read_times',(select count(*) from northfield_private.notification_inbox where read_at<created_at),
 'orphan_recipients',(select count(*) from northfield_private.notification_inbox i left join auth.users u on u.id=i.recipient_id where u.id is null),
 'inbox_rows',(select count(*) from northfield_private.notification_inbox),
 'existing_mail_events',(select count(*) from northfield_private.notification_events),
 'function',(select jsonb_build_object('name',proname,'security_definer',prosecdef,'configuration',proconfig) from pg_proc where oid='public.notification_inbox(text,jsonb,boolean)'::regprocedure)
) northfield_notification_inbox_check;
