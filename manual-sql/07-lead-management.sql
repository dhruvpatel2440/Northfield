-- OWNER-RUN MIGRATION: Founder lead CRM. Run ONCE, after manual files 05/06 succeeded.
-- Target project: tgwcsdqpfmgvciyophmy. No hosted changes have been made by the agent.
-- Backfills metadata for existing project briefs; bookings remain in Meetings.
-- New private tables/RPCs/triggers; existing notes, memberships, projects and payments are preserved.
-- No emails, invitations, new client organisations, projects or payments are created by this migration.
-- Later reviewed conversion grants new contacts organisation owner access after email verification.
-- Existing contact roles stay unchanged. Projects start private; sharing is explicit in Projects.
-- Production MFA and existing organisation isolation remain required.
-- Stop on errors. Do not rerun blindly. All changes roll back if the transaction fails.
-- Manual SQL Editor execution does not register the version in Supabase migration history.
-- Canonical migration: frontend/supabase/migrations/20261215051037_lead_management.sql
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';
-- Private CRM for public project briefs. Booking requests remain in Meetings.
create table northfield_private.leads (
 id uuid primary key references northfield_private.intake_requests(id) on delete cascade,
 stage text not null default 'new' check(stage in ('new','contacted','qualified','accepted','converted','closed')),
 notes text not null default '', follow_up_date date, qualified_at timestamptz, accepted_at timestamptz, first_paid_at timestamptz,
 organization_id uuid references public.organizations(id), project_id uuid references public.space_projects(id),
 revision integer not null default 1 check(revision>0), updated_at timestamptz not null default now(),
 check(stage<>'converted' or (organization_id is not null and project_id is not null))
);
create index lead_follow_up on northfield_private.leads(stage,follow_up_date);
create index lead_org on northfield_private.leads(organization_id);
create unique index lead_project on northfield_private.leads(project_id) where project_id is not null;
create table northfield_private.lead_operations (
 actor_id uuid not null references auth.users(id), request_key uuid not null, lead_id uuid not null references northfield_private.leads(id) on delete cascade,
 input jsonb not null, result jsonb not null, created_at timestamptz not null default now(),primary key(actor_id,request_key)
);
create index lead_operations_lead on northfield_private.lead_operations(lead_id);
create table northfield_private.lead_history (
 id uuid primary key default gen_random_uuid(), lead_id uuid not null references northfield_private.leads(id) on delete cascade,
 actor_id uuid references auth.users(id), action text not null, details jsonb not null, created_at timestamptz not null default now()
);
create index lead_history_lead on northfield_private.lead_history(lead_id,created_at);
create index lead_history_actor on northfield_private.lead_history(actor_id);
alter table northfield_private.leads enable row level security;
alter table northfield_private.lead_operations enable row level security;
alter table northfield_private.lead_history enable row level security;
revoke all on northfield_private.leads,northfield_private.lead_operations,northfield_private.lead_history from public,anon,authenticated;
insert into northfield_private.leads(id,stage)
 select id,case when status='closed' then 'closed' when status in ('contacted','confirmed') then 'contacted' else 'new' end from northfield_private.intake_requests where kind='brief';
create function northfield_private.capture_lead() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.kind='brief' then insert into northfield_private.leads(id) values(new.id); end if;
 return new;
end $$;
revoke all on function northfield_private.capture_lead() from public,anon,authenticated;
create trigger capture_lead after insert on northfield_private.intake_requests for each row execute function northfield_private.capture_lead();

create function public.lead_workspace() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=(select auth.uid()) and u.email_confirmed_at is not null)
  or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok',
 'organizations',coalesce((select jsonb_agg(to_jsonb(o) order by o.name,o.id) from (select id,name from public.organizations) o),'[]'),
 'total',(select count(*) from northfield_private.leads),
 'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id) from (
  select l.*,i.payload,i.created_at,
   coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'details',h.details,'created_at',h.created_at) order by h.created_at desc,h.id) from northfield_private.lead_history h where h.lead_id=l.id),'[]') history
  from northfield_private.leads l join northfield_private.intake_requests i on i.id=l.id where i.kind='brief' order by i.created_at desc,i.id limit 200) r),'[]'));
