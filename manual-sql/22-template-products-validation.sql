-- Read only. Run after file 21 commits.
select jsonb_build_object(
 'product_columns',(select count(*) from information_schema.columns where table_schema='northfield_private' and table_name='billing_products' and column_name in ('description','category','collection_slug','thumbnail','previews','motif','count','dimensions','canva','palette','rights_confirmed','media_public_confirmed','archived_at','revision','created_at','sort_order','added_order')),
 'product_operations_rls',(select relrowsecurity from pg_class where oid='northfield_private.product_operations'::regclass),
 'direct_product_write',has_table_privilege('authenticated','northfield_private.billing_products','UPDATE'),
 'direct_asset_read',has_table_privilege('authenticated','northfield_private.billing_assets','SELECT'),
 'direct_operation_write',has_table_privilege('authenticated','northfield_private.product_operations','INSERT'),
 'anonymous_product_mutation',has_function_privilege('anon','public.billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'authenticated_product_mutation',has_function_privilege('authenticated','public.billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'anonymous_catalog',has_function_privilege('anon','public.billing_catalog()','execute'),
 'preserved_mutation_execution',has_function_privilege('authenticated','northfield_private.module04_billing_action(text,uuid,uuid,jsonb,uuid)','execute'),
 'public_projection_private_fields',(select count(*) from jsonb_array_elements(public.billing_catalog()) p where p ?| array['delivery_url','rights_note','rights_confirmed','revision','archived_at']),
 'public_projection_hidden_products',(select count(*) from jsonb_array_elements(public.billing_catalog()) p join northfield_private.billing_products b on b.slug=p->>'slug' where not b.published or b.archived_at is not null),
 'incomplete_published_products',(select count(*) from northfield_private.billing_products where published and archived_at is null and (length(description)<10 or count<1)),
 'invalid_sale_gate_products',(select count(*) from northfield_private.billing_products p where sale_enabled and (not published or archived_at is not null or not rights_confirmed or length(license_version)<3 or length(terms)<10 or length(rights_note)<10 or not exists(select 1 from northfield_private.billing_assets a where a.slug=p.slug))),
 'public_preview_bucket',(select public from storage.buckets where id='northfield-template-previews'),
 'preview_file_limit',(select file_size_limit from storage.buckets where id='northfield-template-previews'),
 'restrictive_preview_policy',(select count(*) from pg_policies where schemaname='storage' and tablename='objects' and policyname='northfield_template_preview_server_only' and permissive='RESTRICTIVE'),
 'existing_products',(select jsonb_agg(jsonb_build_object('slug',slug,'price_paise',price_paise,'published',published,'sale_enabled',sale_enabled) order by slug) from northfield_private.billing_products where slug in ('cafe-collection','festival-edition','wedding-edit','campus-collection','bakery-specials','night-market')),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'security_definer',p.prosecdef,'configuration',p.proconfig)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('billing_catalog','billing_action'))
) as northfield_template_products_check;
