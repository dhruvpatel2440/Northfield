-- Owner-run only. Deploy compatible application code before running this file.
-- Permanently removes the two dedicated Websites/Analytics tables and their rows.
-- Shared Projects/Design/Notifications/billing data and storage objects remain.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

do $guard$
begin
 if (select md5(replace(prosrc,E'\r','')) from pg_catalog.pg_proc where oid='public.studio_workspace()'::regprocedure) <> '6cb8676599b1368e2cdd17bea504def6' then raise exception 'studio_workspace differs from the reviewed migration; stop and review';end if;
 if (select md5(replace(prosrc,E'\r','')) from pg_catalog.pg_proc where oid='public.studio_action(text,integer,jsonb,uuid)'::regprocedure) <> 'c2d249369fd3a5134c7ba77c70d3dfb7' then raise exception 'studio_action differs from the reviewed migration; stop and review';end if;
end $guard$;

create or replace function public.studio_workspace() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=(select auth.uid()) and u.email_confirmed_at is not null) or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok',
  'portfolio',coalesce((select jsonb_agg(to_jsonb(p) order by slug) from northfield_private.studio_portfolio p),'[]'),
  'settings',(select jsonb_build_object('accepting_briefs',accepting_briefs,'revision',revision) from northfield_private.studio_settings where singleton=true),
  'organizations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id) from public.organizations),'[]'),
  'reporting',jsonb_build_object('as_of',now(),'active_clients',(select count(distinct organization_id) from public.space_projects where status<>'complete'),
   'open_leads',(select count(*) from northfield_private.leads where stage not in ('converted','closed')),
   'mrr_paise',(select coalesce(sum(amount_paise/interval_months::numeric),0) from northfield_private.subscriptions where status='active' and period_end>now()),
   'verified_cash_30d_paise',(select coalesce(sum(amount_paise),0) from northfield_private.billing_credits where created_at>=now()-interval '30 days'),
   'refunds_30d_paise',(select coalesce(sum(amount_paise),0) from northfield_private.billing_refunds where created_at>=now()-interval '30 days'),
   'pending_invoices',(select count(*) from northfield_private.billing_invoices where status in ('pending','submitted','rejected') and expires_at>now())));
end $$;

create or replace function public.studio_action(p_action text,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); canonical jsonb:=jsonb_build_object('action',p_action,'revision',p_revision,'body',p_body);
 prior northfield_private.studio_operations%rowtype; existing_revision integer; target text; org uuid; content jsonb; result jsonb; before_value jsonb; after_value jsonb;
