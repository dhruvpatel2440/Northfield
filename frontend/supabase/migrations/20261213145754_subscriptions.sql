-- Manual care plans. No auto-debit or hosting-side effects.
create table northfield_private.subscription_plans (
 id text primary key, name text not null, monthly_paise integer not null check(monthly_paise>0), yearly_paise integer not null check(yearly_paise>0), version text not null, enabled boolean not null default true
);
insert into northfield_private.subscription_plans values ('starter','Starter',49900,499000,'care-v1',true),('growth','Growth',99900,999000,'care-v1',true),('premium','Premium',199900,1999000,'care-v1',true);
create table northfield_private.subscriptions (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 plan_id text not null references northfield_private.subscription_plans(id), plan_name text not null, interval_months integer not null check(interval_months in (1,12)),
 amount_paise integer not null check(amount_paise between 100 and 100000000), policy_version text not null,
 terms text not null, grace_days integer not null default 7 check(grace_days between 0 and 30),
 status text not null default 'pending' check(status in ('pending','active','grace','expired','cancelled')),
 accepted_at timestamptz, accepted_by uuid references auth.users(id), period_start timestamptz, period_end timestamptz, anchor_day integer check(anchor_day between 1 and 31),
 cancel_at_period_end boolean not null default false, revision integer not null default 1, last_checked_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check((period_start is null and period_end is null) or period_end>period_start)
);
create unique index one_care_plan_per_org on northfield_private.subscriptions(organization_id) where status<>'cancelled';
create index subscription_plan on northfield_private.subscriptions(plan_id);
create index subscription_acceptor on northfield_private.subscriptions(accepted_by);
create index subscription_due on northfield_private.subscriptions(status,period_end);
alter table northfield_private.billing_invoices add column subscription_id uuid references northfield_private.subscriptions(id);
create index billing_invoice_subscription on northfield_private.billing_invoices(subscription_id);
alter table northfield_private.billing_invoices drop constraint billing_invoices_kind_check, drop constraint billing_invoices_check1;
alter table northfield_private.billing_invoices add constraint billing_invoices_kind_check check(kind in ('market','project','subscription')),
 add constraint billing_invoices_shape_check check(
 (kind='market' and buyer_id is not null and organization_id is null and quote_id is null and subscription_id is null) or
 (kind='project' and buyer_id is null and organization_id is not null and quote_id is not null and subscription_id is null) or
 (kind='subscription' and buyer_id is null and organization_id is not null and quote_id is null and subscription_id is not null));
