-- Module 08: standalone design containers and generous, lossless briefs.
begin;
alter table public.space_projects add column project_kind text not null default 'client' check(project_kind in ('client','design'));
alter table northfield_private.design_requests add column request_mode text not null default 'existing' check(request_mode in ('existing','standalone'));
alter table northfield_private.design_requests drop constraint design_requests_brief_check;
alter table northfield_private.design_requests add constraint design_requests_brief_check check(length(brief) between 20 and 100000 and length(btrim(brief))>=20);
create unique index design_standalone_project_unique on northfield_private.design_requests(project_id) where request_mode='standalone';

alter function public.design_workspace(uuid,boolean) rename to module08_design_workspace;
alter function public.module08_design_workspace(uuid,boolean) set schema northfield_private;
revoke all on function northfield_private.module08_design_workspace(uuid,boolean) from public,anon,authenticated,service_role;
create function public.design_workspace(p_org uuid default null,p_founder boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare target uuid:=p_org; resolved uuid; result jsonb;
begin
 if p_founder is null then return jsonb_build_object('status','denied'); end if;
 if not p_founder then
  resolved:=public.client_workspace_id();
  if resolved is null or (p_org is not null and p_org is distinct from resolved) then return jsonb_build_object('status','denied'); end if;
  target:=resolved;
 end if;
 result:=northfield_private.module08_design_workspace(target,p_founder);
 if result->>'status'<>'ok' then return result; end if;
 -- Dedicated containers belong to their original request, not the reusable shared-project picker.
 result:=jsonb_set(result,'{projects}',coalesce((select jsonb_agg(item order by ordinal) from jsonb_array_elements(result->'projects') with ordinality e(item,ordinal) where exists(select 1 from public.space_projects p where p.id=(item->>'id')::uuid and p.project_kind='client')),'[]'));
 return result||jsonb_build_object('organization',target,'brief_character_limit',100000,'request_byte_limit',1250000);
end $$;
revoke all on function public.design_workspace(uuid,boolean) from public,anon;
grant execute on function public.design_workspace(uuid,boolean) to authenticated;

alter function public.design_action(text,uuid,jsonb,uuid,boolean) rename to module08_design_action;
alter function public.module08_design_action(text,uuid,jsonb,uuid,boolean) set schema northfield_private;
revoke all on function northfield_private.module08_design_action(text,uuid,jsonb,uuid,boolean) from public,anon,authenticated,service_role;
create function public.design_action(p_action text,p_org uuid,p_body jsonb,p_request_key uuid,p_founder boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); target uuid:=p_org; resolved uuid; mode text:=coalesce(p_body->>'mode','existing');
 prior northfield_private.design_operations%rowtype; project public.space_projects%rowtype; d northfield_private.design_requests%rowtype;
 canonical jsonb; result jsonb; history_id uuid; deadline date; snapshot jsonb;
begin
 if p_founder is null or actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
 perform 1 from auth.users where id=actor and email_confirmed_at is not null for share;
 if p_founder then
  perform 1 from public.founder_admins where user_id=actor for share;
  if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 else
  resolved:=public.client_workspace_id();
  if resolved is null or (p_org is not null and p_org is distinct from resolved) then return jsonb_build_object('status','denied'); end if;
  target:=resolved;
  perform 1 from public.memberships where organization_id=target and user_id=actor for share;
  if not found then return jsonb_build_object('status','denied'); end if;
 end if;
 if p_action is distinct from 'request' then return northfield_private.module08_design_action(p_action,target,p_body,p_request_key,p_founder); end if;
 if target is null or p_request_key is null or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
 canonical:=jsonb_build_object('action',p_action,'org',target,'body',p_body,'founder',p_founder);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('design:'||actor||':'||p_request_key,0));
 select * into prior from northfield_private.design_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; end if; return jsonb_build_object('status','conflict'); end if;
 if octet_length(p_body::text)>1250000 or mode not in ('existing','standalone') or
  exists(select 1 from jsonb_object_keys(p_body) k where k not in ('mode','project','title','brief','deadline')) or
  jsonb_typeof(p_body->'title') is distinct from 'string' or jsonb_typeof(p_body->'deadline') is distinct from 'string' or
  coalesce(length(btrim(p_body->>'title')),0) not between 3 and 160 or jsonb_typeof(p_body->'brief') is distinct from 'string' or
  coalesce(length(p_body->>'brief'),0) not between 20 and 100000 or length(btrim(p_body->>'brief'))<20 or
  coalesce(p_body->>'deadline','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return jsonb_build_object('status','invalid'); end if;
 deadline:=(p_body->>'deadline')::date;
 perform 1 from public.organizations where id=target for share;
 if not found then return jsonb_build_object('status','missing'); end if;
 if mode='existing' then
  select * into project from public.space_projects where id=(p_body->>'project')::uuid and organization_id=target and published and project_kind='client' for share;
  if not found then return jsonb_build_object('status','missing'); end if;
 elsif p_body ? 'project' then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('design-rate:'||actor,0));
 if (select count(*) from northfield_private.design_requests where actor_id=actor and created_at>now()-interval '1 minute')>=5 then return jsonb_build_object('status','limited'); end if;
 if mode='standalone' then
  -- Only client-supplied, client-visible data. Publication is necessary for existing file/review guards.
  insert into public.space_projects(organization_id,title,scope,due_date,published,project_kind)
   values(target,btrim(p_body->>'title'),'Design request: scope will be agreed with the studio.',deadline,true,'design') returning * into project;
 end if;
 insert into northfield_private.design_requests(organization_id,project_id,actor_id,title,brief,deadline,request_mode)
  values(target,project.id,actor,btrim(p_body->>'title'),p_body->>'brief',deadline,mode) returning * into d;
 snapshot:=jsonb_build_object('scope',d.scope,'terms',d.terms,'amount_paise',d.amount_paise,'included_revisions',d.included_revisions,'deadline',d.deadline,'invoice_id',d.invoice_id,'status',d.status,'request_mode',mode);
 insert into northfield_private.design_history(request_id,actor_id,action,body,scope_version,draft_version,snapshot)
  values(d.id,actor,'request','',d.scope_version,d.draft_version,snapshot) returning id into history_id;
 perform northfield_private.enqueue_design_notification(d.id,history_id,'request',actor,p_founder);
 result:=jsonb_build_object('status','saved','id',d.id,'project_id',project.id,'revision',d.revision,'invoice_id',d.invoice_id);
 insert into northfield_private.design_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
 insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key) values(actor,target,'design_request',d.id,p_request_key);
 return result;
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.design_action(text,uuid,jsonb,uuid,boolean) from public,anon;
grant execute on function public.design_action(text,uuid,jsonb,uuid,boolean) to authenticated;
commit;
