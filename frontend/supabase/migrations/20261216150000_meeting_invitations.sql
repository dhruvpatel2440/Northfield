-- Module 09. Existing intake/meeting/outbox records remain authoritative.
begin;
alter table northfield_private.meetings
 add column initiator_id uuid references auth.users(id), add column recipient_id uuid references auth.users(id),
 add column client_id uuid references auth.users(id), add column organization_id uuid references public.organizations(id),
 add column project_id uuid, add column agenda text not null default '' check(length(agenda)<=4000),
 add column requested_end_at timestamptz, add column invitation_state text not null default 'legacy' check(invitation_state in ('legacy','pending','accepted','declined','cancelled')),
 add column response_due_id uuid references auth.users(id), add column invitation_version integer not null default 0,
 add constraint meeting_project_scope foreign key(project_id,organization_id) references public.space_projects(id,organization_id),
 add constraint meeting_project_has_org check(project_id is null or organization_id is not null),
 add constraint meeting_invitation_parties check(invitation_state='legacy' or
  (initiator_id is not null and recipient_id is not null and client_id is not null and initiator_id<>recipient_id and client_id in (initiator_id,recipient_id) and
   requested_end_at is not null and requested_end_at-requested_start_at between interval '15 minutes' and interval '120 minutes' and invitation_version>0 and
   ((invitation_state='pending' and response_due_id is not null and response_due_id in (initiator_id,recipient_id)) or (invitation_state<>'pending' and response_due_id is null)))),
 add constraint meetings_no_confirmed_overlap exclude using gist(tstzrange(starts_at,ends_at,'[)') with &&) where(status='confirmed');
create index meeting_client_identity on northfield_private.meetings(client_id,created_at desc) where client_id is not null;
create index meeting_invitation_actor on northfield_private.meetings(initiator_id,created_at desc);

