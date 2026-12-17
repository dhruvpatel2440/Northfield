begin;
create table northfield_private.intake_actors (
 request_key uuid primary key references northfield_private.intake_requests(request_key),
 actor_id uuid not null references auth.users(id),
 created_at timestamptz not null default now()
);
alter table northfield_private.intake_actors enable row level security;
revoke all on northfield_private.intake_actors from public,anon,authenticated,service_role;
create function public.northfield_submit_verified_intake(
 p_actor uuid,p_request_key uuid,p_kind text,p_payload jsonb,p_contact text,p_network text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare verified_email text; result jsonb; previous_actor uuid;
begin
 select lower(email) into verified_email from auth.users where id=p_actor and email_confirmed_at is not null for share;
 if verified_email is null or p_request_key is null or p_kind not in ('brief','booking') or
   jsonb_typeof(p_payload) is distinct from 'object' or p_payload->>'email' is distinct from verified_email then
  return jsonb_build_object('status','denied');
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_key::text,0));
 select actor_id into previous_actor from northfield_private.intake_actors where request_key=p_request_key;
 if (previous_actor is not null and previous_actor<>p_actor) or
   (previous_actor is null and exists(select 1 from northfield_private.intake_requests where request_key=p_request_key)) then
  return jsonb_build_object('status','denied');
 end if;
 result:=public.northfield_submit_intake(p_request_key,p_kind,p_payload,p_contact,p_network);
 if result->>'status'='accepted' then
  insert into northfield_private.intake_actors(request_key,actor_id) values(p_request_key,p_actor) on conflict do nothing;
 end if;
 return result;
end $$;
revoke all on function public.northfield_submit_verified_intake(uuid,uuid,text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.northfield_submit_verified_intake(uuid,uuid,text,jsonb,text,text) to service_role;
revoke all on function public.northfield_submit_intake(uuid,text,jsonb,text,text) from public,anon,authenticated,service_role;

-- Preserve the installed scope and financial implementation.
alter function public.billing_action(text,uuid,uuid,jsonb,uuid) rename to module03_billing_action;
alter function public.module03_billing_action(text,uuid,uuid,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module03_billing_action(text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.billing_action(p_action text,p_invoice uuid,p_org uuid,p_body jsonb,p_request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); prior northfield_private.billing_operations%rowtype; clean jsonb:=p_body-'expected_prices';
begin
 if p_action<>'checkout' then return northfield_private.module03_billing_action(p_action,p_invoice,p_org,p_body,p_request_key); end if;
 if actor is null or p_request_key is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then
  return jsonb_build_object('status','denied');
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
 select * into prior from northfield_private.billing_operations where actor_id=actor and request_key=p_request_key;
 -- Preserve confirmed retries even when catalogue prices have changed since creation.
 if found then return northfield_private.module03_billing_action(p_action,p_invoice,p_org,clean,p_request_key); end if;
 if jsonb_typeof(p_body->'slugs') is distinct from 'array' or jsonb_typeof(p_body->'expected_prices') is distinct from 'object' then
  return jsonb_build_object('status','invalid');
 end if;
 perform 1 from northfield_private.billing_products where slug in (select jsonb_array_elements_text(p_body->'slugs')) order by slug for share;
 if exists(select 1 from jsonb_array_elements_text(p_body->'slugs') s(slug)
   left join northfield_private.billing_products p on p.slug=s.slug
   where p.slug is null or p.price_paise::text is distinct from p_body->'expected_prices'->>s.slug) then
  return jsonb_build_object('status','price_changed');
 end if;
 return northfield_private.module03_billing_action(p_action,p_invoice,p_org,clean,p_request_key);
end $$;
revoke all on function public.billing_action(text,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.billing_action(text,uuid,uuid,jsonb,uuid) to authenticated;
commit;
