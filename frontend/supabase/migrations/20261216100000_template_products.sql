begin;
alter table northfield_private.billing_products
 add column sort_order integer not null default 0,
 add column added_order bigint not null default extract(epoch from now())::bigint,
 add column description text not null default '',
 add column category text not null default 'Other',
 add column collection_slug text not null default 'other',
 add column thumbnail text not null default '',
 add column previews jsonb not null default '[]',
 add column motif text not null default 'type',
 add column count integer not null default 0 check(count between 0 and 10000),
 add column dimensions text not null default '',
 add column canva text not null default 'Free' check(canva in ('Free','Pro elements')),
 add column palette jsonb not null default '{"bg":"#292839","ink":"#f4eee7","accent":"#daad94","soft":"#4b485b"}',
 add column rights_confirmed boolean not null default false,
 add column media_public_confirmed boolean not null default false,
 add column archived_at timestamptz,
 add column revision integer not null default 1 check(revision>0),
 add column created_at timestamptz not null default now();
alter table northfield_private.billing_products alter column published set default false;
-- Preserve existing prices, names, publication, sale state and accepted terms.
update northfield_private.billing_products set rights_confirmed=sale_enabled where sale_enabled;
update northfield_private.billing_products set sort_order=1,added_order=3,description='Menu highlights, daily specials, opening hours and offer posts for cafés and bakeries.',category='Café',dimensions='1080×1350 px, 1080×1920 px, A4',canva='Free',motif='cafe',collection_slug='cafe',count=30,palette='{"bg": "#3a3027", "ink": "#f4e9d6", "accent": "#dab17d", "soft": "#795b43"}'::jsonb where slug='cafe-collection';
update northfield_private.billing_products set sort_order=2,added_order=4,description='Posters, line-ups, countdowns and story frames for Diwali, Holi and campus fests.',category='Festival',dimensions='1080×1350 px, 1080×1920 px, A3 poster',canva='Pro elements',motif='festival',collection_slug='festival',count=50,palette='{"bg": "#d59c62", "ink": "#34251e", "accent": "#873c32", "soft": "#ebbf82"}'::jsonb where slug='festival-edition';
update northfield_private.billing_products set sort_order=3,added_order=2,description='Invitations, save-the-dates, schedules and welcome signs in a quiet editorial style.',category='Wedding',dimensions='5×7 in, 1080×1920 px',canva='Free',motif='wedding',collection_slug='wedding',count=20,palette='{"bg": "#e9d3cf", "ink": "#2b1a1a", "accent": "#8a2f3b", "soft": "#c79d97"}'::jsonb where slug='wedding-edit';
update northfield_private.billing_products set sort_order=4,added_order=1,description='Recruitment drives, event posters, results and story templates for student organisations.',category='Campus',dimensions='1080×1350 px, 1080×1920 px, A4',canva='Free',motif='campus',collection_slug='campus',count=40,palette='{"bg": "#304c43", "ink": "#f8f4e7", "accent": "#d6ba82", "soft": "#5e7664"}'::jsonb where slug='campus-collection';
update northfield_private.billing_products set sort_order=5,added_order=5,description='Fresh-out-of-the-oven posts, price cards and pre-order notices.',category='Café',dimensions='1080×1350 px, A5 card',canva='Free',motif='menu',collection_slug='cafe',count=24,palette='{"bg": "#ece6dc", "ink": "#1b1b1b", "accent": "#c2492b", "soft": "#b9ad9b"}'::jsonb where slug='bakery-specials';
update northfield_private.billing_products set sort_order=6,added_order=6,description='Stall maps, vendor spotlights and night-market posters with high-contrast type.',category='Festival',dimensions='1080×1350 px, A3 poster',canva='Pro elements',motif='type',collection_slug='festival',count=36,palette='{"bg": "#292839", "ink": "#f4eee7", "accent": "#daad94", "soft": "#4b485b"}'::jsonb where slug='night-market';

create function northfield_private.public_template_image(value text) returns boolean
language sql immutable set search_path='' as $$
 select length(value)<=2000 and (value='' or value ~* '^/media/[A-Za-z0-9_/-]+\.(png|jpe?g|webp)$'
 or value ~* '^https://[A-Za-z0-9.-]+(:[0-9]+)?/storage/v1/object/public/northfield-template-previews/[A-Za-z0-9_/-]+\.(png|jpe?g|webp)$')
$$;
revoke all on function northfield_private.public_template_image(text) from public,anon,authenticated,service_role;
create table northfield_private.product_operations (
 actor_id uuid not null references auth.users(id),request_key uuid not null,input jsonb not null,result jsonb not null,
 created_at timestamptz not null default now(),primary key(actor_id,request_key)
);
alter table northfield_private.product_operations enable row level security;
revoke all on northfield_private.product_operations from public,anon,authenticated,service_role;
create or replace function public.billing_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('slug',slug,'title',title,'price_paise',price_paise,'sale_enabled',sale_enabled,
 'license_version',license_version,'terms',terms,'description',description,'category',category,'collection_slug',collection_slug,
 'thumbnail',thumbnail,'previews',previews,'motif',motif,'count',count,'dimensions',dimensions,'canva',canva,'palette',palette,'created_at',created_at,'added_order',added_order)
 order by sort_order,created_at desc,slug),'[]'::jsonb) from northfield_private.billing_products where published and archived_at is null