-- Suppress the legacy capture only inside this transaction's authenticated invitation creation.
do $$declare source text;begin
 source:=pg_get_functiondef('northfield_private.capture_booking()'::regprocedure);
 if position('if new.kind=''booking'' then' in source)=0 then raise exception 'Booking capture prerequisite mismatch';end if;
 source:=replace(source,'if new.kind=''booking'' then','if new.kind=''booking'' and not (coalesce(current_setting(''northfield.invitation_request_key'',true),'''')=new.request_key::text and new.payload->>''source''=''account_invitation_v1'') then');
 execute source;
end $$;

alter table northfield_private.notification_events drop constraint notification_events_kind_check;
alter table northfield_private.notification_events add constraint notification_events_kind_check check(kind in
 ('project_update','feedback','approval','deliverable','booking_request','booking_receipt','meeting_confirmation','meeting_rescheduled','meeting_cancelled','meeting_change_request',
 'invoice_issued','payment_submitted','payment_approved','payment_rejected','template_purchase','subscription_reminder','subscription_grace','subscription_expired','design_client','design_founder',
 'meeting_invitation_client','meeting_invitation_founder','meeting_response_client','meeting_response_founder'));

create function northfield_private.enqueue_invitation(p_id uuid,p_history uuid,p_actor uuid,p_to uuid,p_invitation boolean) returns void language plpgsql security definer set search_path='' as $$
declare m northfield_private.meetings%rowtype; eid uuid; kind text;begin
 select * into m from northfield_private.meetings where id=p_id;
 kind:=case when p_invitation then 'meeting_invitation_' else 'meeting_response_' end||case when p_to=m.client_id then 'client' else 'founder' end;
 insert into northfield_private.notification_events(event_key,kind,record_id,actor_id,project_title,revision,meeting_id,details)
 values('meeting-invitation:'||p_history||':'||p_to,kind,m.id,p_actor,m.title,m.invitation_version,m.id,jsonb_build_object('starts_at',m.requested_start_at,'ends_at',m.requested_end_at)) on conflict do nothing returning id into eid;
 if eid is not null then insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
  select eid,u.id,lower(u.email) from auth.users u where u.id=p_to and u.email_confirmed_at is not null and u.email is not null on conflict do nothing;end if;
end $$;
revoke all on function northfield_private.enqueue_invitation(uuid,uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;

alter function northfield_private.enqueue_meeting(uuid,text,uuid,timestamptz) rename to module09_enqueue_meeting;
revoke all on function northfield_private.module09_enqueue_meeting(uuid,text,uuid,timestamptz) from public,anon,authenticated,service_role;
create function northfield_private.enqueue_meeting(p_id uuid,p_kind text,p_actor uuid,p_previous timestamptz default null) returns void language plpgsql security definer set search_path='' as $$
declare m northfield_private.meetings%rowtype;eid uuid;target uuid;begin
 select * into m from northfield_private.meetings where id=p_id;
 if m.client_id is null then perform northfield_private.module09_enqueue_meeting(p_id,p_kind,p_actor,p_previous);return;end if;
 target:=case when p_kind in ('booking_request','meeting_change_request') then case when m.client_id=m.initiator_id then m.recipient_id else m.initiator_id end else m.client_id end;
 insert into northfield_private.notification_events(event_key,kind,record_id,actor_id,project_title,revision,meeting_id,details)
 values(p_kind||':'||m.id||':'||case when p_kind='meeting_change_request' then m.revision else m.schedule_version end,p_kind,m.id,p_actor,m.title,m.schedule_version,m.id,
 jsonb_build_object('starts_at',coalesce(m.starts_at,m.requested_start_at),'ends_at',m.ends_at,'previous_start',p_previous)) on conflict do nothing returning id into eid;
 if eid is not null then insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email) select eid,id,lower(email) from auth.users where id=target and email_confirmed_at is not null on conflict do nothing;end if;
end $$;
revoke all on function northfield_private.enqueue_meeting(uuid,text,uuid,timestamptz) from public,anon,authenticated,service_role;

alter function northfield_private.notification_eligible(uuid) rename to module09_notification_eligible;
revoke all on function northfield_private.module09_notification_eligible(uuid) from public,anon,authenticated,service_role;
create function northfield_private.notification_eligible(p_outbox uuid) returns boolean language plpgsql stable security definer set search_path='' as $$
declare m northfield_private.meetings%rowtype;e northfield_private.notification_events%rowtype;o northfield_private.notification_outbox%rowtype;begin
 select * into o from northfield_private.notification_outbox where id=p_outbox;select * into e from northfield_private.notification_events where id=o.event_id;
 select * into m from northfield_private.meetings where id=e.meeting_id;
 if m.client_id is null then return northfield_private.module09_notification_eligible(p_outbox);end if;
 if not exists(select 1 from auth.users u where u.id=o.recipient_id and u.email_confirmed_at is not null and lower(u.email)=o.recipient_email) then return false;end if;
 if o.recipient_id<>m.client_id and not exists(select 1 from public.founder_admins where user_id=o.recipient_id) then return false;end if;
 if e.kind in ('meeting_invitation_client','meeting_invitation_founder') then return m.invitation_state='pending' and m.response_due_id=o.recipient_id and e.revision=m.invitation_version and m.status in ('requested','confirmed') and m.requested_start_at>now();end if;
 if e.kind in ('meeting_response_client','meeting_response_founder') then return o.recipient_id in (m.initiator_id,m.recipient_id) and e.revision=m.invitation_version;end if;
 if e.kind in ('meeting_confirmation','meeting_rescheduled') then return o.recipient_id=m.client_id and m.status='confirmed' and e.revision=m.schedule_version;end if;
 if e.kind='meeting_cancelled' then return o.recipient_id=m.client_id and m.status='cancelled' and e.revision=m.schedule_version;end if;
 return false;
end $$;
revoke all on function northfield_private.notification_eligible(uuid) from public,anon,authenticated,service_role;

alter function public.meeting_workspace(boolean) rename to module09_meeting_workspace;
alter function public.module09_meeting_workspace(boolean) set schema northfield_private;
revoke all on function northfield_private.module09_meeting_workspace(boolean) from public,anon,authenticated,service_role;
create function public.meeting_workspace(p_founder boolean default false) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();email text;resolved uuid:=public.client_workspace_id();begin
 select lower(u.email) into email from auth.users u where u.id=actor and u.email_confirmed_at is not null;
 if email is null or p_founder is null or (p_founder and (not exists(select 1 from public.founder_admins where user_id=actor) or not northfield_private.founder_mfa_satisfied())) then return jsonb_build_object('status','denied');end if;
 return jsonb_build_object('status','ok','actor_id',actor,'organization',resolved,
  'profile',(select jsonb_build_object('full_name',coalesce(u.raw_user_meta_data->>'full_name',''),'email',u.email,'phone',coalesce(u.raw_user_meta_data->>'phone',''),'business_name',coalesce(u.raw_user_meta_data->>'business_name','')) from auth.users u where u.id=actor),
  'founders',(select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),'Northfield founder')) order by u.id),'[]') from public.founder_admins a join auth.users u on u.id=a.user_id where u.email_confirmed_at is not null),
  'organizations',case when p_founder then (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id),'[]') from public.organizations) else '[]'::jsonb end,
  'recipients',case when p_founder then (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),u.email),'organization_id',m.organization_id) order by m.organization_id,u.id),'[]') from auth.users u join public.memberships m on m.user_id=u.id where u.email_confirmed_at is not null and not exists(select 1 from public.founder_admins where user_id=u.id) and
   (exists(select 1 from northfield_private.account_workspaces w where w.user_id=u.id and w.organization_id=m.organization_id) or (not exists(select 1 from northfield_private.account_workspaces w where w.user_id=u.id) and (select count(*) from public.memberships mm where mm.user_id=u.id)=1))) else '[]'::jsonb end,
  'projects',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'organization_id',organization_id) order by title,id),'[]') from public.space_projects where published and (p_founder or organization_id=resolved)),
  'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id) from (select m.id,m.request_id,m.title,m.status,m.revision,m.created_at,m.updated_at,m.requested_start_at,m.starts_at,m.ends_at,m.change_request,m.proposed_start_at,
    m.initiator_id,m.recipient_id,m.client_id,m.organization_id,m.project_id,m.agenda,m.requested_end_at,m.invitation_state,m.response_due_id,m.invitation_version,
    case when p_founder or m.status='confirmed' then m.meet_url else null end meet_url,
    case when p_founder or m.notes_published then m.shared_notes else '' end shared_notes,case when p_founder then m.private_notes else null end private_notes,
    case when p_founder then m.contact_name else null end contact_name,case when p_founder then m.contact_email else null end contact_email,case when p_founder then m.phone else null end phone,m.notes_published,
    coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'revision',h.revision,'created_at',h.created_at,'details',h.details) order by h.created_at,h.id) from northfield_private.meeting_history h where h.meeting_id=m.id),'[]') history
    from northfield_private.meetings m where p_founder or (m.client_id=actor) or (m.client_id is null and m.contact_email=email) order by m.created_at desc,m.id limit 100) r),'[]'));
end $$;
revoke all on function public.meeting_workspace(boolean) from public,anon;
grant execute on function public.meeting_workspace(boolean) to authenticated;

alter function public.meeting_action(text,uuid,integer,jsonb,uuid) rename to module09_meeting_action;
alter function public.module09_meeting_action(text,uuid,integer,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module09_meeting_action(text,uuid,integer,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.meeting_action(p_action text,p_id uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();admin boolean;previous northfield_private.meeting_operations%rowtype;input jsonb;result jsonb;m northfield_private.meetings%rowtype;u auth.users%rowtype;
 client uuid;other uuid;target uuid;org uuid;project uuid;start_time timestamptz;end_time timestamptz;rid uuid;hid uuid;old_setting text;notify_invitation boolean:=false;reason text:=coalesce(p_body->>'reason','');
begin
 select * into u from auth.users where id=actor and email_confirmed_at is not null for share;
 if not found or p_request_key is null or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','denied');end if;
 perform 1 from public.founder_admins where user_id=actor for share;admin:=found and northfield_private.founder_mfa_satisfied();
 if p_action not in ('invite_founder','invite_client','invitation_accept','invitation_decline','propose','confirm','reschedule','cancel','complete','notes','request_change') or p_action is null then return jsonb_build_object('status','invalid');end if;
 if p_action in ('invite_client','confirm','reschedule','complete','notes') and not admin then return jsonb_build_object('status','denied');end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('meeting-operation:'||p_request_key,0));
 input:=jsonb_build_object('action',p_action,'id',p_id,'revision',p_revision,'body',p_body);
 select * into previous from northfield_private.meeting_operations where request_key=p_request_key;
 if found then
  if exists(select 1 from northfield_private.meetings mm where mm.id=previous.meeting_id and mm.client_id is not null and mm.client_id<>actor) and not admin then return jsonb_build_object('status','denied');end if;
  if previous.actor_id=actor and previous.input=input then return previous.result;end if;return jsonb_build_object('status','conflict');
 end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-meeting-schedule',0));
 if p_action in ('invite_founder','invite_client') then
  if p_id is not null or p_revision is not null or coalesce(p_body->>'confirmed','')<>'true' or length(btrim(coalesce(p_body->>'title',''))) not between 3 and 160 or length(coalesce(p_body->>'agenda',''))>4000 or
   exists(select 1 from jsonb_object_keys(p_body) k where k not in ('title','agenda','starts_at','ends_at','recipient','organization','project','confirmed')) then return jsonb_build_object('status','invalid');end if;
  if p_action='invite_client' then
   if not admin then return jsonb_build_object('status','denied');end if;
   client:=(p_body->>'recipient')::uuid;org:=(p_body->>'organization')::uuid;other:=client;
   perform 1 from public.memberships mm join auth.users uu on uu.id=mm.user_id where mm.user_id=client and mm.organization_id=org and uu.email_confirmed_at is not null and not exists(select 1 from public.founder_admins where user_id=client) and
    (exists(select 1 from northfield_private.account_workspaces w where w.user_id=client and w.organization_id=org) or (not exists(select 1 from northfield_private.account_workspaces w where w.user_id=client) and (select count(*) from public.memberships where user_id=client)=1)) for share of mm,uu;
   if not found then return jsonb_build_object('status','denied');end if;
  else
   if p_body ? 'organization' then return jsonb_build_object('status','denied');end if;
   client:=actor;org:=public.client_workspace_id();other:=(p_body->>'recipient')::uuid;
   if other is null then select a.user_id into other from public.founder_admins a join auth.users uu on uu.id=a.user_id where uu.email_confirmed_at is not null and a.user_id<>actor order by a.user_id limit 1;end if;
   perform 1 from public.founder_admins a join auth.users uu on uu.id=a.user_id where a.user_id=other and uu.email_confirmed_at is not null for share of a,uu;
   if not found or other=actor then return jsonb_build_object('status','recipient');end if;
  end if;
  select * into u from auth.users where id=client and email_confirmed_at is not null for share;
  project:=(p_body->>'project')::uuid;
  if project is not null and not exists(select 1 from public.space_projects where id=project and organization_id=org and published) then return jsonb_build_object('status','missing');end if;
  start_time:=(p_body->>'starts_at')::timestamptz;end_time:=(p_body->>'ends_at')::timestamptz;
  if start_time is null or end_time is null or start_time<=now() or date_trunc('minute',start_time)<>start_time or date_trunc('minute',end_time)<>end_time or end_time-start_time not between interval '15 minutes' and interval '120 minutes' then return jsonb_build_object('status','invalid');end if;
  if exists(select 1 from northfield_private.meetings where status='confirmed' and starts_at<end_time and ends_at>start_time) then return jsonb_build_object('status','overlap');end if;
  if (select count(*) from northfield_private.meetings where initiator_id=actor and created_at>now()-interval '1 minute')>=5 then return jsonb_build_object('status','limited');end if;
  old_setting:=current_setting('northfield.invitation_request_key',true);perform set_config('northfield.invitation_request_key',p_request_key::text,true);
  insert into northfield_private.intake_requests(request_key,kind,payload) values(p_request_key,'booking',jsonb_build_object('source','account_invitation_v1','name',coalesce(nullif(u.raw_user_meta_data->>'full_name',''),u.email),'email',lower(u.email),'phone',coalesce(u.raw_user_meta_data->>'phone',''),'date',to_char(start_time at time zone 'Asia/Kolkata','YYYY-MM-DD'),'slot',to_char(start_time at time zone 'Asia/Kolkata','HH24:MI'),'consent',true)) returning id into rid;
  perform set_config('northfield.invitation_request_key',coalesce(old_setting,''),true);
  insert into northfield_private.intake_actors(request_key,actor_id) values(p_request_key,actor);
  insert into northfield_private.meetings(request_id,contact_name,contact_email,phone,title,requested_start_at,requested_end_at,initiator_id,recipient_id,client_id,organization_id,project_id,agenda,invitation_state,response_due_id,invitation_version)
   values(rid,coalesce(nullif(u.raw_user_meta_data->>'full_name',''),u.email),lower(u.email),coalesce(u.raw_user_meta_data->>'phone',''),btrim(p_body->>'title'),start_time,end_time,actor,other,client,org,project,coalesce(p_body->>'agenda',''),'pending',other,1) returning * into m;
  target:=other;notify_invitation:=true;
 else
  select * into m from northfield_private.meetings where id=p_id for update;
  if not found then return jsonb_build_object('status','missing');end if;
  if m.client_id is null then
   if p_action in ('invitation_accept','invitation_decline','propose') then return jsonb_build_object('status','conflict');end if;
   return northfield_private.module09_meeting_action(p_action,p_id,p_revision,p_body,p_request_key);
  end if;
  if not admin and actor not in (m.initiator_id,m.recipient_id) then return jsonb_build_object('status','missing');end if;
  if actor<>m.client_id and not admin then return jsonb_build_object('status','denied');end if;
  if m.revision is distinct from p_revision then return jsonb_build_object('status','stale');end if;
  if p_action in ('confirm','reschedule','complete','notes') then
   if not admin then return jsonb_build_object('status','denied');end if;
   if p_action in ('confirm','reschedule') and (m.invitation_state<>'accepted' or (p_body->>'starts_at')::timestamptz is distinct from m.requested_start_at or (p_body->>'ends_at')::timestamptz is distinct from m.requested_end_at) then return jsonb_build_object('status','acceptance_required');end if;
   result:=northfield_private.module09_meeting_action(p_action,p_id,p_revision,p_body,p_request_key);
   if result->>'status'='saved' and (p_action='complete' or (p_action='notes' and p_body->>'notes_published'='true' and (not m.notes_published or m.shared_notes is distinct from p_body->>'shared_notes'))) then
    select id into hid from northfield_private.meeting_history where meeting_id=m.id and revision=(result->>'revision')::integer order by created_at desc,id limit 1;
    perform northfield_private.enqueue_invitation(m.id,hid,actor,m.client_id,false);
   end if;
   return result;
  end if;
  if m.status not in ('requested','confirmed') then return jsonb_build_object('status','conflict');end if;
  other:=case when actor=m.initiator_id then m.recipient_id else m.initiator_id end;
  if p_action='cancel' then
   if length(btrim(reason)) not between 3 and 1000 then return jsonb_build_object('status','invalid');end if;
   target:=case when actor=m.client_id then case when m.initiator_id=m.client_id then m.recipient_id else m.initiator_id end else m.client_id end;
   update northfield_private.meetings set status='cancelled',schedule_version=schedule_version+1,response_due_id=null,invitation_state='cancelled',invitation_version=invitation_version+1,change_request='',proposed_start_at=null where id=m.id;
  elsif p_action in ('propose','request_change') then
   if actor not in (m.initiator_id,m.recipient_id) or (p_action='request_change' and actor<>m.client_id) then return jsonb_build_object('status','denied');end if;
   start_time:=(case when p_action='request_change' then p_body->>'proposed_start_at' else p_body->>'starts_at' end)::timestamptz;
   end_time:=case when p_action='request_change' then start_time+(m.requested_end_at-m.requested_start_at) else (p_body->>'ends_at')::timestamptz end;
   if length(btrim(reason)) not between 3 and 1000 or start_time is null or end_time is null or start_time<=now() or date_trunc('minute',start_time)<>start_time or date_trunc('minute',end_time)<>end_time or end_time-start_time not between interval '15 minutes' and interval '120 minutes' then return jsonb_build_object('status','invalid');end if;
   if exists(select 1 from northfield_private.meetings where id<>m.id and status='confirmed' and starts_at<end_time and ends_at>start_time) then return jsonb_build_object('status','overlap');end if;
   update northfield_private.meetings set requested_start_at=start_time,requested_end_at=end_time,invitation_state='pending',response_due_id=other,invitation_version=invitation_version+1,change_request=reason,proposed_start_at=start_time where id=m.id;
   target:=other;notify_invitation:=true;
  elsif p_action in ('invitation_accept','invitation_decline') then
   if actor is distinct from m.response_due_id or m.invitation_state<>'pending' then return jsonb_build_object('status','denied');end if;
   if p_action='invitation_accept' then
    if m.requested_start_at<=now() then return jsonb_build_object('status','invalid');end if;
    if exists(select 1 from northfield_private.meetings where id<>m.id and status='confirmed' and starts_at<m.requested_end_at and ends_at>m.requested_start_at) then return jsonb_build_object('status','overlap');end if;
    update northfield_private.meetings set invitation_state='accepted',response_due_id=null,invitation_version=invitation_version+1 where id=m.id;
   else
    if length(btrim(reason)) not between 3 and 1000 then return jsonb_build_object('status','invalid');end if;
    update northfield_private.meetings set invitation_state=case when status='confirmed' then 'accepted' else 'declined' end,
     status=case when status='confirmed' then status else 'cancelled' end,requested_start_at=coalesce(starts_at,requested_start_at),requested_end_at=coalesce(ends_at,requested_end_at),response_due_id=null,invitation_version=invitation_version+1,change_request='',proposed_start_at=null where id=m.id;
   end if;
   target:=other;
  else return jsonb_build_object('status','invalid');end if;
  update northfield_private.meetings set revision=revision+1,updated_at=now() where id=m.id returning * into m;
 end if;
 insert into northfield_private.meeting_history(meeting_id,actor_id,action,revision,details) values(m.id,actor,p_action,m.revision,jsonb_build_object('starts_at',m.requested_start_at,'ends_at',m.requested_end_at,'invitation_state',m.invitation_state,'reason',reason)) returning id into hid;
 perform northfield_private.enqueue_invitation(m.id,hid,actor,target,notify_invitation);
 update northfield_private.intake_requests set status=case when m.status='confirmed' then 'confirmed' when m.status in ('cancelled','complete') then 'closed' else 'new' end where id=m.request_id;
 result:=jsonb_build_object('status','saved','id',m.id,'revision',m.revision);insert into northfield_private.meeting_operations(request_key,actor_id,meeting_id,input,result) values(p_request_key,actor,m.id,input,result);
 return result;
exception when exclusion_violation then return jsonb_build_object('status','overlap');
 when unique_violation then return jsonb_build_object('status','conflict');
 when invalid_text_representation or datetime_field_overflow or invalid_datetime_format then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.meeting_action(text,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.meeting_action(text,uuid,integer,jsonb,uuid) to authenticated;
commit;
