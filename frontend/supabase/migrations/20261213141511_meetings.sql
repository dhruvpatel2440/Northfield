-- Private meetings; all participant reads and studio writes use scoped RPCs.
create table northfield_private.meetings (
 id uuid primary key default gen_random_uuid(), request_id uuid not null unique references northfield_private.intake_requests(id) on delete cascade,
 contact_name text not null, contact_email text not null, phone text not null,
 title text not null default 'A conversation with Northfield', requested_start_at timestamptz not null,
 starts_at timestamptz, ends_at timestamptz, meet_url text, status text not null default 'requested' check(status in ('requested','confirmed','cancelled','complete')),
 private_notes text not null default '', shared_notes text not null default '', notes_published boolean not null default false,
 change_request text not null default '', proposed_start_at timestamptz, revision integer not null default 1, schedule_version integer not null default 1,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(ends_at>starts_at), check(status<>'confirmed' or (starts_at is not null and ends_at is not null and meet_url ~ '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}$'))
);
create index meetings_email on northfield_private.meetings(contact_email);
create index meetings_schedule on northfield_private.meetings(status,starts_at);
create table northfield_private.meeting_history (
 id uuid primary key default gen_random_uuid(), meeting_id uuid not null references northfield_private.meetings(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null, action text not null, revision integer not null, details jsonb not null, created_at timestamptz not null default now()
);
create index meeting_history_meeting on northfield_private.meeting_history(meeting_id,created_at);
create index meeting_history_actor on northfield_private.meeting_history(actor_id);
create table northfield_private.meeting_operations (
 request_key uuid primary key, actor_id uuid not null references auth.users(id) on delete cascade,
 meeting_id uuid not null references northfield_private.meetings(id) on delete cascade, input jsonb not null, result jsonb not null
);
create index meeting_operations_actor on northfield_private.meeting_operations(actor_id);
create index meeting_operations_meeting on northfield_private.meeting_operations(meeting_id);
alter table northfield_private.meetings enable row level security;
alter table northfield_private.meeting_history enable row level security;
alter table northfield_private.meeting_operations enable row level security;
revoke all on northfield_private.meetings,northfield_private.meeting_history,northfield_private.meeting_operations from public,anon,authenticated;
alter table northfield_private.notification_events alter column project_id drop not null, alter column organization_id drop not null;
alter table northfield_private.notification_events drop constraint notification_events_kind_check;
alter table northfield_private.notification_events add constraint notification_events_kind_check check(kind in ('project_update','feedback','approval','deliverable','booking_request','booking_receipt','meeting_confirmation','meeting_rescheduled','meeting_cancelled','meeting_change_request'));
alter table northfield_private.notification_events add column meeting_id uuid references northfield_private.meetings(id) on delete cascade, add column details jsonb not null default '{}';
create index notification_event_meeting on northfield_private.notification_events(meeting_id);
alter table northfield_private.notification_outbox alter column recipient_id drop not null;
alter table northfield_private.notification_outbox add unique(event_id,recipient_email,template_version);

create function northfield_private.enqueue_meeting(p_id uuid,p_kind text,p_actor uuid,p_previous timestamptz default null) returns void
language plpgsql security definer set search_path='' as $$
declare m northfield_private.meetings%rowtype; eid uuid; uid uuid;
begin
 select * into m from northfield_private.meetings where id=p_id;
 insert into northfield_private.notification_events(event_key,kind,record_id,actor_id,project_title,revision,meeting_id,details)
 values(p_kind||':'||m.id||':'||case when p_kind='meeting_change_request' then m.revision else m.schedule_version end,p_kind,m.id,p_actor,m.title,m.schedule_version,m.id,
 jsonb_build_object('starts_at',coalesce(m.starts_at,m.requested_start_at),'ends_at',m.ends_at,'previous_start',p_previous)) on conflict do nothing returning id into eid;
 if eid is null then return; end if;
 if p_kind in ('booking_request','meeting_change_request') then
  insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
  select eid,u.id,lower(u.email) from public.founder_admins a join auth.users u on u.id=a.user_id where u.email_confirmed_at is not null on conflict do nothing;
 else
  select id into uid from auth.users where lower(email)=m.contact_email and email_confirmed_at is not null limit 1;
  insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email) values(eid,uid,m.contact_email) on conflict do nothing;
 end if;
end $$;
revoke all on function northfield_private.enqueue_meeting(uuid,text,uuid,timestamptz) from public,anon,authenticated;
create function northfield_private.capture_booking() returns trigger language plpgsql security definer set search_path='' as $$
declare mid uuid;
begin
 if new.kind='booking' then
 insert into northfield_private.meetings(request_id,contact_name,contact_email,phone,requested_start_at)
 values(new.id,new.payload->>'name',lower(new.payload->>'email'),new.payload->>'phone',((new.payload->>'date')||'T'||(new.payload->>'slot')||':00+05:30')::timestamptz) returning id into mid;
 perform northfield_private.enqueue_meeting(mid,'booking_receipt',null);
 perform northfield_private.enqueue_meeting(mid,'booking_request',null);
 end if;
 return new;
