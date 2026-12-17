-- Module 10: recipient inbox, independent of email delivery. No historical backfill.
begin;
create table northfield_private.notification_inbox (
 id uuid primary key default gen_random_uuid(), position bigint generated always as identity unique,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 source_key text not null check(length(source_key)<=250), mail_event_id uuid references northfield_private.notification_events(id) on delete set null,
 founder_only boolean not null, category text not null check(category in ('general','project','design','meeting','billing','templates','subscription','support','files')),
 tone text not null check(tone in ('success','design','meeting','pending','failure','general')),
 title text not null check(length(title) between 1 and 160),
 target_kind text not null check(target_kind in ('onboarding','project','design','meeting','invoice','subscription','support','file')),
 target_id uuid not null, organization_id uuid, created_at timestamptz not null default now(), read_at timestamptz,
 unique(source_key,recipient_id)
);
alter table northfield_private.notification_inbox enable row level security;
revoke all on northfield_private.notification_inbox from public,anon,authenticated,service_role;
revoke all on sequence northfield_private.notification_inbox_position_seq from public,anon,authenticated,service_role;
create index inbox_recipient_page on northfield_private.notification_inbox(recipient_id,founder_only,position desc);
create index inbox_recipient_unread on northfield_private.notification_inbox(recipient_id,founder_only,position desc) where read_at is null;
create index inbox_recipient_category on northfield_private.notification_inbox(recipient_id,founder_only,category,position desc);
create index inbox_event on northfield_private.notification_inbox(mail_event_id);

create function northfield_private.inbox_put(p_source text,p_recipient uuid,p_founder boolean,p_category text,p_title text,p_kind text,p_target uuid,p_org uuid,p_tone text default 'general',p_event uuid default null) returns void
language sql security definer set search_path='' as $$
 insert into northfield_private.notification_inbox(source_key,recipient_id,founder_only,category,title,target_kind,target_id,organization_id,tone,mail_event_id)
 select p_source,u.id,p_founder,p_category,p_title,p_kind,p_target,p_org,p_tone,p_event from auth.users u
 where u.id=p_recipient and u.email_confirmed_at is not null
 on conflict(source_key,recipient_id) do nothing
$$;

-- Reuse event/recipient decisions without changing the queue, transport or email eligibility.
create function northfield_private.capture_inbox_mail() returns trigger language plpgsql security definer set search_path='' as $$
declare e northfield_private.notification_events%rowtype; k text; target uuid; org uuid; category text; label text; studio boolean; tone text;
begin
 select * into e from northfield_private.notification_events where id=new.event_id;
 org:=e.organization_id; target:=e.record_id;
 studio:=e.kind in ('feedback','approval','booking_request','meeting_change_request','payment_submitted','design_founder','meeting_invitation_founder','meeting_response_founder');
 if e.meeting_id is not null then k:='meeting';target:=e.meeting_id;category:='meeting';label:=case e.kind when 'meeting_confirmation' then 'Meeting confirmed' when 'meeting_cancelled' then 'Meeting cancelled' when 'meeting_rescheduled' then 'Meeting rescheduled' when 'meeting_change_request' then 'Meeting change requested' when 'meeting_invitation_founder' then 'Meeting invitation' when 'meeting_invitation_client' then 'Meeting invitation' when 'meeting_response_client' then 'Meeting response or shared summary' when 'meeting_response_founder' then 'Meeting response' else 'Meeting request' end;
 elsif e.kind in ('design_client','design_founder') then
  k:='design';category:='design';select request_id into target from northfield_private.design_history where id=e.record_id;
  label:='Design '||coalesce((select replace(action,'_',' ') from northfield_private.design_history where id=e.record_id),'update');
 elsif e.subscription_id is not null then k:='subscription';target:=e.subscription_id;category:='subscription';label:=replace(e.kind,'_',' ');
 elsif e.invoice_id is not null then k:='invoice';target:=e.invoice_id;category:=case when e.kind='template_purchase' then 'templates' else 'billing' end;label:=replace(e.kind,'_',' ');
 elsif e.project_id is not null then
  k:=case when e.kind='deliverable' then 'file' else 'project' end;
  target:=case when k='file' then e.record_id else e.project_id end;
  category:=case when k='file' then 'files' else 'project' end;label:=replace(e.kind,'_',' ');
 else return new;end if;
 tone:=case when category='design' then 'design' when category='meeting' then 'meeting' when e.kind in ('payment_rejected','meeting_cancelled') then 'failure'
  when e.kind in ('payment_approved','template_purchase','approval','deliverable') then 'success' when e.kind in ('invoice_issued','payment_submitted','subscription_reminder','subscription_grace','subscription_expired') then 'pending' else 'general' end;
 if target is not null then perform northfield_private.inbox_put('mail:'||e.id,new.recipient_id,studio,category,left(label,160),k,target,org,tone,e.id);end if;
 return new;