begin
 perform 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=actor and u.email_confirmed_at is not null for share of a;
 if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 if p_request_key is null or p_revision is null or p_revision<0 or jsonb_typeof(p_body) is distinct from 'object' or p_action is null or p_action not in ('portfolio','settings') then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio:'||actor||':'||p_request_key,0));
 select * into prior from northfield_private.studio_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; end if; return jsonb_build_object('status','conflict'); end if;
 target:=case when p_action='portfolio' then p_body->'content'->>'slug' else 'singleton' end;
 if target is null then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-record:'||p_action||':'||target,0));
 if p_action='portfolio' then
  select revision,to_jsonb(p) into existing_revision,before_value from northfield_private.studio_portfolio p where slug=target for update;
 elsif p_action='settings' then
  select revision,to_jsonb(s) into existing_revision,before_value from northfield_private.studio_settings s where singleton=true for update;

 end if;
 if coalesce(existing_revision,0)<>p_revision then return jsonb_build_object('status','stale'); end if;
 if p_action='portfolio' then
  content:=p_body->'content';
  if not northfield_private.valid_portfolio(content) or jsonb_typeof(p_body->'published') is distinct from 'boolean' or jsonb_typeof(p_body->'rights_note') is distinct from 'string'
   or length(p_body->>'rights_note')>4000 or ((p_body->>'published')::boolean and length(trim(p_body->>'rights_note'))<20) then return jsonb_build_object('status','invalid'); end if;
  insert into northfield_private.studio_portfolio(slug,content,published,rights_note) values(target,content,(p_body->>'published')::boolean,p_body->>'rights_note')
   on conflict(slug) do update set content=excluded.content,published=excluded.published,rights_note=excluded.rights_note,revision=studio_portfolio.revision+1,updated_at=now();
  select to_jsonb(p) into after_value from northfield_private.studio_portfolio p where slug=target;
 elsif p_action='settings' then
  if jsonb_typeof(p_body->'accepting_briefs') is distinct from 'boolean' or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 then return jsonb_build_object('status','invalid'); end if;
  update northfield_private.studio_settings set accepting_briefs=(p_body->>'accepting_briefs')::boolean,revision=revision+1 where singleton=true;
  select to_jsonb(s)||jsonb_build_object('reason',p_body->>'reason') into after_value from northfield_private.studio_settings s where singleton=true;

 end if;
 insert into northfield_private.studio_history(actor_id,action,target,before_value,after_value) values(actor,p_action,target,before_value,after_value);
 insert into northfield_private.founder_audit(actor_id,organization_id,action,request_key) values(actor,org,'studio_'||p_action,p_request_key);
 result:=jsonb_build_object('status','saved','revision',coalesce(existing_revision,0)+1);
 insert into northfield_private.studio_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
 return result;
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('status','invalid');
end $$;

-- Preserve the adapter and its security checks; remove retired operations only.
do $cleanup$
declare source text; original text; fragment text;
begin
 source := pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 foreach fragment in array array[
  $fragment$elsif p_operation='website_workspace' then result:=public.website_workspace((p_args->>'p_org')::uuid); $fragment$,
  $fragment$elsif p_operation='website_action' then result:=public.website_action((p_args->>'p_org')::uuid,(p_args->>'p_id')::uuid,(p_args->>'p_revision')::integer,p_args->'p_body',(p_args->>'p_request_key')::uuid); $fragment$,
  $fragment$elsif p_operation='notification_console' then result:=public.notification_console(coalesce(p_args->>'p_action','list'),(p_args->>'p_id')::uuid); $fragment$
 ] loop
  if position(fragment in source)=0 then raise exception 'Retired adapter branch differs from expected schema; stop and review';end if;
  source:=replace(source,fragment,'');
 end loop;
 foreach fragment in array array[',''website_workspace''',',''website_action''',',''notification_console'''] loop
  if position(fragment in source)=0 then raise exception 'Retired adapter whitelist differs from expected schema';end if;
  source:=replace(source,fragment,'');
 end loop;
 if source ~ 'website_workspace|website_action|notification_console' then raise exception 'Unexpected retired adapter reference';end if;
 execute source;
 original:=pg_get_functiondef('public.founder_activity(text,jsonb)'::regprocedure);
 fragment:=$fragment$elsif r.target_kind='website' then select title into target_title from public.space_websites where id=r.target_id::uuid;$fragment$;
 if position(fragment in original)=0 then raise exception 'Activity resolver differs from expected schema; stop and review';end if;
 source:=replace(original,fragment,$fragment$elsif r.target_kind='website' then target_title:=null;$fragment$);
 execute source;
end $cleanup$;

-- No CASCADE: unexpected dependencies abort the transaction.
drop function public.website_action(uuid,uuid,integer,jsonb,uuid);
drop function public.website_workspace(uuid);
drop function public.site_metrics(uuid);
drop function northfield_private.module02_site_metrics(uuid);
drop function northfield_private.website_safe_url(text);
drop function public.notification_console(text,uuid);
drop table northfield_private.site_measurements;
drop table public.space_websites;

revoke all on function public.studio_workspace(),public.studio_action(text,integer,jsonb,uuid) from public,anon;
grant execute on function public.studio_workspace(),public.studio_action(text,integer,jsonb,uuid) to authenticated;
commit;