$$;
revoke all on function public.billing_catalog() from public;
grant execute on function public.billing_catalog() to anon,authenticated;

alter function public.billing_action(text,uuid,uuid,jsonb,uuid) rename to module04_billing_action;
alter function public.module04_billing_action(text,uuid,uuid,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module04_billing_action(text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.billing_action(p_action text,p_invoice uuid,p_org uuid,p_body jsonb,p_request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); product northfield_private.billing_products%rowtype; content jsonb:=p_body->'content';
 prior northfield_private.product_operations%rowtype; result jsonb; target text:=p_body->>'slug';
 link text; limit_count integer; skip_count integer; total bigint; rows jsonb; canonical jsonb:=jsonb_build_object('action',p_action,'body',p_body);
begin
 if p_action not in ('list_products','create_product','save_product','publish_product','unpublish_product','enable_product_sale','disable_product_sale','archive_product','delete_product','configure_product','record_preview') then
  return northfield_private.module04_billing_action(p_action,p_invoice,p_org,p_body,p_request_key);
 end if;
 if not exists(select 1 from public.founder_admins f join auth.users u on u.id=f.user_id where f.user_id=actor and u.email_confirmed_at is not null) or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 if p_action='configure_product' then return jsonb_build_object('status','unsupported'); end if;
 if p_action='list_products' then
  limit_count:=least(40,greatest(1,coalesce((p_body->>'limit')::integer,12))); skip_count:=greatest(0,coalesce((p_body->>'offset')::integer,0));
  select count(*) into total from northfield_private.billing_products p where
   (coalesce(p_body->>'q','')='' or position(lower(p_body->>'q') in lower(p.title||' '||p.description||' '||p.slug))>0)
   and (coalesce(p_body->>'category','')='' or p.category=p_body->>'category')
   and (coalesce(p_body->>'status','')='' or case p_body->>'status' when 'archived' then p.archived_at is not null when 'published' then p.published and p.archived_at is null when 'draft' then not p.published and p.archived_at is null when 'sale' then p.sale_enabled and p.archived_at is null else false end);
  select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.slug),'[]') into rows from (
   select p.*,coalesce(a.delivery_url,'') delivery_url from northfield_private.billing_products p left join northfield_private.billing_assets a using(slug) where
    (coalesce(p_body->>'q','')='' or position(lower(p_body->>'q') in lower(p.title||' '||p.description||' '||p.slug))>0)
    and (coalesce(p_body->>'category','')='' or p.category=p_body->>'category')
    and (coalesce(p_body->>'status','')='' or case p_body->>'status' when 'archived' then p.archived_at is not null when 'published' then p.published and p.archived_at is null when 'draft' then not p.published and p.archived_at is null when 'sale' then p.sale_enabled and p.archived_at is null else false end)
    order by p.created_at desc,p.slug offset skip_count limit limit_count
  ) r;
  return jsonb_build_object('status','ok','rows',rows,'total',total,'categories',(select coalesce(jsonb_agg(category order by category),'[]') from (select distinct category from northfield_private.billing_products) categories));
 end if;
 if p_request_key is null or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('product:'||actor::text||p_request_key::text,0));
 select * into prior from northfield_private.product_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; else return jsonb_build_object('status','conflict'); end if; end if;
 if p_action='record_preview' then
  if not coalesce(northfield_private.public_template_image(p_body->>'path'),false) or p_body->>'path'='' then return jsonb_build_object('status','invalid'); end if;
  result:=jsonb_build_object('status','saved','id',p_body->>'path');
 else
  if target is null or target !~ '^[a-z0-9-]{2,80}$' then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('product-slug:'||target,0));
  select * into product from northfield_private.billing_products where slug=target for update;
  if p_action='create_product' then
   if found then return jsonb_build_object('status','duplicate'); end if;
  else
   if not found then return jsonb_build_object('status','missing'); end if;
   if product.revision is distinct from (p_body->>'revision')::integer then return jsonb_build_object('status','stale'); end if;
  end if;
  if p_action in ('create_product','save_product') then
   if jsonb_typeof(content) is distinct from 'object' or length(trim(content->>'title')) not between 2 and 160
    or length(trim(content->>'description')) not between 10 and 2000 or length(trim(content->>'category')) not between 2 and 80
    or coalesce(content->>'collection_slug','') !~ '^[a-z0-9-]{2,80}$'
    or coalesce(content->>'price_paise','') !~ '^[0-9]+$' or (content->>'price_paise')::bigint not between 100 and 100000000
    or coalesce(content->>'count','') !~ '^[0-9]+$' or (content->>'count')::integer not between 1 and 10000
    or length(trim(coalesce(content->>'dimensions',''))) not between 1 and 300
    or content->>'canva' not in ('Free','Pro elements') or content->>'motif' not in ('menu','catalogue','inquiry','festival','cafe','wedding','campus','type')
    or not coalesce(northfield_private.public_template_image(content->>'thumbnail'),false)
    or jsonb_typeof(content->'previews') is distinct from 'array' or jsonb_array_length(content->'previews')>6
    or exists(select 1 from jsonb_array_elements_text(content->'previews') v where v='' or not northfield_private.public_template_image(v))
    or jsonb_typeof(content->'rights_confirmed') is distinct from 'boolean' or jsonb_typeof(content->'media_public_confirmed') is distinct from 'boolean'
    or length(coalesce(content->>'license_version',''))>100 or length(coalesce(content->>'terms',''))>4000 or length(coalesce(content->>'rights_note',''))>1000 then return jsonb_build_object('status','invalid'); end if;
   if (content->>'thumbnail'<>'' or jsonb_array_length(content->'previews')>0) and content->>'media_public_confirmed'<>'true' then return jsonb_build_object('status','media'); end if;
   link:=nullif(content->>'delivery_url','');
   if link is not null and (length(link)>2000 or link !~* '^https://(www\.)?canva\.com/design/[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*/?([?][^[:space:]#]*)?$') then return jsonb_build_object('status','invalid'); end if;
   if link is null then select delivery_url into link from northfield_private.billing_assets where slug=target; end if;
   if product.sale_enabled and (content->>'rights_confirmed'<>'true' or length(trim(content->>'rights_note'))<10 or length(trim(content->>'terms'))<10 or length(trim(content->>'license_version'))<3 or link is null) then return jsonb_build_object('status','rights'); end if;
   if p_action='create_product' then
    insert into northfield_private.billing_products(slug,title,price_paise,published,sale_enabled) values(target,trim(content->>'title'),(content->>'price_paise')::integer,false,false);
   end if;
   update northfield_private.billing_products set title=trim(content->>'title'),description=trim(content->>'description'),category=trim(content->>'category'),collection_slug=content->>'collection_slug',price_paise=(content->>'price_paise')::integer,thumbnail=content->>'thumbnail',previews=content->'previews',motif=content->>'motif',count=(content->>'count')::integer,dimensions=trim(content->>'dimensions'),canva=content->>'canva',license_version=trim(content->>'license_version'),terms=trim(content->>'terms'),rights_note=trim(content->>'rights_note'),rights_confirmed=(content->>'rights_confirmed')::boolean,media_public_confirmed=(content->>'media_public_confirmed')::boolean,revision=case when p_action='create_product' then 1 else revision+1 end where slug=target;
   if link is not null then insert into northfield_private.billing_assets(slug,delivery_url) values(target,link) on conflict(slug) do update set delivery_url=excluded.delivery_url; end if;
  else
   if p_body->>'confirmed' is distinct from 'true' then return jsonb_build_object('status','invalid'); end if;
   if p_action='delete_product' then
    if product.published or product.sale_enabled or product.archived_at is not null or exists(select 1 from northfield_private.billing_invoices i cross join lateral jsonb_array_elements(i.lines) l where l->>'slug'=target) or exists(select 1 from northfield_private.billing_entitlement_sources where slug=target) then return jsonb_build_object('status','referenced'); end if;
    delete from northfield_private.billing_assets where slug=target;
    delete from northfield_private.billing_products where slug=target;
   else
    if product.archived_at is not null then return jsonb_build_object('status','archived'); end if;
    if p_action='publish_product' and (length(product.description)<10 or product.count<1) then return jsonb_build_object('status','invalid'); end if;
    if p_action='enable_product_sale' and (not product.published or not product.rights_confirmed or length(trim(product.rights_note))<10 or length(trim(product.terms))<10 or length(trim(product.license_version))<3 or not exists(select 1 from northfield_private.billing_assets where slug=target and delivery_url ~* '^https://(www\.)?canva\.com/design/[A-Za-z0-9_-]+(/[A-Za-z0-9_-]+)*/?([?][^[:space:]#]*)?$')) then return jsonb_build_object('status','rights'); end if;
    update northfield_private.billing_products set published=case when p_action='publish_product' then true when p_action in ('unpublish_product','archive_product') then false else published end,sale_enabled=case when p_action='enable_product_sale' then true when p_action in ('disable_product_sale','unpublish_product','archive_product') then false else sale_enabled end,archived_at=case when p_action='archive_product' then now() else archived_at end,revision=revision+1 where slug=target;
   end if;
  end if;
  result:=jsonb_build_object('status','saved','id',target,'revision',(select revision from northfield_private.billing_products where slug=target));
 end if;
 insert into northfield_private.billing_events(actor_id,event,details) values(actor,p_action,jsonb_build_object('slug',target,'revision',result->'revision'));
 insert into northfield_private.product_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
 return result;
exception when invalid_text_representation or numeric_value_out_of_range or not_null_violation or check_violation then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.billing_action(text,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.billing_action(text,uuid,uuid,jsonb,uuid) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('northfield-template-previews','northfield-template-previews',true,5242880,array['image/png','image/jpeg','image/webp']);
create policy northfield_template_preview_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'northfield-template-previews') with check(bucket_id<>'northfield-template-previews');
commit;
