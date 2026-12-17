-- Module 11: project retained authoritative histories; append only missing future facts.
begin;
create table northfield_private.activity_gaps (
 id uuid primary key default gen_random_uuid(), source_key text not null unique,
 created_at timestamptz not null default now(), actor_id uuid, actor_role text not null check(actor_role in ('founder','client','system','anonymous','unknown','operator')),
 organization_id uuid, category text not null check(category in ('auth','accounts','projects','websites','design','files','billing','templates','subscriptions','meetings','support','notifications','settings','leads','general')),
 action text not null check(length(action) between 1 and 100), target_kind text not null, target_id text,
 result text not null check(result in ('saved','accepted','rejected','error')), correlation_id uuid,
 changes jsonb not null default '{}' check(jsonb_typeof(changes)='object' and changes-'published'-'state'-'role'-'status'='{}'::jsonb)
);
alter table northfield_private.activity_gaps enable row level security;
revoke all on northfield_private.activity_gaps from public,anon,authenticated,service_role;
create index activity_gap_page on northfield_private.activity_gaps(created_at desc,id desc);
create index activity_gap_actor on northfield_private.activity_gaps(actor_id,created_at desc,id desc);
create index activity_gap_org on northfield_private.activity_gaps(organization_id,created_at desc,id desc);
create index activity_gap_category on northfield_private.activity_gaps(category,created_at desc,id desc);
create function northfield_private.activity_immutable() returns trigger language plpgsql set search_path='' as $$begin raise exception 'Activity is append-only';end $$;
create trigger activity_append_only before update or delete on northfield_private.activity_gaps for each row execute function northfield_private.activity_immutable();

create function northfield_private.capture_activity_gap() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); role_name text; category_name text; kind text; target text; org uuid; correlation uuid; action_name text; safe jsonb:='{}';
begin
 role_name:=case when actor is null then 'system' when exists(select 1 from public.founder_admins where user_id=actor) then 'founder' else 'client' end;
 if tg_table_name='users' then
  category_name:='auth';kind:='account';target:=new.id::text;
  if tg_op='INSERT' then action_name:='account_registered';
  elsif new.email_confirmed_at is distinct from old.email_confirmed_at then action_name:='email_verification_changed';
  elsif new.email is distinct from old.email then action_name:='account_email_changed';
  elsif new.raw_user_meta_data is distinct from old.raw_user_meta_data then action_name:='account_profile_changed';
  else return new;end if;
 elsif tg_table_name='memberships' then
  if tg_op='UPDATE' and new.role=old.role and new.organization_id=old.organization_id and new.user_id=old.user_id then return new;end if;
  category_name:='accounts';kind:='account';target:=case when tg_op='DELETE' then old.user_id else new.user_id end::text;org:=case when tg_op='DELETE' then old.organization_id else new.organization_id end;
  action_name:='membership_'||lower(tg_op);safe:=jsonb_build_object('role',case when tg_op='DELETE' then old.role else new.role end);
 elsif tg_table_name='account_workspaces' then
  if tg_op='UPDATE' and new.organization_id=old.organization_id then return new;end if;
  category_name:='accounts';kind:='organization';target:=new.organization_id::text;org:=new.organization_id;action_name:='primary_workspace_'||lower(tg_op);
 elsif tg_table_name='project_files' then
  -- Founder file mutations already have founder_audit records. Client file operations lack one.
  if exists(select 1 from public.founder_admins where user_id=actor) then return new;end if;
  if tg_op='INSERT' and new.state<>'ready' then return new;end if;
  if tg_op='UPDATE' and old.state=new.state and old.published=new.published then return new;end if;
  role_name:=case when actor is null then 'system' else 'client' end;category_name:='files';kind:='file';target:=new.id::text;org:=new.organization_id;
  correlation:=case when new.state='ready' and (tg_op='INSERT' or old.state='uploading') then new.request_key else null end;
  action_name:=case when new.state='ready' then 'file_ready' when new.state='removed' then 'file_removed' else 'file_state_changed' end;safe:=jsonb_build_object('state',new.state,'published',new.published);
 elsif tg_table_name='notification_outbox' then
  if new.state is not distinct from old.state then return new;end if;
  -- Retry is already audited by notification_console; transport lifecycle is a separate system fact.
  if new.state='retry' and actor is not null then return new;end if;
  category_name:='notifications';kind:='email';target:=new.id::text;action_name:='email_'||new.state;safe:=jsonb_build_object('state',new.state);
  actor:=null;role_name:='system';
 else return new;end if;
 insert into northfield_private.activity_gaps(source_key,actor_id,actor_role,organization_id,category,action,target_kind,target_id,result,correlation_id,changes)
 values(tg_table_schema||'.'||tg_table_name||':'||gen_random_uuid(),actor,role_name,org,category_name,action_name,kind,target,'saved',correlation,safe);
 return case when tg_op='DELETE' then old else new end;
