-- OWNER-RUN MIGRATION: add website editing and sharing to Founder Console.
-- Existing project tgwcsdqpfmgvciyophmy. Prerequisite: the subscription/local-founder migrations already verified.
-- Adds revision/updated_at defaults to existing website records; does not delete data or publish existing drafts.
-- Creates founder-only RPCs and extends the existing local-only adapter allowlist.
-- Does not change client membership RLS, MFA requirements, credentials, mail or hosting.
-- Run ONCE. If you already applied it or receive an error, stop and share the exact result.
-- All changes are transactional; an error before COMMIT rolls them back.
-- Canonical migration: frontend/supabase/migrations/20261215045019_website_management.sql.
-- Manual SQL Editor execution does not automatically register that version in the Supabase migration ledger.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- Founder-managed website metadata. Existing published/member RLS stays in force.
alter table public.space_websites add column revision integer not null default 1 check(revision>0),
 add column updated_at timestamptz not null default now();

create function northfield_private.website_safe_url(p_url text) returns boolean language sql immutable set search_path='' as $$
 select p_url is null or p_url='' or (length(p_url)<=2048 and p_url ~ '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:]<>"\\]*)?$' and p_url !~ '[[:cntrl:]]')
$$;
revoke all on function northfield_private.website_safe_url(text) from public,anon,authenticated;

create function public.website_workspace(p_org uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=(select auth.uid()) and u.email_confirmed_at is not null)
  or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok',
  'organizations',coalesce((select jsonb_agg(to_jsonb(o) order by o.name,o.id) from (select id,name from public.organizations where p_org is null or id=p_org) o),'[]'),
  'rows',coalesce((select jsonb_agg(to_jsonb(s) order by s.updated_at desc,s.id) from (select * from public.space_websites where p_org is null or organization_id=p_org order by updated_at desc,id limit 200) s),'[]'));
end $$;
revoke all on function public.website_workspace(uuid) from public,anon;
grant execute on function public.website_workspace(uuid) to authenticated;

create function public.website_action(p_org uuid,p_id uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); site public.space_websites%rowtype; prior northfield_private.founder_operations%rowtype; canonical jsonb; result jsonb; operation text;
begin
 perform 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=actor and u.email_confirmed_at is not null for share of a;
 if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 if p_request_key is null or p_org is null or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
 perform 1 from public.organizations where id=p_org for share;
 if not found then return jsonb_build_object('status','missing'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('website:'||actor||':'||p_request_key,0));
 canonical:=jsonb_build_object('action','save_website','org',p_org,'record',p_id,'revision',p_revision,'body',p_body);
 select * into prior from northfield_private.founder_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; end if; return jsonb_build_object('status','conflict'); end if;
 if coalesce(length(trim(p_body->>'title')),0) not between 2 and 160
  or coalesce(length(trim(p_body->>'domain_status')),0) not between 2 and 160
  or coalesce(length(trim(p_body->>'hosting_status')),0) not between 2 and 160
  or not northfield_private.website_safe_url(p_body->>'live_url') or not northfield_private.website_safe_url(p_body->>'preview_url')
  or jsonb_typeof(p_body->'published') is distinct from 'boolean'
  or (coalesce(p_body->>'renewal_date','')<>'' and p_body->>'renewal_date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
 then return jsonb_build_object('status','invalid'); end if;
 if p_id is null then
  if p_revision is not null then return jsonb_build_object('status','invalid'); end if;
  insert into public.space_websites(organization_id,title,live_url,preview_url,domain_status,hosting_status,renewal_date,published)
   values(p_org,trim(p_body->>'title'),nullif(p_body->>'live_url',''),nullif(p_body->>'preview_url',''),trim(p_body->>'domain_status'),trim(p_body->>'hosting_status'),nullif(p_body->>'renewal_date','')::date,(p_body->>'published')::boolean) returning * into site;
  operation:='create_website';
 else
  select * into site from public.space_websites where id=p_id and organization_id=p_org for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  if p_revision is distinct from site.revision then return jsonb_build_object('status','stale'); end if;
  update public.space_websites set title=trim(p_body->>'title'),live_url=nullif(p_body->>'live_url',''),preview_url=nullif(p_body->>'preview_url',''),domain_status=trim(p_body->>'domain_status'),hosting_status=trim(p_body->>'hosting_status'),renewal_date=nullif(p_body->>'renewal_date','')::date,published=(p_body->>'published')::boolean,revision=revision+1,updated_at=now()
   where id=p_id and organization_id=p_org returning * into site;
  operation:='save_website';
 end if;
 result:=jsonb_build_object('status','saved','id',site.id,'organization',p_org,'revision',site.revision);
 insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key) values(actor,p_org,operation,site.id,p_request_key);
 insert into northfield_private.founder_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
 return result;
exception when invalid_datetime_format or datetime_field_overflow then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.website_action(uuid,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.website_action(uuid,uuid,integer,jsonb,uuid) to authenticated;

do $$ declare source text; begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 if position('''subscription_action'')' in source)=0 then raise exception 'Expected subscription local adapter is missing; stop and inspect prerequisites'; end if;
 source:=replace(source,'''subscription_action'')','''subscription_action'',''website_workspace'',''website_action'')');
 source:=replace(source,'elsif p_operation=''subscription_workspace'' then',
  'elsif p_operation=''website_workspace'' then result:=public.website_workspace((p_args->>''p_org'')::uuid); elsif p_operation=''website_action'' then result:=public.website_action((p_args->>''p_org'')::uuid,(p_args->>''p_id'')::uuid,(p_args->>''p_revision'')::integer,p_args->''p_body'',(p_args->>''p_request_key'')::uuid); elsif p_operation=''subscription_workspace'' then');
 execute source;
end $$;

commit;
select 'Website management migration committed. Run file 06 to validate.' as result;