end $$;
revoke all on function public.lead_workspace() from public,anon;
grant execute on function public.lead_workspace() to authenticated;

create function public.lead_action(p_action text,p_id uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); lead northfield_private.leads%rowtype; intake northfield_private.intake_requests%rowtype;
 prior northfield_private.lead_operations%rowtype; canonical jsonb; result jsonb; next_stage text; org uuid; contact jsonb; project jsonb; org_name text;
begin
 perform 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=actor and u.email_confirmed_at is not null for share of a;
 if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 if p_request_key is null or p_action is null or p_action not in ('update','convert') or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('lead:'||actor||':'||p_request_key,0));
 select * into lead from northfield_private.leads where id=p_id for update;
 if not found then return jsonb_build_object('status','missing'); end if;
 canonical:=jsonb_build_object('action',p_action,'id',p_id,'revision',p_revision,'body',p_body);
 select * into prior from northfield_private.lead_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; end if;return jsonb_build_object('status','conflict'); end if;
 if p_revision is distinct from lead.revision then return jsonb_build_object('status','stale'); end if;
 if p_action='update' then
  next_stage:=p_body->>'stage';
  if next_stage is null or next_stage not in ('new','contacted','qualified','accepted','converted','closed')
   or length(coalesce(p_body->>'notes',''))>5000 or length(coalesce(p_body->>'reason',''))>500
   or (coalesce(p_body->>'follow_up_date','')<>'' and p_body->>'follow_up_date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then return jsonb_build_object('status','invalid'); end if;
  if next_stage<>lead.stage and not (
   (lead.stage='new' and next_stage in ('contacted','closed')) or
   (lead.stage='contacted' and next_stage in ('qualified','closed')) or
   (lead.stage='qualified' and next_stage in ('accepted','closed')) or
   (lead.stage='accepted' and next_stage='closed') or
   (lead.stage='closed' and next_stage='contacted')
  ) then return jsonb_build_object('status','transition'); end if;
  if next_stage<>lead.stage and coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 then return jsonb_build_object('status','invalid'); end if;
  update northfield_private.leads set stage=next_stage,notes=coalesce(p_body->>'notes',''),follow_up_date=nullif(p_body->>'follow_up_date','')::date,
   qualified_at=case when next_stage='qualified' then coalesce(qualified_at,now()) else qualified_at end,
   accepted_at=case when next_stage='accepted' then coalesce(accepted_at,now()) else accepted_at end,
   revision=revision+1,updated_at=now() where id=lead.id;
 else
  if lead.stage<>'accepted' or lead.project_id is not null then return jsonb_build_object('status','transition'); end if;
  if coalesce(p_body->>'access_confirmed','')<>'true' or coalesce(length(trim(p_body->>'client_name')),0) not between 2 and 100
   or coalesce(length(trim(p_body->>'company')),0) not between 2 and 100
   or coalesce(length(trim(p_body->>'project_title')),0) not between 2 and 160
   or coalesce(length(p_body->>'scope'),0)>10000 or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500
   or (coalesce(p_body->>'due_date','')<>'' and p_body->>'due_date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') then return jsonb_build_object('status','invalid'); end if;
  -- Validate calendar date before any contact/project writes.
  perform nullif(p_body->>'due_date','')::date;
  select * into intake from northfield_private.intake_requests where id=lead.id and kind='brief';
  org:=nullif(p_body->>'organization','')::uuid;
  if org is not null then
   select name into org_name from public.organizations where id=org for share;
   if not found then return jsonb_build_object('status','missing'); end if;
  end if;
  -- Existing contacts retain their access role. No invitation or email is sent here.
  if org is null or not exists(select 1 from northfield_private.founder_clients where organization_id=org and email=lower(trim(intake.payload->>'email'))) then
   contact:=public.founder_action('create_client',org,null,null,jsonb_build_object('name',trim(p_body->>'client_name'),'email',lower(trim(intake.payload->>'email')),'phone','','company',trim(p_body->>'company'),'role','owner'),gen_random_uuid());
   if contact->>'status'<>'saved' then raise exception using errcode='P0001',message='lead_contact_conflict'; end if;
   org:=(contact->>'organization')::uuid;
  end if;
  project:=public.founder_action('create_project',org,null,null,jsonb_build_object('title',trim(p_body->>'project_title'),'scope',coalesce(p_body->>'scope',''),'due_date',coalesce(p_body->>'due_date',''),'published',false,'preview_url',''),gen_random_uuid());
  if project->>'status'<>'saved' then raise exception using errcode='P0001',message='lead_project_conflict'; end if;
  if coalesce(p_body->>'milestone','')<>'' then
   if length(trim(p_body->>'milestone')) not between 2 and 160 then raise exception using errcode='P0001',message='lead_milestone_invalid'; end if;
   result:=public.founder_action('add_milestone',org,(project->>'id')::uuid,1,jsonb_build_object('title',trim(p_body->>'milestone'),'due_date',''),gen_random_uuid());
   if result->>'status'<>'saved' then raise exception using errcode='P0001',message='lead_milestone_conflict'; end if;
  end if;
  update northfield_private.leads set stage='converted',organization_id=org,project_id=(project->>'id')::uuid,follow_up_date=null,revision=revision+1,updated_at=now() where id=lead.id;
 end if;
 insert into northfield_private.lead_history(lead_id,actor_id,action,details) values(lead.id,actor,p_action,
  jsonb_build_object('from_stage',lead.stage,'to_stage',case when p_action='convert' then 'converted' else next_stage end,'reason',left(coalesce(p_body->>'reason',''),500),'follow_up_date',p_body->>'follow_up_date'));
 select * into lead from northfield_private.leads where id=p_id;
 update northfield_private.intake_requests set status=case when lead.stage='new' then 'new' when lead.stage='closed' then 'closed' when lead.stage='converted' then 'confirmed' else 'contacted' end where id=lead.id and kind='brief';
 result:=jsonb_build_object('status','saved','id',lead.id,'revision',lead.revision,'organization',lead.organization_id,'project',lead.project_id);
 insert into northfield_private.lead_operations(actor_id,request_key,lead_id,input,result) values(actor,p_request_key,lead.id,canonical,result);
 insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key) values(actor,lead.organization_id,'lead_'||p_action,lead.id,p_request_key);
 return result;
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation then return jsonb_build_object('status','invalid');
 when sqlstate 'P0001' then return jsonb_build_object('status','conflict');
