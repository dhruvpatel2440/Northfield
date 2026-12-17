-- Read-only Module 07 metadata/integrity. No private delivery/customer fields.
select jsonb_build_object(
 'checkout_review_column',exists(select 1 from information_schema.columns where table_schema='northfield_private' and table_name='billing_operations' and column_name='checkout_review' and data_type='jsonb'),
 'anonymous_billing_action',has_function_privilege('anon','public.billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'authenticated_billing_action',has_function_privilege('authenticated','public.billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'anonymous_delivery',has_function_privilege('anon','public.billing_asset(text)','execute'),
 'authenticated_delivery',has_function_privilege('authenticated','public.billing_asset(text)','execute'),
 'preserved_boundary_execution',(select count(*) from pg_roles r where r.rolname in ('anon','authenticated','service_role') and has_function_privilege(r.rolname,'northfield_private.module07_billing_action(text,uuid,uuid,jsonb,uuid)','execute')),
 'direct_commercial_access',(select count(*) from (values('billing_orders'),('billing_invoices'),('billing_entitlement_sources'),('billing_assets'),('billing_operations')) t(name) where has_table_privilege('authenticated','northfield_private.'||name,'select,insert,update,delete')),
 'buyer_read_boundary',position('list_orders' in pg_get_functiondef('public.billing_action(text,uuid,uuid,jsonb,uuid)'::regprocedure))>0 and position('list_library' in pg_get_functiondef('public.billing_action(text,uuid,uuid,jsonb,uuid)'::regprocedure))>0,
 'billing_lock_boundary',position('northfield-subscription-billing' in pg_get_functiondef('public.billing_action(text,uuid,uuid,jsonb,uuid)'::regprocedure))>0,
 'invalid_active_sources',(select count(*) from northfield_private.billing_entitlement_sources s join northfield_private.billing_invoices i on i.id=s.invoice_id where s.revoked_at is null and (i.kind<>'market' or i.buyer_id is distinct from s.buyer_id or not exists(select 1 from northfield_private.billing_fulfillments f where f.invoice_id=i.id) or not exists(select 1 from jsonb_array_elements(i.lines) l where l->>'slug'=s.slug))),
 'existing_orders',(select count(*) from northfield_private.billing_orders),
 'existing_active_sources',(select count(*) from northfield_private.billing_entitlement_sources where revoked_at is null),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'security_definer',p.prosecdef,'configuration',p.proconfig) order by p.proname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('billing_action','billing_asset','billing_read','billing_catalog'))
) northfield_template_orders_check;
