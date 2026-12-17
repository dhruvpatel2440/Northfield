-- Module 12: read-only metadata/integrity check. Run after file 37 succeeds.
select jsonb_build_object(
 'function',(select jsonb_build_object('name',p.proname,'configuration',p.proconfig,'security_definer',p.prosecdef) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='billing_documents'),
 'documents_rls',(select relrowsecurity from pg_class where oid='northfield_private.system_documents'::regclass),
 'stored_documents',(select count(*) from northfield_private.system_documents),
 'legacy_invoices',(select count(*) from northfield_private.billing_invoices i where not exists(select 1 from northfield_private.system_documents d where d.invoice_id=i.id and d.kind='invoice')),
 'anonymous_documents',has_function_privilege('anon','public.billing_documents(uuid,uuid,boolean,timestamptz,uuid)','execute'),
 'authenticated_documents',has_function_privilege('authenticated','public.billing_documents(uuid,uuid,boolean,timestamptz,uuid)','execute'),
 'service_direct_documents',has_function_privilege('service_role','public.billing_documents(uuid,uuid,boolean,timestamptz,uuid)','execute'),
 'direct_private_access',(select count(*) from (values('anon'),('authenticated'),('service_role')) r(role) cross join (values('northfield_private.system_documents'),('northfield_private.system_document_sources')) t(name) where has_table_privilege(r.role,t.name,'select,insert,update,delete')),
 'private_execution',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join (values('anon'),('authenticated'),('service_role')) r(role) where n.nspname='northfield_private' and p.proname in ('document_id','document_immutable','document_paid','document_payload','capture_system_document') and has_function_privilege(r.role,p.oid,'execute')),
 'unsafe_private_configuration',(select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='northfield_private' and p.proname in ('document_id','document_immutable','document_paid','document_payload','capture_system_document') and not coalesce(p.proconfig @> array['search_path=""'],false)),
 'capture_triggers',(select count(*) from pg_trigger where tgname in ('document_invoice_issue','document_payment_final','document_refund_issue') and tgenabled='O' and not tgisinternal),
 'deferred_payment_capture',exists(select 1 from pg_trigger where tgname='document_payment_final' and tgdeferrable and tginitdeferred and tgenabled='O'),
 'immutable_trigger',exists(select 1 from pg_trigger where tgname='system_document_immutable' and tgenabled='O'),
 'document_indexes',(select count(*) from pg_indexes where schemaname='northfield_private' and indexname in ('system_documents_invoice','system_documents_credit','system_documents_cycle','system_documents_refund','document_refund_invoice')),
 'source_foreign_keys',(select count(*) from pg_constraint where conrelid='northfield_private.system_documents'::regclass and contype='f'),
 'duplicate_source_keys',(select count(*) from (select kind,invoice_id,source_id from northfield_private.system_documents group by kind,invoice_id,source_id having count(*)>1) d),
 'invalid_snapshots',(select count(*) from northfield_private.system_documents d where d.snapshot->>'id'<>d.id::text or d.snapshot->>'kind'<>d.kind or d.snapshot->>'number'<>d.number or d.snapshot->'invoice'->>'id'<>d.invoice_id::text or d.snapshot->>'renderer_version'<>'northfield-v1'),
 'cross_invoice_sources',(select count(*) from northfield_private.system_documents d left join northfield_private.billing_credits c on c.id=d.credit_id left join northfield_private.subscription_cycles t on t.id=d.cycle_id left join northfield_private.billing_refunds r on r.id=d.refund_id where (d.credit_id is not null and c.invoice_id is distinct from d.invoice_id) or (d.cycle_id is not null and t.invoice_id is distinct from d.invoice_id) or (d.refund_id is not null and r.invoice_id is distinct from d.invoice_id)),
 'local_adapter',position('billing_documents' in pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure))>0
) northfield_system_documents_check;