end $$;
create trigger inbox_from_mail after insert on northfield_private.notification_outbox for each row execute function northfield_private.capture_inbox_mail();

-- Events without an email counterpart. Static content only; no raw body, notes or bank data.
create function northfield_private.capture_inbox_domain() returns trigger language plpgsql security definer set search_path='' as $$
declare source text; kind text; category text; label text; target uuid; org uuid; actor uuid; to_studio boolean:=false; to_clients boolean:=false; tone text:='general'; u record; inv northfield_private.billing_invoices%rowtype; is_owner boolean:=false;
begin
 if tg_table_name='account_workspaces' then
  source:='onboarding:'||new.user_id;kind:='onboarding';category:='general';label:='Client onboarding completed';target:=new.user_id;org:=new.organization_id;actor:=new.user_id;to_studio:=true;tone:='success';
 elsif tg_table_name='space_tickets' then
  if tg_op='UPDATE' and new.status=old.status then return new;end if;
  source:='support:'||new.id||':'||case when tg_op='INSERT' then 'created' else new.status||':'||gen_random_uuid() end;
  kind:='support';category:='support';label:=case when tg_op='INSERT' then 'Support request opened' else 'Support status: '||replace(new.status,'_',' ') end;target:=new.id;org:=new.organization_id;actor:=auth.uid();
  to_studio:=true;to_clients:=tg_op='UPDATE';tone:=case when new.status='resolved' then 'success' else 'pending' end;
 elsif tg_table_name='space_ticket_comments' then
  source:='support-comment:'||new.id;kind:='support';category:='support';label:='Support reply';target:=new.ticket_id;org:=new.organization_id;actor:=new.actor_id;
  to_studio:=not exists(select 1 from public.founder_admins where user_id=actor);to_clients:=not to_studio;
 elsif tg_table_name='project_files' then
  if new.state<>'ready' or (tg_op='UPDATE' and old.state='ready' and old.published=new.published) then return new;end if;
  -- Deliverable publication already has its canonical mail event on UPDATE.
  if new.kind='deliverable' and new.published and tg_op='UPDATE' then return new;end if;
  source:='file-ready:'||new.id||':'||new.published;kind:='file';category:='files';label:='Project file shared';target:=new.id;org:=new.organization_id;actor:=new.actor_id;
  to_studio:=not exists(select 1 from public.founder_admins where user_id=actor);to_clients:=not to_studio and new.published;tone:='success';
 elsif tg_table_name='billing_refunds' then
  select * into inv from northfield_private.billing_invoices where id=new.invoice_id;
  source:='refund:'||new.id;kind:='invoice';category:='billing';label:='Refund recorded';target:=inv.id;org:=inv.organization_id;actor:=new.actor_id;to_clients:=true;is_owner:=true;tone:='success';
 elsif tg_table_name='subscription_history' then
  if new.action not in ('payment_activated','cancellation_effective','cancel') then return new;end if;
  source:='subscription-history:'||new.id;kind:='subscription';category:='subscription';label:=case when new.action='payment_activated' then 'Care term activated or renewed' else 'Care cancellation updated' end;
  target:=new.subscription_id;select organization_id into org from northfield_private.subscriptions where id=target;actor:=new.actor_id;to_clients:=true;is_owner:=true;tone:=case when new.action='payment_activated' then 'success' else 'pending' end;
 else return new;end if;
 if to_studio then
  for u in select user_id id from public.founder_admins where user_id is distinct from actor loop perform northfield_private.inbox_put(source,u.id,true,category,label,kind,target,org,tone);end loop;
 end if;
 if to_clients then
  for u in select id from auth.users a where
   (kind='invoice' and (a.id=inv.buyer_id or (inv.kind<>'market' and exists(select 1 from public.memberships m where m.user_id=a.id and m.organization_id=org and m.role='owner')))) or
   (kind<>'invoice' and a.id is distinct from actor and exists(select 1 from public.memberships m where m.user_id=a.id and m.organization_id=org and (not is_owner or m.role='owner')))
  loop perform northfield_private.inbox_put(source,u.id,false,category,label,kind,target,org,tone);end loop;
 end if;
 return new;
