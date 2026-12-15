-- OWNER RUN ONCE after successful lead files 07/08. Adds private design workflow, file-history protection and notification kinds.
-- No existing rows, memberships, prices or merchant settings are changed. No messages are sent by this migration.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
-- Versioned custom design, using existing project storage and independently reconciled billing.
create table northfield_private.design_requests (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 project_id uuid not null, actor_id uuid not null references auth.users(id), title text not null check(length(title) between 3 and 160),
 brief text not null check(length(brief) between 20 and 10000), deadline date not null,
 status text not null default 'requested' check(status in ('requested','scope_confirmed','awaiting_payment','in_progress','awaiting_review','revision_requested','approved','delivered','closed','cancelled')),
 revision integer not null default 1 check(revision>0), scope_version integer not null default 0, draft_version integer not null default 0,
 scope text not null default '', terms text not null default '', amount_paise integer not null default 0 check(amount_paise=0 or amount_paise between 100 and 100000000),
 included_revisions integer not null default 0 check(included_revisions between 0 and 30), used_revisions integer not null default 0 check(used_revisions>=0),
 accepted_by uuid references auth.users(id), accepted_at timestamptz, approved_by uuid references auth.users(id), approved_at timestamptz,
 invoice_id uuid references northfield_private.billing_invoices(id), final_file_id uuid references northfield_private.project_files(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 foreign key(project_id,organization_id) references public.space_projects(id,organization_id)
);
create index design_org on northfield_private.design_requests(organization_id,created_at desc,id);
create index design_project on northfield_private.design_requests(project_id);
create index design_actor on northfield_private.design_requests(actor_id,created_at);
create table northfield_private.design_history (
 id uuid primary key default gen_random_uuid(), request_id uuid not null references northfield_private.design_requests(id),
 actor_id uuid not null references auth.users(id), action text not null, body text not null default '',
 scope_version integer not null, draft_version integer not null, file_id uuid references northfield_private.project_files(id),
 snapshot jsonb not null default '{}', created_at timestamptz not null default now()
);
create index design_history_request on northfield_private.design_history(request_id,created_at,id);
create index design_history_file on northfield_private.design_history(file_id);
create table northfield_private.design_operations (
 actor_id uuid not null references auth.users(id), request_key uuid not null, input jsonb not null, result jsonb not null,
 created_at timestamptz not null default now(), primary key(actor_id,request_key)
);
alter table northfield_private.design_requests enable row level security;
alter table northfield_private.design_history enable row level security;
alter table northfield_private.design_operations enable row level security;
revoke all on northfield_private.design_requests,northfield_private.design_history,northfield_private.design_operations from public,anon,authenticated;

create function public.design_workspace(p_org uuid default null,p_founder boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=(select auth.uid());
begin
 if p_founder is null then return jsonb_build_object('status','denied'); end if;
 if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
 if p_founder then
  if not exists(select 1 from public.founder_admins where user_id=actor) or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 elsif not exists(select 1 from public.memberships where user_id=actor and organization_id=p_org) then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok','owner',exists(select 1 from public.memberships where user_id=actor and organization_id=p_org and role='owner'),
 'organizations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id) from public.organizations where p_founder or id=p_org),'[]'),
 'projects',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'organization_id',organization_id,'published',published) order by title,id) from public.space_projects where (p_org is null or organization_id=p_org) and (p_founder or (organization_id=p_org and published))),'[]'),
 'total',(select count(*) from northfield_private.design_requests d join public.space_projects p on p.id=d.project_id where (p_org is null or d.organization_id=p_org) and (p_founder or (d.organization_id=p_org and p.published))),
 'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id) from (
  select d.*,i.status invoice_status,
   coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'action',h.action,'body',h.body,'scope_version',h.scope_version,'draft_version',h.draft_version,'file_id',h.file_id,'snapshot',h.snapshot,'created_at',h.created_at) order by h.created_at,h.id) from northfield_private.design_history h where h.request_id=d.id),'[]') history
  from northfield_private.design_requests d join public.space_projects p on p.id=d.project_id left join northfield_private.billing_invoices i on i.id=d.invoice_id
  where (p_org is null or d.organization_id=p_org) and (p_founder or (d.organization_id=p_org and p.published)) order by d.created_at desc,d.id limit 100) r),'[]'));
end $$;
revoke all on function public.design_workspace(uuid,boolean) from public,anon;
grant execute on function public.design_workspace(uuid,boolean) to authenticated;