create table northfield_private.subscription_cycles (
 id uuid primary key default gen_random_uuid(), subscription_id uuid not null references northfield_private.subscriptions(id), invoice_id uuid not null unique references northfield_private.billing_invoices(id),
 base_key text not null, base_end timestamptz, generation integer not null, superseded boolean not null default false, fulfilled boolean not null default false,
 service_start timestamptz, service_end timestamptz, created_at timestamptz not null default now(), unique(subscription_id,base_key,generation)
);
create unique index subscription_open_cycle on northfield_private.subscription_cycles(subscription_id,base_key) where not superseded;
create table northfield_private.subscription_history (
 id uuid primary key default gen_random_uuid(), subscription_id uuid not null references northfield_private.subscriptions(id), actor_id uuid references auth.users(id), action text not null, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create index subscription_history_subscription on northfield_private.subscription_history(subscription_id,created_at);
create index subscription_history_actor on northfield_private.subscription_history(actor_id);
create table northfield_private.subscription_operations (
 request_key uuid primary key, actor_id uuid not null references auth.users(id), input jsonb not null, result jsonb not null, created_at timestamptz not null default now()
);
create index subscription_operations_actor on northfield_private.subscription_operations(actor_id);
create table northfield_private.subscription_job (
 singleton boolean primary key default true check(singleton), last_run timestamptz, last_success timestamptz, next_at timestamptz, status text not null default 'waiting', error_code text
);
insert into northfield_private.subscription_job(singleton) values(true);
alter table northfield_private.subscription_plans enable row level security;
alter table northfield_private.subscriptions enable row level security;
alter table northfield_private.subscription_cycles enable row level security;
alter table northfield_private.subscription_history enable row level security;
alter table northfield_private.subscription_operations enable row level security;
alter table northfield_private.subscription_job enable row level security;
revoke all on northfield_private.subscription_plans,northfield_private.subscriptions,northfield_private.subscription_cycles,northfield_private.subscription_history,northfield_private.subscription_operations,northfield_private.subscription_job from public,anon,authenticated;

create function northfield_private.subscription_end(p_start timestamptz,p_months integer,p_anchor integer) returns timestamptz language plpgsql immutable set search_path='' as $$
declare local_start timestamp:=p_start at time zone 'Asia/Kolkata'; target timestamp; day_count integer;
begin
 target:=date_trunc('month',local_start)+make_interval(months=>p_months);
 day_count:=extract(day from target+interval '1 month - 1 day');
 return ((target::date+(least(p_anchor,day_count)-1))+local_start::time) at time zone 'Asia/Kolkata';
end $$;
revoke all on function northfield_private.subscription_end(timestamptz,integer,integer) from public,anon,authenticated;

create function northfield_private.subscription_invoice(p_id uuid,p_reissue boolean default false) returns uuid language plpgsql security definer set search_path='' as $$
declare s northfield_private.subscriptions%rowtype; c northfield_private.subscription_cycles%rowtype; inv northfield_private.billing_invoices%rowtype; merchant northfield_private.billing_merchant%rowtype; base text; generation integer:=1; due timestamptz;
begin
 select * into s from northfield_private.subscriptions where id=p_id for update;
 if s.accepted_at is null or s.cancel_at_period_end or s.status='cancelled' then raise exception 'Subscription is not renewable'; end if;
 base:=coalesce(extract(epoch from s.period_end)::text,'initial');
 select * into c from northfield_private.subscription_cycles where subscription_id=s.id and base_key=base and not superseded for update;
 if found then
  select * into inv from northfield_private.billing_invoices where id=c.invoice_id for update;
  if c.fulfilled then return inv.id; end if;
  if not p_reissue or inv.status='submitted' or inv.expires_at>now() and inv.status in ('pending','rejected') then return inv.id; end if;
  if inv.status in ('verified','partially_refunded','refunded') then return inv.id; end if;
  update northfield_private.billing_invoices set status='expired' where id=inv.id;
  update northfield_private.subscription_cycles set superseded=true where id=c.id;
  generation:=c.generation+1;
 end if;
 select * into merchant from northfield_private.billing_merchant where enabled;
 if not found then raise exception 'Billing unavailable'; end if;
 due:=case when s.period_end is null or s.period_end+make_interval(days=>s.grace_days)<=now() then now()+interval '7 days' else s.period_end+make_interval(days=>s.grace_days) end;
 insert into northfield_private.billing_invoices(kind,organization_id,subscription_id,lines,amount_paise,merchant,expires_at)
 values('subscription',s.organization_id,s.id,jsonb_build_array(jsonb_build_object('title',s.plan_name||case when s.interval_months=1 then ' · monthly care' else ' · yearly care' end,'amount_paise',s.amount_paise,'terms',s.terms,'policy_version',s.policy_version)),s.amount_paise,to_jsonb(merchant),due) returning id into inv.id;
 insert into northfield_private.subscription_cycles(subscription_id,invoice_id,base_key,base_end,generation) values(s.id,inv.id,base,s.period_end,generation);
 insert into northfield_private.subscription_history(subscription_id,actor_id,action,details) values(s.id,(select auth.uid()),'invoice_created',jsonb_build_object('invoice_id',inv.id,'amount_paise',s.amount_paise));
 return inv.id;
end $$;
revoke all on function northfield_private.subscription_invoice(uuid,boolean) from public,anon,authenticated;

create function northfield_private.fulfill_subscription() returns trigger language plpgsql security definer set search_path='' as $$
declare s northfield_private.subscriptions%rowtype; c northfield_private.subscription_cycles%rowtype; start_time timestamptz; end_time timestamptz; anchor integer;
begin
 if new.kind<>'subscription' or new.status<>'verified' or old.status='verified' then return new; end if;
 select * into s from northfield_private.subscriptions where id=new.subscription_id for update;
 select * into c from northfield_private.subscription_cycles where invoice_id=new.id for update;
 if not found or c.superseded or c.fulfilled or s.accepted_at is null or s.cancel_at_period_end or s.status='cancelled' or s.period_end is distinct from c.base_end or new.amount_paise<>s.amount_paise
  or new.organization_id<>s.organization_id or not exists(select 1 from northfield_private.billing_fulfillments where invoice_id=new.id) then raise exception 'Subscription term changed; reconcile the current invoice'; end if;
 start_time:=case when s.period_end is null or s.period_end+make_interval(days=>s.grace_days)<=now() then now() else s.period_end end;
 anchor:=case when s.period_end is null or s.period_end+make_interval(days=>s.grace_days)<=now() then extract(day from start_time at time zone 'Asia/Kolkata')::integer else s.anchor_day end;
 end_time:=northfield_private.subscription_end(start_time,s.interval_months,anchor);
 update northfield_private.subscription_cycles set fulfilled=true,service_start=start_time,service_end=end_time where id=c.id;
 update northfield_private.subscriptions set status='active',period_start=start_time,period_end=end_time,anchor_day=anchor,revision=revision+1,updated_at=now() where id=s.id;
 insert into northfield_private.subscription_history(subscription_id,actor_id,action,details) values(s.id,(select auth.uid()),'payment_activated',jsonb_build_object('invoice_id',new.id,'service_start',start_time,'service_end',end_time));
 return new;
end $$;
revoke all on function northfield_private.fulfill_subscription() from public,anon,authenticated;
create trigger fulfill_subscription before update of status on northfield_private.billing_invoices for each row execute function northfield_private.fulfill_subscription();

create function public.subscription_workspace(p_founder boolean default false,p_org uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from auth.users where id=(select auth.uid()) and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
 if p_founder and (not exists(select 1 from public.founder_admins where user_id=(select auth.uid())) or not northfield_private.founder_mfa_satisfied()) then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok','plans',(select jsonb_agg(to_jsonb(p) order by monthly_paise) from northfield_private.subscription_plans p where enabled),
 'organizations',coalesce((select jsonb_agg(to_jsonb(o)) from public.organizations o where (p_org is null or o.id=p_org) and (p_founder or exists(select 1 from public.memberships m where m.organization_id=o.id and m.user_id=(select auth.uid()) and m.role='owner'))),'[]'),
 'rows',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (select s.*,
 coalesce((select jsonb_agg(jsonb_build_object('invoice_id',c.invoice_id,'number',i.number,'status',i.status,'amount_paise',i.amount_paise,'expires_at',i.expires_at,'fulfilled',c.fulfilled,'superseded',c.superseded,'service_start',c.service_start,'service_end',c.service_end) order by c.created_at desc) from northfield_private.subscription_cycles c join northfield_private.billing_invoices i on i.id=c.invoice_id where c.subscription_id=s.id),'[]') invoices,
 coalesce((select jsonb_agg(jsonb_build_object('action',h.action,'details',h.details,'created_at',h.created_at) order by h.created_at desc) from northfield_private.subscription_history h where h.subscription_id=s.id),'[]') history
 from northfield_private.subscriptions s where (p_org is null or s.organization_id=p_org) and (p_founder or exists(select 1 from public.memberships m where m.organization_id=s.organization_id and m.user_id=(select auth.uid()) and m.role='owner')) order by s.created_at desc limit 100) r),'[]'),
 'job',case when p_founder then (select to_jsonb(j) from northfield_private.subscription_job j) else null end);
