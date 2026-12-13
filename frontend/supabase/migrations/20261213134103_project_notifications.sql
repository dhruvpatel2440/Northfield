create table northfield_private.notification_events (
 id uuid primary key default gen_random_uuid(), event_key text not null unique,
 kind text not null check(kind in ('project_update','feedback','approval','deliverable')),
 project_id uuid not null references public.space_projects(id) on delete cascade,
 organization_id uuid not null references public.organizations(id) on delete cascade,
 record_id uuid not null, actor_id uuid references auth.users(id) on delete set null,
 project_title text not null, revision integer not null check(revision>0), created_at timestamptz not null default now()
);
create table northfield_private.notification_outbox (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references northfield_private.notification_events(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade, recipient_email text not null,
 template_version text not null default 'v1', state text not null default 'queued' check(state in ('queued','sending','accepted','delivered','retry','failed','uncertain','cancelled','held_local','bounced','blocked')),
 attempts integer not null default 0, next_at timestamptz not null default now(),
 lease_token uuid, lease_until timestamptz, first_attempt_at timestamptz, last_attempt_at timestamptz,
 app_origin text, provider_id text, error_code text, checked_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(event_id,recipient_id,template_version)
);
create table northfield_private.notification_provider_events (
 event_key text primary key, outbox_id uuid not null references northfield_private.notification_outbox(id) on delete cascade,
 event text not null, created_at timestamptz not null default now()
);
alter table northfield_private.notification_events enable row level security;
alter table northfield_private.notification_outbox enable row level security;
alter table northfield_private.notification_provider_events enable row level security;
revoke all on northfield_private.notification_events,northfield_private.notification_outbox,northfield_private.notification_provider_events from public,anon,authenticated;
create index notification_event_project on northfield_private.notification_events(project_id,created_at);
create index notification_event_org on northfield_private.notification_events(organization_id);
create index notification_event_actor on northfield_private.notification_events(actor_id);
create index notification_outbox_recipient on northfield_private.notification_outbox(recipient_id);
create index notification_outbox_queue on northfield_private.notification_outbox(state,next_at);
create index notification_outbox_provider on northfield_private.notification_outbox(provider_id);
create index notification_outbox_created on northfield_private.notification_outbox(created_at desc);
create index notification_provider_outbox on northfield_private.notification_provider_events(outbox_id);

create function northfield_private.enqueue_project_notification(p_kind text,p_record uuid,p_project uuid,p_actor uuid,p_revision integer) returns void
language plpgsql security definer set search_path='' as $$
declare project public.space_projects%rowtype; event_id uuid;
begin
 select * into project from public.space_projects where id=p_project;
 if not found or (p_kind in ('project_update','deliverable') and not project.published) then return; end if;
 insert into northfield_private.notification_events(event_key,kind,project_id,organization_id,record_id,actor_id,project_title,revision)
  values(p_kind||':'||p_record::text||case when p_kind='deliverable' then ':'||p_revision::text else '' end,p_kind,p_project,project.organization_id,p_record,p_actor,project.title,coalesce(p_revision,project.revision))
  on conflict(event_key) do nothing returning id into event_id;
 if event_id is null then return; end if;
 if p_kind in ('feedback','approval') then
  insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
   select event_id,u.id,lower(u.email) from public.founder_admins a join auth.users u on u.id=a.user_id where u.email_confirmed_at is not null and u.email is not null and u.id is distinct from p_actor on conflict do nothing;
 else
  insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
   select event_id,u.id,lower(u.email) from public.memberships m join auth.users u on u.id=m.user_id where m.organization_id=project.organization_id and u.email_confirmed_at is not null and u.email is not null and u.id is distinct from p_actor on conflict do nothing;
 end if;
end $$;
revoke all on function northfield_private.enqueue_project_notification(text,uuid,uuid,uuid,integer) from public,anon,authenticated;

create function northfield_private.capture_project_notification() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='space_updates' then
  if new.published and (tg_op='INSERT' or not old.published) then perform northfield_private.enqueue_project_notification('project_update',new.id,new.project_id,(select auth.uid()),new.revision); end if;
 elsif tg_table_name='space_feedback' then perform northfield_private.enqueue_project_notification('feedback',new.id,new.project_id,new.actor_id,new.revision);
 elsif tg_table_name='space_approvals' then perform northfield_private.enqueue_project_notification('approval',new.id,new.project_id,new.actor_id,new.revision);
 elsif new.kind='deliverable' and new.state='ready' and new.published and (not old.published or old.state<>'ready') then
  perform northfield_private.enqueue_project_notification('deliverable',new.id,new.project_id,(select auth.uid()),new.revision);
 end if;
 return new;
end $$;
revoke all on function northfield_private.capture_project_notification() from public,anon,authenticated;
create trigger notification_project_update after insert or update of published on public.space_updates for each row execute function northfield_private.capture_project_notification();
create trigger notification_feedback after insert on public.space_feedback for each row execute function northfield_private.capture_project_notification();
create trigger notification_approval after insert on public.space_approvals for each row execute function northfield_private.capture_project_notification();
create trigger notification_deliverable after update of published,state on northfield_private.project_files for each row execute function northfield_private.capture_project_notification();

create function northfield_private.notification_eligible(p_outbox uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id
  join auth.users u on u.id=o.recipient_id join public.space_projects p on p.id=e.project_id
  where o.id=p_outbox and u.email_confirmed_at is not null and lower(u.email)=o.recipient_email
   and case when e.kind in ('feedback','approval') then exists(select 1 from public.founder_admins where user_id=o.recipient_id)
   else p.published and exists(select 1 from public.memberships where user_id=o.recipient_id and organization_id=e.organization_id)
    and case when e.kind='project_update' then exists(select 1 from public.space_updates where id=e.record_id and published)
      else exists(select 1 from northfield_private.project_files where id=e.record_id and published and state='ready' and revision=e.revision) end end)
$$;
revoke all on function northfield_private.notification_eligible(uuid) from public,anon,authenticated;

create function public.notification_service(p_action text,p_body jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare row northfield_private.notification_outbox%rowtype; allowed text[]; result jsonb:='[]'; budget integer; limit_count integer; origin text; event_state text;
begin
 if current_setting('role',true)<>'service_role' then return jsonb_build_object('status','denied'); end if;
 if p_action='claim' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-notification-budget',0));
  if p_body->'allowed' is not null and p_body->'allowed'<>'null'::jsonb then select array_agg(lower(value)) into allowed from jsonb_array_elements_text(p_body->'allowed'); if allowed is null then allowed:=array[]::text[]; end if; end if;
  origin:=p_body->>'origin'; if origin is null or length(origin)>250 then return jsonb_build_object('status','invalid'); end if;
  limit_count:=least(3,greatest(1,coalesce((p_body->>'limit')::integer,3)));
  budget:=least(500,greatest(1,coalesce((p_body->>'daily_limit')::integer,100)))-(select count(*) from northfield_private.notification_outbox where last_attempt_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC');
  update northfield_private.notification_outbox set state='uncertain',error_code='lease_expired',updated_at=now() where state='sending' and lease_until<now();
  for row in select * from northfield_private.notification_outbox where state in ('queued','retry','held_local') and next_at<=now() order by created_at,id for update skip locked limit 100 loop
   if not northfield_private.notification_eligible(row.id) then update northfield_private.notification_outbox set state='cancelled',error_code='access_changed',updated_at=now() where id=row.id; continue; end if;
   if allowed is not null and not row.recipient_email=any(allowed) then update northfield_private.notification_outbox set state='held_local',error_code='local_allowlist',updated_at=now() where id=row.id; continue; end if;
   if budget<=0 or jsonb_array_length(result)>=limit_count then continue; end if;
   update northfield_private.notification_outbox set state='sending',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes',first_attempt_at=coalesce(first_attempt_at,now()),last_attempt_at=now(),app_origin=coalesce(app_origin,origin),error_code=null,updated_at=now() where id=row.id returning * into row;
   result:=result||jsonb_build_array((select jsonb_build_object('id',row.id,'email',row.recipient_email,'lease',row.lease_token,'kind',e.kind,'project_title',e.project_title,'revision',e.revision,'occurred_at',e.created_at,'app_origin',row.app_origin) from northfield_private.notification_events e where e.id=row.event_id));
   budget:=budget-1;
  end loop;
  return jsonb_build_object('status','ok','rows',result);
 elsif p_action='settle' then
  select * into row from northfield_private.notification_outbox where id=(p_body->>'id')::uuid for update;
  if not found or row.lease_token is distinct from (p_body->>'lease')::uuid then return jsonb_build_object('status','denied'); end if;
  if row.state in ('accepted','delivered','bounced','blocked') then return jsonb_build_object('status','ok'); end if;
  if p_body->>'state' not in ('accepted','retry','failed','uncertain') then return jsonb_build_object('status','invalid'); end if;
  update northfield_private.notification_outbox set state=case when p_body->>'state'='retry' and attempts>=5 then 'failed' else p_body->>'state' end,
   provider_id=coalesce(provider_id,nullif(p_body->>'provider_id','')),error_code=left(p_body->>'error_code',80),
   next_at=now()+make_interval(secs=>least(3600,greatest(30,coalesce((p_body->>'retry_after')::integer,60)))),updated_at=now() where id=row.id;
  return jsonb_build_object('status','ok');
 elsif p_action='reconcile' then
  for row in select * from northfield_private.notification_outbox where state in ('accepted','uncertain') and created_at>now()-interval '2 days' and (checked_at is null or checked_at<now()-interval '5 minutes') order by checked_at nulls first,id for update skip locked limit 3 loop
   update northfield_private.notification_outbox set checked_at=now() where id=row.id;
   result:=result||jsonb_build_array(jsonb_build_object('id',row.id,'email',row.recipient_email,'provider_id',row.provider_id));
  end loop;
  return jsonb_build_object('status','ok','rows',result);
 elsif p_action='event' then
  select * into row from northfield_private.notification_outbox where recipient_email=lower(p_body->>'email')
   and (provider_id=p_body->>'provider_id' or (id=nullif(p_body->>'outbox_id','')::uuid and provider_id is null and state in ('sending','uncertain'))) for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  event_state:=p_body->>'state'; if event_state not in ('accepted','delivered','bounced','blocked') then return jsonb_build_object('status','invalid'); end if;
  insert into northfield_private.notification_provider_events(event_key,outbox_id,event) values(left(p_body->>'event_key',250),row.id,event_state) on conflict do nothing;
  if not found then return jsonb_build_object('status','ok'); end if;
  update northfield_private.notification_outbox set provider_id=coalesce(provider_id,p_body->>'provider_id'),
   state=case when state='delivered' then state when event_state='delivered' then event_state when state in ('bounced','blocked') then state else event_state end,updated_at=now() where id=row.id;
  return jsonb_build_object('status','ok');
 end if;
 return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.notification_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.notification_service(text,jsonb) to service_role;

create function public.notification_console(p_action text default 'list',p_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.founder_admins where user_id=(select auth.uid()) for share;
 if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 if p_action='retry' then
  update northfield_private.notification_outbox set state='queued',next_at=now(),error_code=null,updated_at=now() where id=p_id and state='failed' and attempts<5;
  if not found then return jsonb_build_object('status','conflict'); end if;
  insert into northfield_private.founder_audit(actor_id,action,record_id,request_key) values((select auth.uid()),'retry_project_notification',p_id,gen_random_uuid());
  return jsonb_build_object('status','saved');
 end if;
 if p_action<>'list' then return jsonb_build_object('status','invalid'); end if;
 return jsonb_build_object('status','ok','rows',coalesce((select jsonb_agg(to_jsonb(r)) from (select o.id,e.kind,e.project_title,e.revision,o.recipient_email,o.state,o.attempts,o.provider_id,o.error_code,o.created_at,o.updated_at from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id order by o.created_at desc,o.id limit 100) r),'[]'::jsonb));
end $$;
revoke all on function public.notification_console(text,uuid) from public,anon;
grant execute on function public.notification_console(text,uuid) to authenticated;

do $$ declare source text; begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 source:=replace(source,'''project_files'')','''project_files'',''notification_console'')');
 source:=replace(source,'elsif p_operation=''project_files'' then', 'elsif p_operation=''notification_console'' then result:=public.notification_console(coalesce(p_args->>''p_action'',''list''),(p_args->>''p_id'')::uuid); elsif p_operation=''project_files'' then');
 execute source;
end $$;