create function public.design_action(p_action text,p_org uuid,p_body jsonb,p_request_key uuid,p_founder boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); owner_access boolean:=false; d northfield_private.design_requests%rowtype;
 project public.space_projects%rowtype; prior northfield_private.design_operations%rowtype;
 canonical jsonb:=jsonb_build_object('action',p_action,'org',p_org,'body',p_body,'founder',p_founder);
 result jsonb; history_id uuid; quote_id uuid; bill jsonb; linked_file uuid; snapshot jsonb:='{}'; body text:=coalesce(p_body->>'body','');
begin
 if p_founder is null then return jsonb_build_object('status','denied'); end if;
 if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
 if p_founder then
  perform 1 from public.founder_admins where user_id=actor for share;
  if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 else
  perform 1 from public.memberships where user_id=actor and organization_id=p_org for share;
  if not found then return jsonb_build_object('status','denied'); end if;
  owner_access:=exists(select 1 from public.memberships where user_id=actor and organization_id=p_org and role='owner');
 end if;
 if p_request_key is null or jsonb_typeof(p_body) is distinct from 'object' or p_action is null or p_action not in ('request','quote','accept','start','draft','revise','approve','deliver','close','cancel') then return jsonb_build_object('status','invalid'); end if;
 if (p_action in ('quote','start','draft','deliver','close') and not p_founder) or (p_action in ('accept','revise','approve') and (p_founder or not owner_access)) then return jsonb_build_object('status','denied'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('design:'||actor||':'||p_request_key,0));
 select * into prior from northfield_private.design_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; end if; return jsonb_build_object('status','conflict'); end if;
 if p_action='request' then
  select * into project from public.space_projects where id=(p_body->>'project')::uuid and organization_id=p_org and published for share;
  if not found then return jsonb_build_object('status','missing'); end if;
  if coalesce(length(trim(p_body->>'title')),0) not between 3 and 160 or coalesce(length(trim(p_body->>'brief')),0) not between 20 and 10000 or coalesce(p_body->>'deadline','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('design-rate:'||actor,0));
  if (select count(*) from northfield_private.design_requests where actor_id=actor and created_at>now()-interval '1 minute')>=5 then return jsonb_build_object('status','limited'); end if;
  insert into northfield_private.design_requests(organization_id,project_id,actor_id,title,brief,deadline) values(p_org,project.id,actor,trim(p_body->>'title'),trim(p_body->>'brief'),(p_body->>'deadline')::date) returning * into d;
 else
  select * into d from northfield_private.design_requests where id=(p_body->>'id')::uuid and organization_id=p_org for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  select * into project from public.space_projects where id=d.project_id and organization_id=p_org for share;
  if not found or (not p_founder and not project.published) then return jsonb_build_object('status','missing'); end if;
  if d.revision is distinct from (p_body->>'revision')::integer then return jsonb_build_object('status','stale'); end if;
  if d.status in ('closed','cancelled') then return jsonb_build_object('status','transition'); end if;
  if p_action='quote' then
   if d.status not in ('requested','scope_confirmed','in_progress','revision_requested','awaiting_review') then return jsonb_build_object('status','transition'); end if;
   if coalesce(length(trim(p_body->>'scope')),0) not between 20 and 10000 or coalesce(length(trim(p_body->>'terms')),0) not between 20 and 4000
    or (p_body->>'amount_paise') is null or ((p_body->>'amount_paise')::integer<>0 and (p_body->>'amount_paise')::integer not between 100 and 100000000)
    or (p_body->>'revisions') is null or (p_body->>'revisions')::integer not between 0 and 30 or coalesce(p_body->>'deadline','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return jsonb_build_object('status','invalid'); end if;
   update northfield_private.design_requests set scope=trim(p_body->>'scope'),terms=trim(p_body->>'terms'),amount_paise=(p_body->>'amount_paise')::integer,
    included_revisions=(p_body->>'revisions')::integer,used_revisions=0,deadline=(p_body->>'deadline')::date,scope_version=scope_version+1,
    status='scope_confirmed',accepted_at=null,accepted_by=null,approved_at=null,approved_by=null,invoice_id=null where id=d.id;
  elsif p_action='accept' then
   if d.status<>'scope_confirmed' or coalesce(p_body->>'confirmed','')<>'true' then return jsonb_build_object('status','transition'); end if;
   if d.amount_paise>0 then
    if not project.published then return jsonb_build_object('status','missing'); end if;
    insert into northfield_private.billing_quotes(organization_id,project_id,revision,description,amount_paise,terms)
     values(p_org,d.project_id,project.revision,left(d.title||' · design scope '||d.scope_version,1000),d.amount_paise,left(d.terms,4000)) returning id into quote_id;
    bill:=public.billing_action('accept_quote',null,p_org,jsonb_build_object('quote_id',quote_id,'confirmed',true),gen_random_uuid());
    if bill->>'status'<>'saved' then raise exception using errcode='P0001',message='design_billing_unavailable'; end if;
   end if;
   update northfield_private.design_requests set accepted_by=actor,accepted_at=now(),invoice_id=(bill->>'id')::uuid,status=case when amount_paise=0 then 'in_progress' else 'awaiting_payment' end where id=d.id;
  elsif p_action='start' then
   if d.status<>'awaiting_payment' then return jsonb_build_object('status','transition'); end if;
   perform 1 from northfield_private.billing_invoices i where i.id=d.invoice_id and i.organization_id=p_org and i.status='verified' and i.refunded_paise=0 and exists(select 1 from northfield_private.billing_credits c where c.invoice_id=i.id) for share of i;
   if not found then return jsonb_build_object('status','payment'); end if;
   update northfield_private.design_requests set status='in_progress' where id=d.id;
  elsif p_action in ('draft','deliver') then
   if (p_action='draft' and d.status not in ('in_progress','revision_requested')) or (p_action='deliver' and d.status<>'approved') then return jsonb_build_object('status','transition'); end if;
   if length(trim(body)) not between 5 and 4000 then return jsonb_build_object('status','invalid'); end if;
   linked_file:=(p_body->>'file')::uuid;
   perform 1 from northfield_private.project_files where id=linked_file and project_id=d.project_id and organization_id=p_org and kind='deliverable' and state='ready' and published for share;
   if not found or not project.published then return jsonb_build_object('status','missing'); end if;
   update northfield_private.design_requests set status=case when p_action='draft' then 'awaiting_review' else 'delivered' end,
    draft_version=draft_version+case when p_action='draft' then 1 else 0 end,
    final_file_id=case when p_action='deliver' then linked_file else final_file_id end,
    approved_by=case when p_action='draft' then null else approved_by end,approved_at=case when p_action='draft' then null else approved_at end where id=d.id;
  elsif p_action in ('revise','approve') then
   if d.status<>'awaiting_review' then return jsonb_build_object('status','transition'); end if;
   if d.draft_version is distinct from (p_body->>'version')::integer then return jsonb_build_object('status','stale'); end if;
   if p_action='revise' then
    if length(trim(body)) not between 5 and 4000 then return jsonb_build_object('status','invalid'); end if;
    if d.used_revisions>=d.included_revisions then return jsonb_build_object('status','allowance'); end if;
    update northfield_private.design_requests set status='revision_requested',used_revisions=used_revisions+1 where id=d.id;
   else
    if coalesce(p_body->>'confirmed','')<>'true' then return jsonb_build_object('status','invalid'); end if;
    update northfield_private.design_requests set status='approved',approved_by=actor,approved_at=now() where id=d.id;
   end if;
  elsif p_action='close' then
   if d.status<>'delivered' then return jsonb_build_object('status','transition'); end if;
   update northfield_private.design_requests set status='closed' where id=d.id;
  elsif p_action='cancel' then
   if (not p_founder and not owner_access) then return jsonb_build_object('status','denied'); end if;
   if d.status in ('approved','delivered') then return jsonb_build_object('status','transition'); end if;
   if coalesce(p_body->>'confirmed','')<>'true' or length(trim(body)) not between 5 and 4000 then return jsonb_build_object('status','invalid'); end if;
   update northfield_private.design_requests set status='cancelled' where id=d.id;
  end if;
  update northfield_private.design_requests set revision=revision+1,updated_at=now() where id=d.id returning * into d;
 end if;
 -- Retain every agreed offer, acceptance, draft, review and cancellation without private asset paths.
 snapshot:=jsonb_build_object('scope',d.scope,'terms',d.terms,'amount_paise',d.amount_paise,'included_revisions',d.included_revisions,'deadline',d.deadline,'invoice_id',d.invoice_id,'status',d.status);
 insert into northfield_private.design_history(request_id,actor_id,action,body,scope_version,draft_version,file_id,snapshot)
  values(d.id,actor,p_action,body,d.scope_version,d.draft_version,linked_file,snapshot) returning id into history_id;
 perform northfield_private.enqueue_design_notification(d.id,history_id,p_action,actor,p_founder);
 result:=jsonb_build_object('status','saved','id',d.id,'revision',d.revision,'invoice_id',d.invoice_id);
 insert into northfield_private.design_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
 insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key) values(actor,p_org,'design_'||p_action,d.id,p_request_key);
 return result;
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('status','invalid');
 when sqlstate 'P0001' then return jsonb_build_object('status','payment');
end $$;
revoke all on function public.design_action(text,uuid,jsonb,uuid,boolean) from public,anon;
grant execute on function public.design_action(text,uuid,jsonb,uuid,boolean) to authenticated;

-- Bound design versions remain reproducible. Supersede with a new file rather than editing/removing history.
create function northfield_private.preserve_design_file() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from northfield_private.design_history where file_id=old.id) and (new.state is distinct from old.state or new.published is distinct from old.published or new.path is distinct from old.path or new.sha256 is distinct from old.sha256) then
  raise exception using errcode='23514',message='This file belongs to design version history. Upload a new version instead.';
 end if;
 return new;