end $$;
create trigger inbox_onboarding after insert on northfield_private.account_workspaces for each row execute function northfield_private.capture_inbox_domain();
create trigger inbox_support after insert or update of status on public.space_tickets for each row execute function northfield_private.capture_inbox_domain();
create trigger inbox_support_comment after insert on public.space_ticket_comments for each row execute function northfield_private.capture_inbox_domain();
create trigger inbox_file after insert or update of state,published on northfield_private.project_files for each row execute function northfield_private.capture_inbox_domain();
create trigger inbox_refund after insert on northfield_private.billing_refunds for each row execute function northfield_private.capture_inbox_domain();
create trigger inbox_subscription after insert on northfield_private.subscription_history for each row execute function northfield_private.capture_inbox_domain();

create function northfield_private.inbox_access(p_id uuid,p_actor uuid,p_founder boolean) returns boolean language plpgsql stable security definer set search_path='' as $$
declare n northfield_private.notification_inbox%rowtype;
begin
 select * into n from northfield_private.notification_inbox where id=p_id and recipient_id=p_actor and founder_only=p_founder;
 if not found or not exists(select 1 from auth.users where id=p_actor and email_confirmed_at is not null) then return false;end if;
 if p_founder and not (exists(select 1 from public.founder_admins where user_id=p_actor) and northfield_private.founder_mfa_satisfied()) then return false;end if;
 if n.target_kind='onboarding' then return p_founder and exists(select 1 from auth.users where id=n.target_id);end if;
 if n.target_kind='project' then return exists(select 1 from public.space_projects p where p.id=n.target_id and (p_founder or (p.published and public.space_member(p.organization_id))));end if;
 if n.target_kind='design' then return exists(select 1 from northfield_private.design_requests d join public.space_projects p on p.id=d.project_id where d.id=n.target_id and (p_founder or (p.published and public.space_member(d.organization_id))));end if;
 if n.target_kind='meeting' then return exists(select 1 from northfield_private.meetings m where m.id=n.target_id and (p_founder or m.client_id=p_actor or (m.client_id is null and lower(m.contact_email)=(select lower(email) from auth.users where id=p_actor))));end if;
 if n.target_kind='invoice' then return exists(select 1 from northfield_private.billing_invoices where id=n.target_id and (p_founder or northfield_private.client_invoice_scope(id)));end if;
 if n.target_kind='subscription' then return exists(select 1 from northfield_private.subscriptions s where s.id=n.target_id and (p_founder or (s.organization_id=public.client_workspace_id() and exists(select 1 from public.memberships m where m.user_id=p_actor and m.organization_id=s.organization_id and m.role='owner'))));end if;
 if n.target_kind='support' then return exists(select 1 from public.space_tickets t where t.id=n.target_id and (p_founder or public.space_member(t.organization_id)));end if;
 if n.target_kind='file' then return exists(select 1 from northfield_private.project_files f join public.space_projects p on p.id=f.project_id where f.id=n.target_id and f.state='ready' and not f.purged and (p_founder or (p.published and public.space_member(f.organization_id) and (f.published or f.actor_id=p_actor))));end if;
 return false;