end $$;
create trigger activity_auth_account after insert or update of email,email_confirmed_at,raw_user_meta_data on auth.users for each row execute function northfield_private.capture_activity_gap();
create trigger activity_membership after insert or update or delete on public.memberships for each row execute function northfield_private.capture_activity_gap();
create trigger activity_primary_workspace after insert or update on northfield_private.account_workspaces for each row execute function northfield_private.capture_activity_gap();
create trigger activity_client_file after insert or update of state,published on northfield_private.project_files for each row execute function northfield_private.capture_activity_gap();
create trigger activity_email_state after update of state on northfield_private.notification_outbox for each row execute function northfield_private.capture_activity_gap();

-- Minimal immutable role context for future source rows; never copy a history payload.
-- These context rows enrich the source projection and are not separate business events.
create function northfield_private.capture_activity_role() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into northfield_private.activity_gaps(source_key,actor_id,actor_role,category,action,target_kind,target_id,result)
 values('role:'||tg_table_name||':'||new.id,new.actor_id,
  case when new.actor_id is null then 'system' when exists(select 1 from public.founder_admins where user_id=new.actor_id) then 'founder' else 'client' end,
  'general','source_role_context','history',new.id::text,'saved') on conflict(source_key) do nothing;
 return new;
end $$;
create trigger activity_role_billing after insert on northfield_private.billing_events for each row execute function northfield_private.capture_activity_role();
create trigger activity_role_design after insert on northfield_private.design_history for each row execute function northfield_private.capture_activity_role();
create trigger activity_role_meeting after insert on northfield_private.meeting_history for each row execute function northfield_private.capture_activity_role();
create trigger activity_role_care after insert on northfield_private.subscription_history for each row execute function northfield_private.capture_activity_role();
create trigger activity_role_lead after insert on northfield_private.lead_history for each row execute function northfield_private.capture_activity_role();
create trigger activity_role_studio after insert on northfield_private.studio_history for each row execute function northfield_private.capture_activity_role();