end $$;
revoke all on function northfield_private.preserve_design_file() from public,anon,authenticated;
create trigger preserve_design_file before update on northfield_private.project_files for each row execute function northfield_private.preserve_design_file();

alter table northfield_private.notification_events drop constraint notification_events_kind_check;
alter table northfield_private.notification_events add constraint notification_events_kind_check check(kind in ('project_update','feedback','approval','deliverable','booking_request','booking_receipt','meeting_confirmation','meeting_rescheduled','meeting_cancelled','meeting_change_request','invoice_issued','payment_submitted','payment_approved','payment_rejected','template_purchase','subscription_reminder','subscription_grace','subscription_expired','design_client','design_founder'));
create function northfield_private.enqueue_design_notification(p_request uuid,p_history uuid,p_action text,p_actor uuid,p_founder boolean) returns void language plpgsql security definer set search_path='' as $$
declare d northfield_private.design_requests%rowtype; event_id uuid;
begin
 select * into d from northfield_private.design_requests where id=p_request;
 insert into northfield_private.notification_events(event_key,kind,project_id,organization_id,record_id,actor_id,project_title,revision)
  values('design:'||p_history,case when p_founder then 'design_client' else 'design_founder' end,d.project_id,d.organization_id,p_history,p_actor,d.title,d.revision) returning id into event_id;
 insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
  select event_id,u.id,lower(u.email) from auth.users u where u.email_confirmed_at is not null and u.email is not null and u.id<>p_actor
  and case when p_founder then exists(select 1 from public.memberships m where m.user_id=u.id and m.organization_id=d.organization_id) else exists(select 1 from public.founder_admins a where a.user_id=u.id) end on conflict do nothing;