end $$;
revoke all on function public.subscription_workspace(boolean,uuid) from public,anon;
grant execute on function public.subscription_workspace(boolean,uuid) to authenticated;

create function public.subscription_action(p_action text,p_id uuid,p_org uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); admin boolean; s northfield_private.subscriptions%rowtype; plan northfield_private.subscription_plans%rowtype; prior northfield_private.subscription_operations%rowtype; input jsonb; result jsonb; inv uuid;
begin
 if actor is null or p_request_key is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','denied'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-subscription-billing',0));
 perform 1 from public.founder_admins where user_id=actor for share;
 admin:=found and northfield_private.founder_mfa_satisfied();
 if p_action='create' then
  if not admin then return jsonb_build_object('status','denied'); end if;
  if not exists(select 1 from public.organizations where id=p_org) then return jsonb_build_object('status','missing'); end if;
 else
  select * into s from northfield_private.subscriptions where id=p_id for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  if not admin then perform 1 from public.memberships where organization_id=s.organization_id and user_id=actor and role='owner' for share; if not found then return jsonb_build_object('status','denied'); end if; end if;
 end if;
 input:=jsonb_build_object('action',p_action,'id',p_id,'org',p_org,'revision',p_revision,'body',p_body);
 select * into prior from northfield_private.subscription_operations where request_key=p_request_key;
 if found then if prior.actor_id=actor and prior.input=input then return prior.result; end if; return jsonb_build_object('status','conflict'); end if;
 if p_action='create' then
  if exists(select 1 from northfield_private.subscriptions where organization_id=p_org and status<>'cancelled') then return jsonb_build_object('status','conflict'); end if;
  select * into plan from northfield_private.subscription_plans where id=p_body->>'plan' and enabled;
  if not found or coalesce((p_body->>'interval_months')::integer,0) not in (1,12) or coalesce(p_body->>'confirmed','')<>'true' then return jsonb_build_object('status','invalid'); end if;
  insert into northfield_private.subscriptions(organization_id,plan_id,plan_name,interval_months,amount_paise,policy_version,terms)
  values(p_org,plan.id,plan.name,(p_body->>'interval_months')::integer,case when p_body->>'interval_months'='1' then plan.monthly_paise else plan.yearly_paise end,plan.version,
  'Manual renewal only; no automatic debit. Renewal invoice and reminder 7 days before paid-through date, with further reminders 3 days before and when due. Seven-day grace period. Early renewals extend the paid-through date; payments within grace maintain continuity; later renewals start on approval. Monthly/yearly periods preserve the billing day where possible in India time. Cancellation takes effect at the paid-through date. Website setup is quoted separately. Plan expiry does not automatically take a website offline. Refunds require independent reconciliation and do not automatically alter a paid care term.') returning * into s;
 else
  if s.revision is distinct from p_revision then return jsonb_build_object('status','stale'); end if;
  if coalesce(p_body->>'confirmed','')<>'true' then return jsonb_build_object('status','invalid'); end if;
  if p_action='accept' then
   -- Consent belongs to a current organisation owner, even if the actor is a founder.
   if not exists(select 1 from public.memberships where organization_id=s.organization_id and user_id=actor and role='owner') or s.accepted_at is not null or s.status<>'pending' then return jsonb_build_object('status','denied'); end if;
   update northfield_private.subscriptions set accepted_at=now(),accepted_by=actor where id=s.id;
   inv:=northfield_private.subscription_invoice(s.id);
  elsif p_action='renew' then
   if s.accepted_at is null or s.status='cancelled' or s.cancel_at_period_end then return jsonb_build_object('status','conflict'); end if;
   -- Only one upcoming term: renewing is available within 7 days of the paid-through date.
   if s.period_end>now()+interval '7 days' then return jsonb_build_object('status','early'); end if;
   inv:=northfield_private.subscription_invoice(s.id,true);
  elsif p_action='cancel' then
   if s.status='cancelled' or exists(select 1 from northfield_private.subscription_cycles c join northfield_private.billing_invoices i on i.id=c.invoice_id where c.subscription_id=s.id and not c.superseded and not c.fulfilled and i.status='submitted') then return jsonb_build_object('status','conflict'); end if;
   update northfield_private.subscriptions set cancel_at_period_end=true,status=case when period_end is null or period_end<=now() then 'cancelled' else status end where id=s.id;
   update northfield_private.billing_invoices set status='expired',expires_at=least(expires_at,now()) where subscription_id=s.id and status in ('pending','rejected');
  elsif p_action='resume' then
   if not s.cancel_at_period_end or s.period_end<=now() or s.period_end is null or s.status='cancelled' then return jsonb_build_object('status','conflict'); end if;
   update northfield_private.subscriptions set cancel_at_period_end=false where id=s.id;
  else return jsonb_build_object('status','invalid'); end if;
  update northfield_private.subscriptions set revision=revision+1,updated_at=now() where id=s.id returning * into s;
 end if;
 insert into northfield_private.subscription_history(subscription_id,actor_id,action,details) values(s.id,actor,p_action,jsonb_build_object('invoice_id',inv,'period_end',s.period_end,'cancel_at_period_end',s.cancel_at_period_end));
 result:=jsonb_build_object('status','saved','id',s.id,'revision',s.revision,'invoice',inv);
 insert into northfield_private.subscription_operations(request_key,actor_id,input,result) values(p_request_key,actor,input,result);
 return result;