end $$;
revoke all on function public.lead_action(text,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.lead_action(text,uuid,integer,jsonb,uuid) to authenticated;

-- A proposal acceptance or conversion is not a payment. Record first actual verified project credit separately.
create function northfield_private.capture_lead_payment() returns trigger language plpgsql security definer set search_path='' as $$
declare matched uuid;
begin
 if new.kind='project' and new.status='verified' and old.status<>'verified'
  and exists(select 1 from northfield_private.billing_credits where invoice_id=new.id) then
  update northfield_private.leads l set first_paid_at=now(),revision=l.revision+1,updated_at=now()
   from northfield_private.billing_quotes q where q.id=new.quote_id and q.project_id=l.project_id and l.organization_id=new.organization_id and l.first_paid_at is null returning l.id into matched;
  if matched is not null then insert into northfield_private.lead_history(lead_id,actor_id,action,details) values(matched,(select auth.uid()),'first_payment_verified',jsonb_build_object('invoice_id',new.id)); end if;
 end if;
 return new;
end $$;
revoke all on function northfield_private.capture_lead_payment() from public,anon,authenticated;
create trigger lead_payment after update of status on northfield_private.billing_invoices for each row execute function northfield_private.capture_lead_payment();

do $$ declare source text; begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 if position('''website_action'')' in source)=0 then raise exception 'Website management adapter prerequisite missing'; end if;
 source:=replace(source,'''website_action'')','''website_action'',''lead_workspace'',''lead_action'')');
 source:=replace(source,'elsif p_operation=''website_workspace'' then','elsif p_operation=''lead_workspace'' then result:=public.lead_workspace(); elsif p_operation=''lead_action'' then result:=public.lead_action(p_args->>''p_action'',(p_args->>''p_id'')::uuid,(p_args->>''p_revision'')::integer,p_args->''p_body'',(p_args->>''p_request_key'')::uuid); elsif p_operation=''website_workspace'' then');execute source;
end $$;

commit;
select 'Lead management migration committed. Run file 08 to validate.' as result;