end $$;
revoke all on function northfield_private.enqueue_design_notification(uuid,uuid,text,uuid,boolean) from public,anon,authenticated;
alter function northfield_private.notification_eligible(uuid) rename to pre_design_notification_eligible;
create function northfield_private.notification_eligible(p_outbox uuid) returns boolean language sql stable security definer set search_path='' as $$
 select northfield_private.pre_design_notification_eligible(p_outbox) or exists(
  select 1 from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id
  join auth.users u on u.id=o.recipient_id join public.space_projects p on p.id=e.project_id
  where o.id=p_outbox and e.kind in ('design_client','design_founder') and u.email_confirmed_at is not null and lower(u.email)=o.recipient_email
  and case when e.kind='design_founder' then exists(select 1 from public.founder_admins where user_id=u.id)
   else p.published and exists(select 1 from public.memberships where organization_id=e.organization_id and user_id=u.id) end)
$$;
revoke all on function northfield_private.notification_eligible(uuid) from public,anon,authenticated;

do $$ declare source text; begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 if position('''lead_action'')' in source)=0 then raise exception 'Lead management adapter prerequisite missing'; end if;
 source:=replace(source,'''lead_action'')','''lead_action'',''design_workspace'',''design_action'')');
 source:=replace(source,'elsif p_operation=''lead_workspace'' then','elsif p_operation=''design_workspace'' then result:=public.design_workspace((p_args->>''p_org'')::uuid,true); elsif p_operation=''design_action'' then result:=public.design_action(p_args->>''p_action'',(p_args->>''p_org'')::uuid,p_args->''p_body'',(p_args->>''p_request_key'')::uuid,true); elsif p_operation=''lead_workspace'' then');
 execute source;
end $$;

commit;