end $$;

create function public.notification_inbox(p_action text default 'list',p_body jsonb default '{}',p_founder boolean default false) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); anchor bigint; before_position bigint; size integer; v_category text; filter text; search text; rows jsonb; unread bigint; total bigint; n northfield_private.notification_inbox%rowtype; section text; title text; summary text; changed bigint;
begin
 if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied');end if;
 if p_founder and not (exists(select 1 from public.founder_admins where user_id=actor) and northfield_private.founder_mfa_satisfied()) then return jsonb_build_object('status','denied');end if;
 if p_action is null or p_founder is null or p_action not in ('list','count','read','read_all','resolve') or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid');end if;
 if exists(select 1 from jsonb_object_keys(p_body) key where not case when p_action='list' then key in ('category','read','q','limit','anchor','before') when p_action in ('read','resolve') then key='id' when p_action='read_all' then key='anchor' else false end) then return jsonb_build_object('status','invalid');end if;
 if (p_body ? 'anchor' and (jsonb_typeof(p_body->'anchor')<>'string' or (p_body->>'anchor') !~ '^(0|[1-9][0-9]{0,18})$')) or (p_body ? 'before' and (jsonb_typeof(p_body->'before')<>'string' or (p_body->>'before') !~ '^(0|[1-9][0-9]{0,18})$')) then return jsonb_build_object('status','invalid');end if;
 anchor:=nullif(p_body->>'anchor','')::bigint;
 if anchor is null then select coalesce(max(position),0) into anchor from northfield_private.notification_inbox where recipient_id=actor and founder_only=p_founder;end if;
 if anchor<0 then return jsonb_build_object('status','invalid');end if;
 if p_action in ('read','resolve') then
  select * into n from northfield_private.notification_inbox where id=(p_body->>'id')::uuid and recipient_id=actor and founder_only=p_founder;
  if not found or not northfield_private.inbox_access(n.id,actor,p_founder) then return jsonb_build_object('status','unavailable');end if;
  if p_action='read' then update northfield_private.notification_inbox set read_at=coalesce(read_at,now()) where id=n.id;return jsonb_build_object('status','saved');end if;
  section:=case n.target_kind when 'onboarding' then 'organizations' when 'project' then 'projects' when 'design' then 'design' when 'meeting' then 'meetings' when 'invoice' then 'billing' when 'subscription' then case when p_founder then 'subscriptions' else 'subscription' end when 'support' then 'support' else 'files' end;
  if n.target_kind='onboarding' then title:='Verified client workspace';summary:='Onboarding completed';
  elsif n.target_kind='project' then select p.title,p.status into title,summary from public.space_projects p where id=n.target_id;
  elsif n.target_kind='design' then select d.title,d.status into title,summary from northfield_private.design_requests d where id=n.target_id;
  elsif n.target_kind='meeting' then select m.title,m.status into title,summary from northfield_private.meetings m where id=n.target_id;
  elsif n.target_kind='invoice' then select 'Invoice '||i.number,i.status into title,summary from northfield_private.billing_invoices i where id=n.target_id;
  elsif n.target_kind='subscription' then select s.plan_name||' care plan',s.status into title,summary from northfield_private.subscriptions s where id=n.target_id;
  elsif n.target_kind='support' then select t.title,t.status into title,summary from public.space_tickets t where id=n.target_id;
  else select f.name,'Shared file' into title,summary from northfield_private.project_files f where id=n.target_id;end if;
  return jsonb_build_object('status','ok','target',jsonb_build_object('id',n.target_id,'title',left(title,160),'summary',summary,'href',case when p_founder then '/console' else '/space' end||'?tab='||section||'&notice='||n.id,'section',section));
 end if;
 if p_action='read_all' then
  if not p_body ? 'anchor' then return jsonb_build_object('status','invalid');end if;
  update northfield_private.notification_inbox i set read_at=now() where i.recipient_id=actor and i.founder_only=p_founder and i.position<=anchor and i.read_at is null and northfield_private.inbox_access(i.id,actor,p_founder);
  get diagnostics changed=row_count;return jsonb_build_object('status','saved','changed',changed);
 end if;
 select count(*) into unread from northfield_private.notification_inbox i where recipient_id=actor and founder_only=p_founder and read_at is null and northfield_private.inbox_access(i.id,actor,p_founder);
 if p_action='count' then return jsonb_build_object('status','ok','unread',unread,'anchor',anchor::text);end if;
 v_category:=coalesce(p_body->>'category','');filter:=coalesce(p_body->>'read','');search:=lower(btrim(coalesce(p_body->>'q','')));size:=coalesce((p_body->>'limit')::integer,20);before_position:=nullif(p_body->>'before','')::bigint;
 if size not between 1 and 50 or length(search)>120 or v_category not in ('','general','project','design','meeting','billing','templates','subscription','support','files') or filter not in ('','unread','read') or before_position<0 then return jsonb_build_object('status','invalid');end if;
 select count(*) into total from northfield_private.notification_inbox i where recipient_id=actor and founder_only=p_founder and position<=anchor and (v_category='' or i.category=v_category) and (filter='' or (filter='unread')=(read_at is null)) and (search='' or position(search in lower(i.title))>0) and northfield_private.inbox_access(i.id,actor,p_founder);
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'position',i.position::text,'category',i.category,'tone',i.tone,'title',i.title,'created_at',i.created_at,'read_at',i.read_at) order by i.position desc),'[]') into rows
 from (select * from northfield_private.notification_inbox i where recipient_id=actor and founder_only=p_founder and position<=anchor and (before_position is null or position<before_position) and (v_category='' or i.category=v_category) and (filter='' or (filter='unread')=(read_at is null)) and (search='' or position(search in lower(i.title))>0) and northfield_private.inbox_access(i.id,actor,p_founder) order by position desc limit size+1) i;
 return jsonb_build_object('status','ok','rows',case when jsonb_array_length(rows)>size then rows-size else rows end,'unread',unread,'anchor',anchor::text,'total',total,'next',case when jsonb_array_length(rows)>size then rows->(size-1)->>'position' else null end);
exception when invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('status','invalid');
end $$;
revoke all on function northfield_private.inbox_put(text,uuid,boolean,text,text,text,uuid,uuid,text,uuid),northfield_private.capture_inbox_mail(),northfield_private.capture_inbox_domain(),northfield_private.inbox_access(uuid,uuid,boolean) from public,anon,authenticated,service_role;
revoke all on function public.notification_inbox(text,jsonb,boolean) from public,anon,service_role;
grant execute on function public.notification_inbox(text,jsonb,boolean) to authenticated;

-- Add to the existing guarded local-only founder adapter without changing production MFA.
do $$declare source text;begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 if position('''studio_action'')' in source)=0 then raise exception 'Studio adapter prerequisite mismatch';end if;
 source:=replace(source,'''studio_action'')','''studio_action'',''notification_inbox'')');
 source:=replace(source,'elsif p_operation=''studio_workspace'' then','elsif p_operation=''notification_inbox'' then result:=public.notification_inbox(p_args->>''p_action'',coalesce(p_args->''p_body'',''{}''::jsonb),true); elsif p_operation=''studio_workspace'' then');
 execute source;
end $$;
commit;