exception when invalid_text_representation then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) to authenticated;

-- Extend billing owners/notifications for care invoices; retain existing transaction boundaries.
do $$ declare source text; begin
 source:=pg_get_functiondef('public.billing_action(text,uuid,uuid,jsonb,uuid)'::regprocedure);
 source:=replace(source,'  if actor is null','  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(''northfield-subscription-billing'',0));' || chr(10) || '  if actor is null'); execute source;
 source:=pg_get_functiondef('northfield_private.enqueue_billing_notification(uuid,text,uuid)'::regprocedure);
 source:=replace(source,'inv.kind=''project''','inv.kind in (''project'',''subscription'')');execute source;
 source:=pg_get_functiondef('northfield_private.notification_eligible(uuid)'::regprocedure);
 source:=replace(source,'i.kind=''project''','i.kind in (''project'',''subscription'')');execute source;
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 source:=replace(source,'''meeting_action'')','''meeting_action'',''subscription_workspace'',''subscription_action'')');
 source:=replace(source,'elsif p_operation=''meeting_workspace'' then','elsif p_operation=''subscription_workspace'' then result:=public.subscription_workspace(true,(p_args->>''p_org'')::uuid); elsif p_operation=''subscription_action'' then result:=public.subscription_action(p_args->>''p_action'',(p_args->>''p_id'')::uuid,(p_args->>''p_org'')::uuid,(p_args->>''p_revision'')::integer,p_args->''p_body'',(p_args->>''p_request_key'')::uuid); elsif p_operation=''meeting_workspace'' then');execute source;