end $$;
revoke all on function northfield_private.capture_booking() from public,anon,authenticated;
create trigger intake_booking after insert on northfield_private.intake_requests for each row execute function northfield_private.capture_booking();
insert into northfield_private.meetings(request_id,contact_name,contact_email,phone,requested_start_at)
 select id,payload->>'name',lower(payload->>'email'),payload->>'phone',((payload->>'date')||'T'||(payload->>'slot')||':00+05:30')::timestamptz from northfield_private.intake_requests where kind='booking' on conflict do nothing;

create function public.meeting_workspace(p_founder boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare email text;
begin
 select lower(u.email) into email from auth.users u where u.id=(select auth.uid()) and u.email_confirmed_at is not null;
 if email is null then return jsonb_build_object('status','denied'); end if;
 if p_founder and (not exists(select 1 from public.founder_admins where user_id=(select auth.uid())) or not northfield_private.founder_mfa_satisfied()) then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok','rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (
 select m.id,m.request_id,m.title,m.requested_start_at,m.starts_at,m.ends_at,m.status,m.revision,m.created_at,m.updated_at,m.change_request,m.proposed_start_at,
 case when p_founder or m.status='confirmed' then m.meet_url else null end meet_url,
 case when p_founder or m.notes_published then m.shared_notes else '' end shared_notes,
 case when p_founder then m.private_notes else null end private_notes,
 case when p_founder then m.contact_name else null end contact_name,
 case when p_founder then m.contact_email else null end contact_email,
 case when p_founder then m.phone else null end phone, m.notes_published,
 coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'revision',h.revision,'created_at',h.created_at,'details',h.details) order by h.created_at desc) from northfield_private.meeting_history h where h.meeting_id=m.id),'[]') history
 from northfield_private.meetings m where p_founder or m.contact_email=email order by m.created_at desc,m.id limit 200) r),'[]'));
end $$;
revoke all on function public.meeting_workspace(boolean) from public,anon;
grant execute on function public.meeting_workspace(boolean) to authenticated;

