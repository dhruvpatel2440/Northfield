-- Module 07: bounded buyer reads and reviewed license snapshots. No seeds/jobs.
begin;
alter table northfield_private.billing_operations add column checkout_review jsonb;

alter function public.billing_action(text,uuid,uuid,jsonb,uuid) rename to module07_billing_action;
alter function public.module07_billing_action(text,uuid,uuid,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module07_billing_action(text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.billing_action(p_action text,p_invoice uuid,p_org uuid,p_body jsonb,p_request_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); prior northfield_private.billing_operations%rowtype; result jsonb; ids uuid[]; page_size integer; skip_count integer; review jsonb:=p_body->'expected_licenses';
begin
 if p_action not in ('list_orders','list_library','checkout') then return northfield_private.module07_billing_action(p_action,p_invoice,p_org,p_body,p_request_key); end if;
 if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
 -- Personal purchases never acquire organisation scope, including founders buying packs.
 if p_org is not null or p_invoice is not null then return jsonb_build_object('status','denied'); end if;
 if jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
 if p_action in ('list_orders','list_library') then
  page_size:=least(40,greatest(1,coalesce((p_body->>'limit')::integer,12)));skip_count:=greatest(0,least(1000000,coalesce((p_body->>'offset')::integer,0)));
  if length(coalesce(p_body->>'q',''))>100 then return jsonb_build_object('status','invalid'); end if;
  if p_action='list_orders' then
   with matching as (select i.id,i.created_at from northfield_private.billing_invoices i where i.kind='market' and i.buyer_id=actor and
    (coalesce(p_body->>'q','')='' or position(lower(p_body->>'q') in lower(i.number||' '||i.lines::text))>0))
   select jsonb_build_object('total',count(*),'ids',(select coalesce(jsonb_agg(id order by created_at desc,id),'[]') from (select * from matching order by created_at desc,id offset skip_count limit page_size) paged)) into result from matching;
   select array_agg(value::uuid) into ids from jsonb_array_elements_text(result->'ids');
   return (result-'ids')||jsonb_build_object('status','ok','server_now',now(),
    'invoices',(select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id),'[]') from (select i.*,
     (select enabled and version::text=i.merchant->>'version' from northfield_private.billing_merchant) payment_enabled,
     i.expires_at<=now() and i.status in ('pending','rejected','submitted') overdue from northfield_private.billing_invoices i where i.buyer_id=actor and i.kind='market' and i.id=any(ids)) r),
    'attempts',(select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id),'[]') from northfield_private.billing_attempts a where a.invoice_id=any(ids)),
    'proofs',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'invoice_id',p.invoice_id,'name',p.name,'mime',p.mime,'size',p.size)),'[]') from northfield_private.billing_proofs p where p.invoice_id=any(ids) and p.ready and p.deleted_at is null and exists(select 1 from northfield_private.billing_attempts a where a.proof_id=p.id)),
    'refunds',(select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'invoice_id',f.invoice_id,'amount_paise',f.amount_paise,'slugs',f.slugs,'reason',f.reason,'refunded_at',f.refunded_at)),'[]') from northfield_private.billing_refunds f where f.invoice_id=any(ids)));
  end if;
  -- An active source survives unpublication/archive; no delivery URL in this projection.
  with owned as (select distinct on(s.slug) s.slug,l.value->>'title' title,l.value->>'license_version' license_version,l.value->>'terms' terms,
   f.created_at purchased_at,i.id invoice_id,i.number invoice_number,p.thumbnail,p.motif,p.palette,
   exists(select 1 from northfield_private.billing_assets a where a.slug=s.slug) asset_available
   from northfield_private.billing_entitlement_sources s join northfield_private.billing_invoices i on i.id=s.invoice_id
   join northfield_private.billing_fulfillments f on f.invoice_id=i.id join northfield_private.billing_products p on p.slug=s.slug
   cross join lateral jsonb_array_elements(i.lines) l(value)
   where s.buyer_id=actor and i.buyer_id=actor and s.revoked_at is null and l.value->>'slug'=s.slug
    and (coalesce(p_body->>'q','')='' or position(lower(p_body->>'q') in lower((l.value->>'title')||' '||s.slug))>0)
   order by s.slug,f.created_at desc,i.id)
  select jsonb_build_object('status','ok','total',count(*),'library',(select coalesce(jsonb_agg(to_jsonb(r) order by r.purchased_at desc,r.slug),'[]') from (select * from owned order by purchased_at desc,slug offset skip_count limit page_size) r)) into result from owned;
  return result;
 end if;
 if p_request_key is null then return jsonb_build_object('status','invalid'); end if;
 -- Keep the established global -> actor request -> cart -> invoice lock order.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-subscription-billing',0));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
 select * into prior from northfield_private.billing_operations where actor_id=actor and request_key=p_request_key;
 if found then
  if prior.checkout_review is not null and prior.checkout_review is distinct from review then return jsonb_build_object('status','conflict'); end if;
  return northfield_private.module07_billing_action(p_action,p_invoice,p_org,p_body-'expected_licenses',p_request_key);
 end if;
 if jsonb_typeof(p_body->'slugs') is distinct from 'array' or jsonb_typeof(review) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
 if jsonb_array_length(p_body->'slugs') not between 1 and 12 or
  (select count(distinct value) from jsonb_array_elements_text(p_body->'slugs'))<>jsonb_array_length(p_body->'slugs') then return jsonb_build_object('status','invalid'); end if;
 perform 1 from northfield_private.billing_products where slug in (select jsonb_array_elements_text(p_body->'slugs')) order by slug for share;
 if exists(select 1 from jsonb_array_elements_text(p_body->'slugs') s(slug) left join northfield_private.billing_products p on p.slug=s.slug where
  p.slug is null or p.archived_at is not null or not p.published or not p.sale_enabled) then return jsonb_build_object('status','unavailable'); end if;
 if exists(select 1 from jsonb_array_elements_text(p_body->'slugs') s(slug) join northfield_private.billing_products p on p.slug=s.slug where
  review->s.slug is distinct from jsonb_build_object('license_version',p.license_version,'terms',p.terms)) then return jsonb_build_object('status','license_changed'); end if;
 result:=northfield_private.module07_billing_action(p_action,p_invoice,p_org,p_body-'expected_licenses',p_request_key);
 if result->>'status'='saved' then update northfield_private.billing_operations set checkout_review=review where actor_id=actor and request_key=p_request_key; end if;
 return result;
end $$;
revoke all on function public.billing_action(text,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.billing_action(text,uuid,uuid,jsonb,uuid) to authenticated;
commit;