end $$;

alter table northfield_private.notification_events add column subscription_id uuid references northfield_private.subscriptions(id);
create index notification_event_subscription on northfield_private.notification_events(subscription_id);
alter table northfield_private.notification_events drop constraint notification_events_kind_check;
alter table northfield_private.notification_events add constraint notification_events_kind_check check(kind in ('project_update','feedback','approval','deliverable','booking_request','booking_receipt','meeting_confirmation','meeting_rescheduled','meeting_cancelled','meeting_change_request','invoice_issued','payment_submitted','payment_approved','payment_rejected','template_purchase','subscription_reminder','subscription_grace','subscription_expired'));
create function northfield_private.subscription_notice(p_id uuid,p_invoice uuid,p_stage text) returns void language plpgsql security definer set search_path='' as $$
declare s northfield_private.subscriptions%rowtype; i northfield_private.billing_invoices%rowtype; c northfield_private.subscription_cycles%rowtype; eid uuid; kind text;
begin
 select * into s from northfield_private.subscriptions where id=p_id;
 select * into i from northfield_private.billing_invoices where id=p_invoice;
 select * into c from northfield_private.subscription_cycles where invoice_id=p_invoice;
 kind:=case when p_stage='expired' then 'subscription_expired' when p_stage='grace' then 'subscription_grace' else 'subscription_reminder' end;
 insert into northfield_private.notification_events(event_key,kind,organization_id,record_id,project_title,revision,invoice_id,subscription_id,details)
 values('care:'||s.id||':'||extract(epoch from s.period_end)::text||':'||p_stage,kind,s.organization_id,c.id,s.plan_name||' care plan',1,i.id,s.id,
 jsonb_build_object('invoice_id',i.id,'number',i.number,'kind',i.kind,'amount_paise',i.amount_paise,'currency',i.currency,'expires_at',i.expires_at,'items',jsonb_build_array(s.plan_name||' care plan'),
 'subscription',jsonb_build_object('plan_name',s.plan_name,'period_end',s.period_end,'grace_end',s.period_end+make_interval(days=>s.grace_days),'stage',p_stage)))
 on conflict(event_key) do nothing returning id into eid;
 if eid is null then return; end if;
 insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
 select eid,u.id,lower(u.email) from public.memberships m join auth.users u on u.id=m.user_id where m.organization_id=s.organization_id and m.role='owner' and u.email_confirmed_at is not null and u.email is not null on conflict do nothing;