-- No identifiers from a rejected login, raw body, IP, token, factor secret or provider message.
create function public.record_auth_activity(p_id uuid,p_action text,p_result text,p_actor uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare prior northfield_private.activity_gaps%rowtype;
begin
 if current_setting('role',true)<>'service_role' then return jsonb_build_object('status','denied');end if;
 if p_id is null or p_action is null or p_result is null or p_action not in ('login','signup','verify','callback','recover','resend','password','logout','mfa','mfa-setup') or p_result not in ('accepted','rejected','error') then return jsonb_build_object('status','invalid');end if;
 if p_result<>'accepted' then p_actor:=null;end if;
 if p_actor is not null and not exists(select 1 from auth.users where id=p_actor) then p_actor:=null;end if;
 perform pg_advisory_xact_lock(hashtextextended('northfield-auth-activity:'||p_id,0));
 select * into prior from northfield_private.activity_gaps where source_key='auth-outcome:'||p_id;
 if found then
  if prior.action='auth_'||replace(p_action,'-','_') and prior.result=p_result and prior.actor_id is not distinct from p_actor then return jsonb_build_object('status','saved');end if;
  return jsonb_build_object('status','conflict');
 end if;
 insert into northfield_private.activity_gaps(source_key,actor_id,actor_role,category,action,target_kind,target_id,result,correlation_id)
 values('auth-outcome:'||p_id,p_actor,case when p_actor is null then case when p_result='accepted' then 'unknown' else 'anonymous' end when exists(select 1 from public.founder_admins where user_id=p_actor) then 'founder' else 'client' end,'auth','auth_'||replace(p_action,'-','_'),'account',p_actor::text,p_result,p_id)
 on conflict(source_key) do nothing;
 return jsonb_build_object('status','saved');
end $$;
revoke all on function public.record_auth_activity(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.record_auth_activity(uuid,text,text,uuid) to service_role;

-- Only explicit safe scalar projections. Original bodies/snapshots/details stay private at source.
create view northfield_private.activity_feed as
select 'founder:'||a.id event_id,a.created_at occurred_at,a.actor_id,'founder'::text actor_role,a.organization_id,
 case when a.action like '%project_file' or a.action='upload_deliverable' then 'files' when a.action like '%notification%' then 'notifications' when a.action like '%website%' then 'websites' when a.action like '%client%' or a.action like '%organization%' then 'accounts' when a.action='reply_ticket' then 'support' else 'projects' end category,
 a.action,case when a.action like '%project_file' or a.action='upload_deliverable' then 'file' when a.action like '%notification%' then 'email' when a.action like '%website%' then 'website' when a.action like '%client%' then 'client' when a.action like '%organization%' then 'organization' when a.action='reply_ticket' then 'support' when a.action in ('add_milestone','set_milestone') then 'milestone' when a.action='publish_update' then 'update' else 'project' end target_kind,
 a.record_id::text target_id,'saved'::text result,a.request_key correlation_id,'{}'::jsonb changes,'founder_audit'::text source
from northfield_private.founder_audit a where a.action !~ '^(design_|lead_|studio_|local_development_mfa_skip:)'
 and not (a.action in ('add_client','remove_client') and exists(select 1 from northfield_private.activity_gaps g where g.category='accounts' and g.action like 'membership_%' and g.actor_id=a.actor_id and g.organization_id=a.organization_id and g.created_at=a.created_at))
union all
select 'space:'||o.actor_id||':'||o.request_key,o.created_at,o.actor_id,'client',(o.input->>'org')::uuid,
 case when o.input->>'action' in ('ticket','comment') then 'support' else 'projects' end,o.input->>'action',case when o.input->>'action' in ('ticket','comment') then 'support' else 'project' end,
 case when o.input->>'action'='comment' then o.input->>'record' when o.input->>'action' in ('ticket') then o.result->>'id' else o.input->>'record' end,'saved',o.request_key,'{}','space_operations'
from northfield_private.space_operations o
union all
select 'billing:'||e.id,e.created_at,e.actor_id,coalesce((select g.actor_role from northfield_private.activity_gaps g where g.source_key='role:billing_events:'||e.id),'unknown'),coalesce(i.organization_id,(e.details->>'organization_id')::uuid),'billing',e.event,case when e.event='offer_quote' then 'quote' when e.event='configure_product' then 'product' else 'invoice' end,
 coalesce(e.invoice_id::text,e.details->>'quote_id',e.details->>'slug'),'saved',(select o.request_key from northfield_private.billing_operations o where o.actor_id=e.actor_id and o.created_at=e.created_at and o.input->>'action'=e.event and (e.invoice_id is null or o.result->>'id'=e.invoice_id::text or o.input->>'invoice'=e.invoice_id::text) order by o.request_key limit 1),'{}','billing_events'
from northfield_private.billing_events e left join northfield_private.billing_invoices i on i.id=e.invoice_id
union all
select 'meeting:'||h.id,h.created_at,h.actor_id,coalesce((select g.actor_role from northfield_private.activity_gaps g where g.source_key='role:meeting_history:'||h.id),case when h.actor_id is null then 'system' when h.actor_id=m.client_id then 'client' when h.action in ('confirm','reschedule','notes','complete') then 'founder' else 'unknown' end),m.organization_id,'meetings',h.action,'meeting',h.meeting_id::text,'saved',
 (select o.request_key from northfield_private.meeting_operations o where o.meeting_id=h.meeting_id and o.actor_id=h.actor_id and o.result->>'revision'=h.revision::text order by o.request_key limit 1),'{}','meeting_history'
from northfield_private.meeting_history h join northfield_private.meetings m on m.id=h.meeting_id
union all
select 'design:'||h.id,h.created_at,h.actor_id,coalesce((select g.actor_role from northfield_private.activity_gaps g where g.source_key='role:design_history:'||h.id),'unknown'),d.organization_id,'design',h.action,'design',h.request_id::text,'saved',
 (select o.request_key from northfield_private.design_operations o where o.actor_id=h.actor_id and o.created_at=h.created_at and o.input->>'action'=h.action and o.result->>'id'=h.request_id::text order by o.request_key limit 1),'{}','design_history'
from northfield_private.design_history h join northfield_private.design_requests d on d.id=h.request_id
union all
select 'subscription:'||h.id,h.created_at,h.actor_id,coalesce((select g.actor_role from northfield_private.activity_gaps g where g.source_key='role:subscription_history:'||h.id),case when h.actor_id is null then 'system' else 'unknown' end),s.organization_id,'subscriptions',h.action,'subscription',h.subscription_id::text,'saved',
 (select o.request_key from northfield_private.subscription_operations o where o.actor_id=h.actor_id and o.created_at=h.created_at and o.input->>'action'=h.action and o.result->>'id'=h.subscription_id::text order by o.request_key limit 1),'{}','subscription_history'
from northfield_private.subscription_history h join northfield_private.subscriptions s on s.id=h.subscription_id
union all
select 'plan:'||o.actor_id||':'||o.request_key,o.created_at,o.actor_id,'founder',null,'subscriptions',o.input->>'action','plan',coalesce(o.result->>'id',o.input->'body'->>'plan'),'saved',o.request_key,'{}','subscription_operations'
from northfield_private.subscription_operations o where o.input->>'action' in ('create_plan','save_plan','publish_plan','unpublish_plan','archive_plan','delete_plan')
union all
select 'lead:'||h.id,h.created_at,h.actor_id,coalesce((select g.actor_role from northfield_private.activity_gaps g where g.source_key='role:lead_history:'||h.id),case when h.actor_id is null then 'system' else 'founder' end),l.organization_id,'leads',h.action,'lead',h.lead_id::text,'saved',
 (select o.request_key from northfield_private.lead_operations o where o.actor_id=h.actor_id and o.lead_id=h.lead_id and o.created_at=h.created_at and o.input->>'action'=h.action order by o.request_key limit 1),'{}','lead_history'
from northfield_private.lead_history h join northfield_private.leads l on l.id=h.lead_id
union all
select 'studio:'||h.id,h.created_at,h.actor_id,coalesce((select g.actor_role from northfield_private.activity_gaps g where g.source_key='role:studio_history:'||h.id),'founder'),coalesce((h.after_value->>'organization_id')::uuid,(h.before_value->>'organization_id')::uuid),case when h.action='analytics' then 'websites' else 'settings' end,h.action,case when h.action='analytics' then 'website' when h.action='portfolio' then 'portfolio' else 'settings' end,h.target,'saved',
 (select o.request_key from northfield_private.studio_operations o where o.actor_id=h.actor_id and o.created_at=h.created_at and o.input->>'action'=h.action order by o.request_key limit 1),'{}','studio_history'
from northfield_private.studio_history h
union all
select 'product:'||o.actor_id||':'||o.request_key,o.created_at,o.actor_id,'founder',null,'templates',o.input->>'action','product',case when o.input->>'action'='record_preview' then null else o.input->'body'->>'slug' end,'saved',o.request_key,'{}','product_operations'
from northfield_private.product_operations o
union all
select 'assignment:'||a.id,a.recorded_at,null,'operator',a.organization_id,'accounts',a.action,'organization',a.organization_id::text,'saved',null,jsonb_build_object('role',a.database_role),'workspace_assignment_audit' from northfield_private.workspace_assignment_audit a
union all
select 'gap:'||g.id,g.created_at,g.actor_id,g.actor_role,g.organization_id,g.category,g.action,g.target_kind,g.target_id,g.result,g.correlation_id,g.changes,'activity_gaps' from northfield_private.activity_gaps g where g.source_key not like 'role:%';
revoke all on northfield_private.activity_feed from public,anon,authenticated,service_role;

-- Supporting ordered source indexes; originals and original history remain intact.
create index activity_founder_page on northfield_private.founder_audit(created_at desc,id desc);
create index activity_space_page on northfield_private.space_operations(created_at desc,request_key desc);
create index activity_billing_page on northfield_private.billing_events(created_at desc,id desc);
create index activity_meeting_page on northfield_private.meeting_history(created_at desc,id desc);
create index activity_design_page on northfield_private.design_history(created_at desc,id desc);
create index activity_care_page on northfield_private.subscription_history(created_at desc,id desc);
create index activity_lead_page on northfield_private.lead_history(created_at desc,id desc);
create index activity_studio_page on northfield_private.studio_history(created_at desc,id desc);
create index activity_product_page on northfield_private.product_operations(created_at desc,request_key desc);

create function public.founder_activity(p_action text default 'list',p_body jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); limit_count integer; q text; cat text; filter_result text; actor_filter uuid; org_filter uuid; client_filter uuid; target_filter text; start_at timestamptz; end_at timestamptz;
 upper_at timestamptz; upper_id text; before_at timestamptz; before_id text; rows jsonb; total bigint; r northfield_private.activity_feed%rowtype; section text; target_title text; exists_target boolean:=false;
begin
 if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) or not exists(select 1 from public.founder_admins where user_id=actor) or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied');end if;
 if p_action is null or p_action not in ('list','resolve','options') or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid');end if;
 if p_action='options' then
  return jsonb_build_object('status','ok','organizations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name)) from (select id,name from public.organizations order by name,id limit 100) x),'[]'),
   'actors',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',coalesce(nullif(raw_user_meta_data->>'full_name',''),'Account '||left(id::text,8)))) from (select id,raw_user_meta_data from auth.users order by id limit 100) x),'[]'));
 end if;
 if p_action='resolve' then
  select * into r from northfield_private.activity_feed where event_id=p_body->>'id';
  if not found then return jsonb_build_object('status','unavailable');end if;
  section:=case r.target_kind when 'account' then 'organizations' when 'client' then 'organizations' when 'organization' then 'organizations' when 'project' then 'projects' when 'milestone' then 'projects' when 'update' then 'projects' when 'file' then 'files' when 'website' then 'websites' when 'design' then 'design' when 'meeting' then 'meetings' when 'invoice' then 'billing' when 'quote' then 'billing' when 'product' then 'market' when 'plan' then 'subscriptions' when 'subscription' then 'subscriptions' when 'support' then 'support' when 'email' then 'communications' when 'lead' then 'leads' when 'portfolio' then 'portfolio' else 'settings' end;
  if r.target_kind='product' then select title into target_title from northfield_private.billing_products where slug=r.target_id;
  elsif r.target_kind='plan' then select name into target_title from northfield_private.subscription_plans where id=r.target_id;
  elsif r.target_kind='settings' then target_title:='Studio settings';
  elsif r.target_kind='portfolio' then select slug into target_title from northfield_private.studio_portfolio where slug=r.target_id;
  elsif r.target_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
   if r.target_kind='organization' then select name into target_title from public.organizations where id=r.target_id::uuid;
   elsif r.target_kind='account' then select 'Account '||left(id::text,8) into target_title from auth.users where id=r.target_id::uuid;
   elsif r.target_kind='client' then select 'Client record '||left(id::text,8) into target_title from northfield_private.founder_clients where id=r.target_id::uuid;
   elsif r.target_kind='project' then select title into target_title from public.space_projects where id=r.target_id::uuid;
   elsif r.target_kind='milestone' then select title into target_title from public.space_milestones where id=r.target_id::uuid;
   elsif r.target_kind='update' then select p.title into target_title from public.space_updates u join public.space_projects p on p.id=u.project_id where u.id=r.target_id::uuid;
   elsif r.target_kind='file' then select name into target_title from northfield_private.project_files where id=r.target_id::uuid and not purged and state='ready';
   elsif r.target_kind='website' then select title into target_title from public.space_websites where id=r.target_id::uuid;
   elsif r.target_kind='design' then select title into target_title from northfield_private.design_requests where id=r.target_id::uuid;
   elsif r.target_kind='meeting' then select title into target_title from northfield_private.meetings where id=r.target_id::uuid;
   elsif r.target_kind='invoice' then select 'Invoice '||number into target_title from northfield_private.billing_invoices where id=r.target_id::uuid;
   elsif r.target_kind='quote' then select 'Project quote '||left(id::text,8) into target_title from northfield_private.billing_quotes where id=r.target_id::uuid;
   elsif r.target_kind='subscription' then select plan_name into target_title from northfield_private.subscriptions where id=r.target_id::uuid;
   elsif r.target_kind='support' then select title into target_title from public.space_tickets where id=r.target_id::uuid;
   elsif r.target_kind='email' then select 'Email operation '||left(id::text,8) into target_title from northfield_private.notification_outbox where id=r.target_id::uuid;
   elsif r.target_kind='lead' then select 'Lead '||left(id::text,8) into target_title from northfield_private.leads where id=r.target_id::uuid;end if;
  end if;
  exists_target:=target_title is not null;
  return jsonb_build_object('status','ok','target',jsonb_build_object('available',exists_target,'title',left(coalesce(target_title,'Record unavailable'),160),'section',section,'id',r.target_id,'event_id',r.event_id,'source',r.source));
 end if;
 if exists(select 1 from jsonb_object_keys(p_body) k where k not in ('limit','q','category','result','actor','organization','client','target','from','to','anchorAt','anchorId','beforeAt','beforeId')) then return jsonb_build_object('status','invalid');end if;
 limit_count:=coalesce((p_body->>'limit')::integer,20);q:=lower(btrim(coalesce(p_body->>'q','')));cat:=coalesce(p_body->>'category','');filter_result:=coalesce(p_body->>'result','');target_filter:=coalesce(p_body->>'target','');
 actor_filter:=nullif(p_body->>'actor','')::uuid;org_filter:=nullif(p_body->>'organization','')::uuid;client_filter:=nullif(p_body->>'client','')::uuid;start_at:=nullif(p_body->>'from','')::timestamptz;end_at:=nullif(p_body->>'to','')::timestamptz;
 if limit_count not between 1 and 50 or length(q)>120 or length(target_filter)>160 or cat not in ('','auth','accounts','projects','websites','design','files','billing','templates','subscriptions','meetings','support','notifications','settings','leads','general') or filter_result not in ('','saved','accepted','rejected','error') or end_at<start_at then return jsonb_build_object('status','invalid');end if;
 upper_at:=nullif(p_body->>'anchorAt','')::timestamptz;upper_id:=p_body->>'anchorId';before_at:=nullif(p_body->>'beforeAt','')::timestamptz;before_id:=p_body->>'beforeId';
 if (upper_at is null)<>(upper_id is null) or (before_at is null)<>(before_id is null) then return jsonb_build_object('status','invalid');end if;
 if upper_at is null then select occurred_at,event_id into upper_at,upper_id from northfield_private.activity_feed order by occurred_at desc,event_id desc limit 1;end if;
 select count(*) into total from northfield_private.activity_feed f where (f.occurred_at,f.event_id)<=(upper_at,upper_id) and (cat='' or f.category=cat) and (filter_result='' or f.result=filter_result) and (actor_filter is null or f.actor_id=actor_filter) and (org_filter is null or f.organization_id=org_filter)
  and (client_filter is null or f.actor_id=client_filter or (f.target_kind='account' and f.target_id=client_filter::text) or exists(select 1 from public.memberships m where m.user_id=client_filter and m.organization_id=f.organization_id))
  and (target_filter='' or f.target_id=target_filter) and (start_at is null or f.occurred_at>=start_at) and (end_at is null or f.occurred_at<=end_at) and (q='' or position(q in lower(f.action||' '||f.category||' '||f.source||' '||coalesce(f.target_id,'')))>0);
 select coalesce(jsonb_agg(to_jsonb(f) order by f.occurred_at desc,f.event_id desc),'[]') into rows from (
  select * from northfield_private.activity_feed f where (f.occurred_at,f.event_id)<=(upper_at,upper_id) and (before_at is null or (f.occurred_at,f.event_id)<(before_at,before_id)) and (cat='' or f.category=cat) and (filter_result='' or f.result=filter_result) and (actor_filter is null or f.actor_id=actor_filter) and (org_filter is null or f.organization_id=org_filter)
   and (client_filter is null or f.actor_id=client_filter or (f.target_kind='account' and f.target_id=client_filter::text) or exists(select 1 from public.memberships m where m.user_id=client_filter and m.organization_id=f.organization_id))
   and (target_filter='' or f.target_id=target_filter) and (start_at is null or f.occurred_at>=start_at) and (end_at is null or f.occurred_at<=end_at) and (q='' or position(q in lower(f.action||' '||f.category||' '||f.source||' '||coalesce(f.target_id,'')))>0)
   order by f.occurred_at desc,f.event_id desc limit limit_count+1) f;
 return jsonb_build_object('status','ok','rows',case when jsonb_array_length(rows)>limit_count then rows-limit_count else rows end,'total',total,'anchor',case when upper_id is null then null else jsonb_build_object('at',upper_at,'id',upper_id) end,'next',case when jsonb_array_length(rows)>limit_count then jsonb_build_object('at',rows->(limit_count-1)->>'occurred_at','id',rows->(limit_count-1)->>'event_id') else null end,
  'coverage',jsonb_build_object('historical','Retained source histories only; historical authentication outcomes, membership/profile and client file transitions may be unavailable. Actor roles/correlation are unknown where not retained. No historical backfill.','future','Domain gaps are transactional. HTTP authentication outcomes are best effort and reflect endpoint acceptance, not proof of account existence or provider delivery.'));
exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format or numeric_value_out_of_range then return jsonb_build_object('status','invalid');
end $$;
revoke all on function northfield_private.activity_immutable(),northfield_private.capture_activity_gap(),northfield_private.capture_activity_role() from public,anon,authenticated,service_role;
revoke all on function public.founder_activity(text,jsonb) from public,anon,service_role;
grant execute on function public.founder_activity(text,jsonb) to authenticated;
do $$declare source text;begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 if position('''notification_inbox'')' in source)=0 then raise exception 'Inbox adapter prerequisite missing';end if;
 source:=replace(source,'''notification_inbox'')','''notification_inbox'',''founder_activity'')');
 source:=replace(source,'elsif p_operation=''notification_inbox'' then','elsif p_operation=''founder_activity'' then result:=public.founder_activity(p_args->>''p_action'',coalesce(p_args->''p_body'',''{}''::jsonb)); elsif p_operation=''notification_inbox'' then');execute source;
end $$;
commit;