create function public.meeting_action(p_action text,p_id uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m northfield_private.meetings%rowtype; email text; founder boolean; previous northfield_private.meeting_operations%rowtype; input jsonb; result jsonb; start_time timestamptz; end_time timestamptz; kind text; old_start timestamptz;
begin
 select lower(u.email) into email from auth.users u where u.id=(select auth.uid()) and u.email_confirmed_at is not null;
 founder:=exists(select 1 from public.founder_admins where user_id=(select auth.uid())) and northfield_private.founder_mfa_satisfied();
 if email is null or p_request_key is null or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','denied'); end if;
 if p_action not in ('confirm','reschedule','cancel','complete','notes','request_change') then return jsonb_build_object('status','invalid'); end if;
 if p_action<>'request_change' and not founder then return jsonb_build_object('status','denied'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('meeting-operation:'||p_request_key,0));
 input:=jsonb_build_object('action',p_action,'id',p_id,'revision',p_revision,'body',p_body);
 select * into previous from northfield_private.meeting_operations where request_key=p_request_key;
 if found then
  if previous.actor_id=(select auth.uid()) and previous.input=input then return previous.result; end if;
  return jsonb_build_object('status','conflict');
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-meeting-schedule',0));
 select * into m from northfield_private.meetings where id=p_id for update;
 if not found or (not founder and m.contact_email<>email) then return jsonb_build_object('status','missing'); end if;
 if m.revision is distinct from p_revision then return jsonb_build_object('status','stale'); end if;
 old_start:=m.starts_at;
 if p_action in ('confirm','reschedule') then
  if (p_action='confirm' and m.status<>'requested') or (p_action='reschedule' and m.status<>'confirmed') then return jsonb_build_object('status','conflict'); end if;
  if coalesce(p_body->>'meet_url','') !~ '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}$' or length(coalesce(p_body->>'title','')) not between 3 and 160 then return jsonb_build_object('status','invalid'); end if;
  start_time:=(p_body->>'starts_at')::timestamptz; end_time:=(p_body->>'ends_at')::timestamptz;
  if start_time is null or end_time is null or start_time<=now() or end_time-start_time<interval '15 minutes' or end_time-start_time>interval '120 minutes' then return jsonb_build_object('status','invalid'); end if;
  if exists(select 1 from northfield_private.meetings where id<>m.id and status='confirmed' and starts_at<end_time and ends_at>start_time) then return jsonb_build_object('status','overlap'); end if;
  update northfield_private.meetings set title=p_body->>'title',starts_at=start_time,ends_at=end_time,meet_url=p_body->>'meet_url',status='confirmed',schedule_version=schedule_version+1,change_request='',proposed_start_at=null where id=m.id;
  kind:=case when p_action='confirm' then 'meeting_confirmation' else 'meeting_rescheduled' end;
 elsif p_action='cancel' then
  if m.status not in ('requested','confirmed') then return jsonb_build_object('status','conflict'); end if;
  update northfield_private.meetings set status='cancelled',schedule_version=schedule_version+1,change_request='',proposed_start_at=null where id=m.id;
  kind:='meeting_cancelled';
 elsif p_action='complete' then
  if m.status<>'confirmed' or m.starts_at>now() then return jsonb_build_object('status','conflict'); end if;
  update northfield_private.meetings set status='complete' where id=m.id;
 elsif p_action='notes' then
  if length(coalesce(p_body->>'private_notes',''))>5000 or length(coalesce(p_body->>'shared_notes',''))>5000 then return jsonb_build_object('status','invalid'); end if;
  update northfield_private.meetings set private_notes=coalesce(p_body->>'private_notes',''),shared_notes=coalesce(p_body->>'shared_notes',''),notes_published=coalesce((p_body->>'notes_published')::boolean,false) where id=m.id;
 else
  if m.status not in ('requested','confirmed') or length(trim(coalesce(p_body->>'reason',''))) not between 3 and 1000 or m.change_request<>'' then return jsonb_build_object('status','conflict'); end if;
  start_time:=(p_body->>'proposed_start_at')::timestamptz;
  if start_time is null or start_time<=now() then return jsonb_build_object('status','invalid'); end if;
  update northfield_private.meetings set change_request=p_body->>'reason',proposed_start_at=start_time where id=m.id;
  kind:='meeting_change_request';
 end if;
 update northfield_private.meetings set revision=revision+1,updated_at=now() where id=m.id returning * into m;
 insert into northfield_private.meeting_history(meeting_id,actor_id,action,revision,details) values(m.id,(select auth.uid()),p_action,m.revision,
 jsonb_build_object('starts_at',m.starts_at,'ends_at',m.ends_at,'previous_start',old_start));
 if kind is not null then perform northfield_private.enqueue_meeting(m.id,kind,(select auth.uid()),old_start); end if;
 update northfield_private.intake_requests set status=case when m.status='confirmed' then 'confirmed' when m.status in ('complete','cancelled') then 'closed' else 'new' end where id=m.request_id;
 result:=jsonb_build_object('status','saved','id',m.id,'revision',m.revision);
 insert into northfield_private.meeting_operations(request_key,actor_id,meeting_id,input,result) values(p_request_key,(select auth.uid()),m.id,input,result);
 return result;
exception when invalid_text_representation or datetime_field_overflow then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.meeting_action(text,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.meeting_action(text,uuid,integer,jsonb,uuid) to authenticated;

alter function northfield_private.notification_eligible(uuid) rename to project_notification_eligible;
create function northfield_private.notification_eligible(p_outbox uuid) returns boolean language sql stable security definer set search_path='' as $$
 select northfield_private.project_notification_eligible(p_outbox) or exists(
 select 1 from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id join northfield_private.meetings m on m.id=e.meeting_id
 where o.id=p_outbox and
 case when e.kind in ('booking_request','meeting_change_request') then exists(select 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=o.recipient_id and u.email_confirmed_at is not null and lower(u.email)=o.recipient_email)
 else o.recipient_email=m.contact_email and (o.recipient_id is null or exists(select 1 from auth.users u where u.id=o.recipient_id and u.email_confirmed_at is not null and lower(u.email)=o.recipient_email)) end
 and case when e.kind in ('booking_request','booking_receipt') then m.status='requested' when e.kind='meeting_change_request' then m.change_request<>''
 when e.kind='meeting_cancelled' then m.status='cancelled' and e.revision=m.schedule_version else m.status='confirmed' and e.revision=m.schedule_version end)
$$;
revoke all on function northfield_private.notification_eligible(uuid) from public,anon,authenticated;
do $$ declare source text; begin
 source:=pg_get_functiondef('public.notification_service(text,jsonb)'::regprocedure);
 source:=replace(source,'''app_origin'',row.app_origin)', '''app_origin'',row.app_origin,''meeting'',case when e.meeting_id is not null then e.details||jsonb_build_object(''meet_url'',case when e.kind in (''meeting_confirmation'',''meeting_rescheduled'') then (select m.meet_url from northfield_private.meetings m where m.id=e.meeting_id) else null end) else null end)');
 execute source;
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 source:=replace(source,'''notification_console'')','''notification_console'',''meeting_workspace'',''meeting_action'')');
 source:=replace(source,'elsif p_operation=''notification_console'' then','elsif p_operation=''meeting_workspace'' then result:=public.meeting_workspace(true); elsif p_operation=''meeting_action'' then result:=public.meeting_action(p_args->>''p_action'',(p_args->>''p_id'')::uuid,(p_args->>''p_revision'')::integer,p_args->''p_body'',(p_args->>''p_request_key'')::uuid); elsif p_operation=''notification_console'' then');
 execute source;
end $$;