end $$;
revoke all on function northfield_private.subscription_notice(uuid,uuid,text) from public,anon,authenticated;
create function public.subscription_service() returns jsonb language plpgsql security definer set search_path='' as $$
declare s northfield_private.subscriptions%rowtype; inv uuid; next_status text; stage text; processed integer:=0;
begin
 if current_setting('role',true)<>'service_role' then return jsonb_build_object('status','denied'); end if;
 if not pg_catalog.pg_try_advisory_xact_lock(pg_catalog.hashtextextended('northfield-subscription-billing',0)) then return jsonb_build_object('status','busy'); end if;
 update northfield_private.subscription_job set last_run=now(),status='running',error_code=null;
 for s in select * from northfield_private.subscriptions where accepted_at is not null and period_end is not null and status<>'cancelled' order by last_checked_at nulls first,id for update limit 100 loop
  processed:=processed+1;
  update northfield_private.subscriptions set last_checked_at=now() where id=s.id;
  next_status:=case when s.cancel_at_period_end and s.period_end<=now() then 'cancelled' when s.period_end+make_interval(days=>s.grace_days)<=now() then 'expired' when s.period_end<=now() then 'grace' else 'active' end;
  if s.status<>next_status then
   update northfield_private.subscriptions set status=next_status,revision=revision+1,updated_at=now() where id=s.id;
   insert into northfield_private.subscription_history(subscription_id,action,details) values(s.id,next_status,jsonb_build_object('period_end',s.period_end));
  end if;
  if s.cancel_at_period_end or s.period_end>now()+interval '7 days' then continue; end if;
  inv:=northfield_private.subscription_invoice(s.id);
  stage:=case when next_status='expired' then 'expired' when next_status='grace' then 'grace' when s.period_end<=now()+interval '3 days' then 'due_3' else 'due_7' end;
  perform northfield_private.subscription_notice(s.id,inv,stage);
  update northfield_private.billing_invoices set status='expired' where id=inv and expires_at<=now() and status in ('pending','rejected');
 end loop;
 update northfield_private.subscription_job set last_success=now(),next_at=now()+interval '1 minute',status='ok',error_code=null;
 return jsonb_build_object('status','ok','processed',processed);
exception when others then
 update northfield_private.subscription_job set last_run=now(),next_at=now()+interval '1 minute',status='failed',error_code='lifecycle_failed';
 return jsonb_build_object('status','failed');
end $$;
revoke all on function public.subscription_service() from public,anon,authenticated;
grant execute on function public.subscription_service() to service_role;

alter function northfield_private.notification_eligible(uuid) rename to billing_notification_eligible;
create function northfield_private.notification_eligible(p_outbox uuid) returns boolean language sql stable security definer set search_path='' as $$
 select northfield_private.billing_notification_eligible(p_outbox) or exists(
 select 1 from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id
 join northfield_private.subscriptions s on s.id=e.subscription_id join northfield_private.subscription_cycles c on c.id=e.record_id
 join auth.users u on u.id=o.recipient_id
 where o.id=p_outbox and u.email_confirmed_at is not null and lower(u.email)=o.recipient_email and not s.cancel_at_period_end and not c.superseded and not c.fulfilled
 and exists(select 1 from public.memberships m where m.user_id=u.id and m.organization_id=s.organization_id and m.role='owner')
 and (e.details->'subscription'->>'period_end')::timestamptz=s.period_end
 and case when e.kind='subscription_reminder' then s.status='active' and s.period_end>now() and case when e.details->'subscription'->>'stage'='due_7' then s.period_end>now()+interval '3 days' else s.period_end<=now()+interval '3 days' end
 when e.kind='subscription_grace' then s.status='grace' and s.period_end<=now() and s.period_end+make_interval(days=>s.grace_days)>now()
 when e.kind='subscription_expired' then s.status='expired' and s.period_end+make_interval(days=>s.grace_days)<=now() else false end)
$$;
revoke all on function northfield_private.notification_eligible(uuid) from public,anon,authenticated;
do $$ declare source text; begin
 source:=pg_get_functiondef('public.notification_service(text,jsonb)'::regprocedure);
 source:=replace(source,'''billing'',case when e.invoice_id is not null then e.details else null end,','''billing'',case when e.invoice_id is not null then e.details else null end,''subscription'',e.details->''subscription'',');execute source;
end $$;
