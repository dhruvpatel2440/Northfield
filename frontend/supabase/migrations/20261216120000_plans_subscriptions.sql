begin;
-- Owner approved 16 Dec 2026: existing rates/features, calendar month/year, no overlap/proration,
-- new paid care capabilities close at paid-through; existing seven-day recovery grace remains.
create table northfield_private.care_policy(singleton boolean primary key default true check(singleton),approved boolean not null,version text not null,approved_on date not null,feature_grace boolean not null default false check(not feature_grace));
insert into northfield_private.care_policy values(true,true,'care-access-v1','2026-12-16',false);
alter table northfield_private.care_policy enable row level security;
revoke all on northfield_private.care_policy from public,anon,authenticated,service_role;
alter table northfield_private.subscription_plans
 add column description text not null default '',add column setup_paise integer not null default 0 check(setup_paise>=0),
 add column features jsonb not null default '[]',add column capabilities jsonb not null default '{"care_updates":false,"care_priority":false}',
 add column intervals integer[] not null default array[1,12] check(cardinality(intervals) between 1 and 2 and intervals<@array[1,12]),
 add column terms text not null default 'Manual renewal only; no automatic debit. Renewal invoice and reminder 7 days before paid-through date, with further reminders 3 days before and when due. Seven-day grace period. Early renewals extend the paid-through date; payments within grace maintain continuity; later renewals start on approval. Monthly/yearly periods preserve the billing day where possible in India time. Cancellation takes effect at the paid-through date. Website setup is quoted separately. Plan expiry does not automatically take a website offline. Refunds require independent reconciliation and do not automatically alter a paid care term.',
 add column revision integer not null default 1 check(revision>0),add column archived_at timestamptz,add column created_at timestamptz not null default now();
-- Copy existing public presentation only. Preserve IDs, names, current rates, enabled/version and all contracts.
update northfield_private.subscription_plans set description='A clear single page site for a single location.',setup_paise=299900,features='["One website page","Contact or WhatsApp link","Basic maintenance","One minor update per month"]',capabilities='{"care_updates":true,"care_priority":false}' where id='starter';
update northfield_private.subscription_plans set description='A site with room for a catalogue and more detail.',setup_paise=599900,features='["Up to five website pages","Product or service catalogue","Basic SEO and analytics","Three minor updates per month"]',capabilities='{"care_updates":true,"care_priority":false}' where id='growth';
update northfield_private.subscription_plans set description='A custom project with more involved features and support.',setup_paise=1199900,features='["Custom project scope","Enquiry or booking flow","Content management","Priority support","Five minor updates per month"]',capabilities='{"care_updates":true,"care_priority":true}' where id='premium';
alter table northfield_private.subscriptions add column plan_revision integer,add column features jsonb not null default '[]',add column capabilities jsonb not null default '{}',add column offer_owner_id uuid references auth.users(id),add column offer_expires_at timestamptz,add column offer_status text not null default 'offered' check(offer_status in ('offered','accepted','rejected','withdrawn'));
-- Historical accepted scope is not reconstructed from today's catalog.
create table northfield_private.plan_versions(plan_id text not null,revision integer not null,actor_id uuid references auth.users(id),snapshot jsonb not null,created_at timestamptz not null default now(),primary key(plan_id,revision));
alter table northfield_private.plan_versions enable row level security;
revoke all on northfield_private.plan_versions from public,anon,authenticated,service_role;
insert into northfield_private.plan_versions(plan_id,revision,snapshot) select id,revision,to_jsonb(p) from northfield_private.subscription_plans p;

create function public.subscription_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'description',description,'setup_paise',setup_paise,'monthly_paise',monthly_paise,'yearly_paise',yearly_paise,'version',version,'revision',revision,'features',features,'capabilities',capabilities,'intervals',intervals,'terms',terms) order by monthly_paise,id),'[]') from northfield_private.subscription_plans where enabled and archived_at is null
$$;
revoke all on function public.subscription_catalog() from public;
grant execute on function public.subscription_catalog() to anon,authenticated;

create function northfield_private.paid_care_capability(p_org uuid,p_capability text,p_at timestamptz) returns boolean language sql stable security definer set search_path='' as $$
 select p_capability in ('care_updates','care_priority') and exists(select 1 from northfield_private.care_policy where approved) and exists(select 1 from northfield_private.subscriptions s where s.organization_id=p_org and s.accepted_at is not null and s.capabilities->>p_capability='true' and s.period_start<=p_at and s.period_end>p_at and exists(select 1 from northfield_private.subscription_cycles c where c.subscription_id=s.id and c.fulfilled and c.service_start<=p_at and c.service_end>p_at))
$$;
revoke all on function northfield_private.paid_care_capability(uuid,text,timestamptz) from public,anon,authenticated,service_role;
create function public.subscription_capability(p_org uuid,p_capability text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) and p_org=public.client_workspace_id() and exists(select 1 from public.memberships where organization_id=p_org and user_id=auth.uid() and role='owner') and northfield_private.paid_care_capability(p_org,p_capability,now())
$$;
revoke all on function public.subscription_capability(uuid,text) from public,anon;
grant execute on function public.subscription_capability(uuid,text) to authenticated;

alter function public.subscription_workspace(boolean,uuid) rename to module06_subscription_workspace;
alter function public.module06_subscription_workspace(boolean,uuid) set schema northfield_private;
revoke all on function northfield_private.module06_subscription_workspace(boolean,uuid) from public,anon,authenticated,service_role;
create function public.subscription_workspace(p_founder boolean default false,p_org uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; org uuid:=public.client_workspace_id(); begin
 result:=northfield_private.module06_subscription_workspace(p_founder,p_org);
 if result->>'status'<>'ok' then return result; end if;
 result:=jsonb_set(result,'{rows}',coalesce((select jsonb_agg(item||jsonb_build_object('effective_status',case when item->>'status'='cancelled' then 'cancelled' when item->>'accepted_at' is null then 'pending' when (item->>'period_end')::timestamptz>now() then 'active' when (item->>'period_end') is null then 'pending' when (item->>'cancel_at_period_end')::boolean then 'cancelled' when (item->>'period_end')::timestamptz+make_interval(days=>(item->>'grace_days')::integer)>now() then 'grace' else 'expired' end,'offer_expired',item->>'accepted_at' is null and (item->>'offer_expires_at')::timestamptz<=now()) order by item->>'created_at' desc,item->>'id') from jsonb_array_elements(result->'rows') item where p_founder or item->>'accepted_at' is not null or item->>'offer_owner_id' is null or item->>'offer_owner_id'=auth.uid()::text),'[]'));
 result:=jsonb_set(result,'{plans}',case when p_founder then (select coalesce(jsonb_agg(to_jsonb(p) order by p.monthly_paise,p.id),'[]') from northfield_private.subscription_plans p where archived_at is null) else public.subscription_catalog() end);
 return result||jsonb_build_object('server_now',now(),'policy',(select jsonb_build_object('approved',approved,'version',version,'feature_grace',feature_grace) from northfield_private.care_policy),'eligible_owner',exists(select 1 from public.memberships where user_id=auth.uid() and organization_id=org and role='owner'),'capabilities',jsonb_build_object('care_updates',public.subscription_capability(org,'care_updates'),'care_priority',public.subscription_capability(org,'care_priority')),'owners',case when p_founder then (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',coalesce(u.raw_user_meta_data->>'full_name',u.email),'organization_id',m.organization_id) order by m.organization_id,u.id),'[]') from public.memberships m join auth.users u on u.id=m.user_id where m.role='owner' and u.email_confirmed_at is not null and (p_org is null or m.organization_id=p_org)) else '[]'::jsonb end);
end $$;
revoke all on function public.subscription_workspace(boolean,uuid) from public,anon;
grant execute on function public.subscription_workspace(boolean,uuid) to authenticated;

alter function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) rename to module06_subscription_action;
alter function public.module06_subscription_action(text,uuid,uuid,integer,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module06_subscription_action(text,uuid,uuid,integer,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.subscription_action(p_action text,p_id uuid,p_org uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); admin boolean; org uuid:=coalesce(p_org,public.client_workspace_id()); plan northfield_private.subscription_plans%rowtype; s northfield_private.subscriptions%rowtype;
 prior northfield_private.subscription_operations%rowtype; result jsonb; content jsonb:=p_body->'content'; input jsonb:=jsonb_build_object('action',p_action,'id',p_id,'org',p_org,'revision',p_revision,'body',p_body); inv uuid; target text:=p_body->>'plan'; contact jsonb:=p_body->'billing'; old_contact text; n integer; skip_count integer; total bigint;
begin
 if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','denied'); end if;
 perform 1 from auth.users where id=actor and email_confirmed_at is not null for share;
 if not found then return jsonb_build_object('status','denied');end if;
 perform 1 from public.founder_admins where user_id=actor for share;admin:=found and northfield_private.founder_mfa_satisfied();
 if not admin and p_org is not null and p_org is distinct from public.client_workspace_id() then return jsonb_build_object('status','denied');end if;
 if p_action in ('list_plans','create_plan','save_plan','publish_plan','unpublish_plan','archive_plan','delete_plan','offer','create','withdraw') and not admin then return jsonb_build_object('status','denied'); end if;
 if p_action='list_plans' then
  n:=least(40,greatest(1,coalesce((p_body->>'limit')::integer,12)));skip_count:=greatest(0,coalesce((p_body->>'offset')::integer,0));
  select count(*) into total from northfield_private.subscription_plans p where (coalesce(p_body->>'q','')='' or position(lower(p_body->>'q') in lower(p.id||' '||p.name))>0);
  return jsonb_build_object('status','ok','total',total,'rows',(select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id),'[]') from (select * from northfield_private.subscription_plans p where (coalesce(p_body->>'q','')='' or position(lower(p_body->>'q') in lower(p.id||' '||p.name))>0) order by p.created_at desc,p.id offset skip_count limit n) r));
 end if;
 if p_request_key is null then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-subscription-billing',0));
 if p_id is not null then
  select * into s from northfield_private.subscriptions where id=p_id for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  if not admin and s.organization_id is distinct from public.client_workspace_id() then return jsonb_build_object('status','denied'); end if;
  if not admin then perform 1 from public.memberships where organization_id=s.organization_id and user_id=actor and role='owner' for share;if not found then return jsonb_build_object('status','denied');end if;end if;
 end if;
 if p_action='purchase' and (org is null or org is distinct from public.client_workspace_id() or not exists(select 1 from public.memberships where user_id=actor and organization_id=org and role='owner')) then return jsonb_build_object('status','denied'); end if;
 if p_action='purchase' then perform 1 from public.memberships where organization_id=org and user_id=actor and role='owner' for share;if not found then return jsonb_build_object('status','denied');end if;end if;
 if p_action='accept' then perform 1 from public.memberships where organization_id=s.organization_id and user_id=actor and role='owner' for share;if not found then return jsonb_build_object('status','denied');end if;end if;
 select * into prior from northfield_private.subscription_operations where request_key=p_request_key;
 if found then if prior.actor_id=actor and prior.input=input then return prior.result; else return jsonb_build_object('status','conflict'); end if; end if;
 if p_action in ('create_plan','save_plan','publish_plan','unpublish_plan','archive_plan','delete_plan') then
  if coalesce(target,'') !~ '^[a-z0-9-]{2,80}$' then return jsonb_build_object('status','invalid'); end if;
  select * into plan from northfield_private.subscription_plans where id=target for update;
  if p_action='create_plan' then
   if found or exists(select 1 from northfield_private.plan_versions where plan_id=target) then return jsonb_build_object('status','duplicate'); end if;
  else
   if not found then return jsonb_build_object('status','missing');end if;
   if plan.revision is distinct from p_revision then return jsonb_build_object('status','stale');end if;
   if plan.archived_at is not null then return jsonb_build_object('status','archived');end if;
  end if;
  if p_action in ('create_plan','save_plan') then
   if not coalesce(content ?& array['name','description','monthly_paise','yearly_paise','setup_paise','version','terms','features','capabilities','intervals'] and length(trim(content->>'name')) between 2 and 100 and length(trim(content->>'description')) between 10 and 2000 and (content->>'monthly_paise')::integer between 100 and 100000000 and (content->>'yearly_paise')::integer between 100 and 100000000 and (content->>'setup_paise')::integer between 0 and 100000000 and length(trim(content->>'version')) between 3 and 100 and length(trim(content->>'terms')) between 10 and 4000 and jsonb_typeof(content->'features')='array' and jsonb_array_length(content->'features') between 1 and 30 and not exists(select 1 from jsonb_array_elements_text(content->'features') f where length(trim(f)) not between 1 and 200) and jsonb_typeof(content->'capabilities'->'care_updates')='boolean' and jsonb_typeof(content->'capabilities'->'care_priority')='boolean' and jsonb_typeof(content->'intervals')='array' and jsonb_array_length(content->'intervals') between 1 and 2 and not exists(select 1 from jsonb_array_elements_text(content->'intervals') v where v not in ('1','12')),false) then return jsonb_build_object('status','invalid');end if;
   if p_action='create_plan' then insert into northfield_private.subscription_plans(id,name,monthly_paise,yearly_paise,version,enabled) values(target,content->>'name',(content->>'monthly_paise')::integer,(content->>'yearly_paise')::integer,content->>'version',false) returning * into plan;end if;
   update northfield_private.subscription_plans set name=trim(content->>'name'),description=trim(content->>'description'),monthly_paise=(content->>'monthly_paise')::integer,yearly_paise=(content->>'yearly_paise')::integer,setup_paise=(content->>'setup_paise')::integer,version=trim(content->>'version'),terms=trim(content->>'terms'),features=content->'features',capabilities=content->'capabilities',intervals=array(select distinct value::integer from jsonb_array_elements_text(content->'intervals') order by value::integer),revision=case when p_action='create_plan' then 1 else revision+1 end where id=target returning * into plan;
  else
   if p_body->>'confirmed' is distinct from 'true' then return jsonb_build_object('status','invalid');end if;
   if p_action='delete_plan' then
    if plan.enabled or exists(select 1 from northfield_private.subscriptions where plan_id=target) or exists(select 1 from northfield_private.plan_versions where plan_id=target and (snapshot->>'enabled')::boolean) then return jsonb_build_object('status','referenced');end if;
    delete from northfield_private.subscription_plans where id=target;plan.revision:=plan.revision+1;
   else
    if p_action='publish_plan' and (length(plan.description)<10 or jsonb_array_length(plan.features)=0) then return jsonb_build_object('status','invalid');end if;
    update northfield_private.subscription_plans set enabled=p_action='publish_plan',archived_at=case when p_action='archive_plan' then now() else null end,revision=revision+1 where id=target returning * into plan;
   end if;
  end if;
  insert into northfield_private.plan_versions(plan_id,revision,actor_id,snapshot) values(target,plan.revision,actor,to_jsonb(plan)||jsonb_build_object('action',p_action));
  result:=jsonb_build_object('status','saved','id',target,'revision',plan.revision);
 elsif p_action in ('purchase','offer') then
  if not exists(select 1 from northfield_private.care_policy where approved) or p_body->>'confirmed' is distinct from 'true' then return jsonb_build_object('status','denied');end if;
  select * into plan from northfield_private.subscription_plans where id=target and archived_at is null for share;
  if not found or (p_action='purchase' and not plan.enabled) then return jsonb_build_object('status','missing');end if;
  if plan.revision is distinct from (p_body->>'plan_revision')::integer then return jsonb_build_object('status','stale');end if;
  if not coalesce((p_body->>'interval_months')::integer=any(plan.intervals),false) then return jsonb_build_object('status','invalid');end if;
  if p_action='offer' then
   perform 1 from public.memberships m join auth.users u on u.id=m.user_id where m.organization_id=org and m.role='owner' and m.user_id=(p_body->>'owner')::uuid and u.email_confirmed_at is not null for share of m;
   if not found or (p_body->>'expires_at')::timestamptz<=now() or p_body->>'expires_at' is null then return jsonb_build_object('status','invalid');end if;
   if content is not null and not coalesce(length(trim(content->>'name')) between 2 and 100 and (content->>'amount_paise')::integer between 100 and 100000000 and length(trim(content->>'version')) between 3 and 100 and length(trim(content->>'terms')) between 10 and 4000 and jsonb_typeof(content->'features')='array' and jsonb_array_length(content->'features') between 1 and 30 and not exists(select 1 from jsonb_array_elements_text(content->'features') f where length(trim(f)) not between 1 and 200) and jsonb_typeof(content->'capabilities'->'care_updates')='boolean' and jsonb_typeof(content->'capabilities'->'care_priority')='boolean',false) then return jsonb_build_object('status','invalid');end if;
  else
   if content is not null then return jsonb_build_object('status','invalid');end if;
   if not coalesce(length(trim(contact->>'full_name')) between 2 and 100 and length(trim(contact->>'business_name')) between 1 and 100 and contact->>'phone' ~ '^\+?[0-9]{7,15}$' and length(coalesce(contact->>'city',''))<=100,false) then return jsonb_build_object('status','invalid');end if;
  end if;
  if p_action='purchase' then
   -- Apply an already-approved end-of-term cancellation at request time, even if the job is late.
   for s in select * from northfield_private.subscriptions where organization_id=org and status<>'cancelled' and cancel_at_period_end and accepted_at is not null and period_end<=now() for update loop
    update northfield_private.subscriptions set status='cancelled',revision=revision+1,updated_at=now() where id=s.id;
    insert into northfield_private.subscription_history(subscription_id,actor_id,action) values(s.id,actor,'cancellation_effective');
   end loop;
  end if;
  if exists(select 1 from northfield_private.subscriptions where organization_id=org and status<>'cancelled') then return jsonb_build_object('status','conflict');end if;
  insert into northfield_private.subscriptions(organization_id,plan_id,plan_name,interval_months,amount_paise,policy_version,terms,plan_revision,features,capabilities,offer_owner_id,offer_expires_at,offer_status,accepted_at,accepted_by)
  values(org,plan.id,coalesce(content->>'name',plan.name),(p_body->>'interval_months')::integer,coalesce((content->>'amount_paise')::integer,case when p_body->>'interval_months'='1' then plan.monthly_paise else plan.yearly_paise end),coalesce(content->>'version',plan.version),coalesce(content->>'terms',plan.terms),plan.revision,coalesce(content->'features',plan.features),coalesce(content->'capabilities',plan.capabilities),case when p_action='offer' then (p_body->>'owner')::uuid else actor end,case when p_action='offer' then (p_body->>'expires_at')::timestamptz else null end,case when p_action='purchase' then 'accepted' else 'offered' end,case when p_action='purchase' then now() else null end,case when p_action='purchase' then actor else null end) returning * into s;
  if p_action='purchase' then
   old_contact:=current_setting('northfield.checkout_billing',true);perform set_config('northfield.checkout_billing',contact::text,true);
   inv:=northfield_private.subscription_invoice(s.id);perform set_config('northfield.checkout_billing',coalesce(old_contact,''),true);
  end if;
  insert into northfield_private.subscription_history(subscription_id,actor_id,action,details) values(s.id,actor,p_action,jsonb_build_object('plan_revision',plan.revision,'invoice_id',inv));
  result:=jsonb_build_object('status','saved','id',s.id,'revision',s.revision,'invoice',inv);
 elsif p_action in ('reject_offer','withdraw') then
  if s.id is null or s.accepted_at is not null or s.status<>'pending' or s.revision is distinct from p_revision or p_body->>'confirmed' is distinct from 'true' then return jsonb_build_object('status','stale');end if;
  if p_action='reject_offer' and s.offer_owner_id is not null and s.offer_owner_id<>actor then return jsonb_build_object('status','denied');end if;
  update northfield_private.subscriptions set status='cancelled',offer_status=case when p_action='withdraw' then 'withdrawn' else 'rejected' end,cancel_at_period_end=true,revision=revision+1,updated_at=now() where id=s.id returning * into s;
  insert into northfield_private.subscription_history(subscription_id,actor_id,action) values(s.id,actor,p_action);
  result:=jsonb_build_object('status','saved','id',s.id,'revision',s.revision);
 else
  if p_action='accept' and s.offer_owner_id is not null and s.offer_owner_id<>actor then return jsonb_build_object('status','denied');end if;
  if p_action='accept' and s.offer_expires_at<=now() then return jsonb_build_object('status','offer_expired');end if;
  result:=northfield_private.module06_subscription_action(p_action,p_id,p_org,p_revision,p_body,p_request_key);
  if result->>'status'='saved' and p_action='create' then
   select * into plan from northfield_private.subscription_plans where id=p_body->>'plan';
   update northfield_private.subscriptions set plan_revision=plan.revision,features=plan.features,capabilities=plan.capabilities,terms=plan.terms where id=(result->>'id')::uuid and accepted_at is null;
  elsif result->>'status'='saved' and p_action='accept' then update northfield_private.subscriptions set offer_status='accepted' where id=p_id;
  end if;
  return result;
 end if;
 insert into northfield_private.subscription_operations(request_key,actor_id,input,result) values(p_request_key,actor,input,result);
 return result;
exception when invalid_text_representation or numeric_value_out_of_range or invalid_parameter_value then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) to authenticated;

alter table public.space_tickets add column care_capability text check(care_capability in ('care_updates','care_priority'));
alter function public.space_action(uuid,text,uuid,integer,jsonb,uuid) rename to module06_space_action;
alter function public.module06_space_action(uuid,text,uuid,integer,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module06_space_action(uuid,text,uuid,integer,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.space_action(p_org uuid,p_action text,p_record uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;begin
 if p_action<>'care_request' then return northfield_private.module06_space_action(p_org,p_action,p_record,p_revision,p_body,p_request_key);end if;
 perform 1 from public.memberships where organization_id=p_org and user_id=auth.uid() and role='owner' for share;
 if not found then return jsonb_build_object('status','subscription_required');end if;
 if not public.subscription_capability(p_org,p_body->>'capability') then return jsonb_build_object('status','subscription_required');end if;
 result:=northfield_private.module06_space_action(p_org,'ticket',p_record,p_revision,p_body,p_request_key);
 if result->>'status'='saved' then update public.space_tickets set care_capability=p_body->>'capability' where id=(result->>'id')::uuid and organization_id=p_org;end if;
 return result;
end $$;
revoke all on function public.space_action(uuid,text,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.space_action(uuid,text,uuid,integer,jsonb,uuid) to authenticated;

-- Acquire the existing shared financial lock before Module 05 takes an invoice row lock.
-- This preserves the scheduler/subscription -> invoice lock order during concurrent reconciliation.
alter function public.billing_action(text,uuid,uuid,jsonb,uuid) rename to module06_billing_action;
alter function public.module06_billing_action(text,uuid,uuid,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module06_billing_action(text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.billing_action(p_action text,p_invoice uuid,p_org uuid,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-subscription-billing',0));
 return northfield_private.module06_billing_action(p_action,p_invoice,p_org,p_body,p_request_key);
end $$;
revoke all on function public.billing_action(text,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.billing_action(text,uuid,uuid,jsonb,uuid) to authenticated;

alter function public.founder_workspace(uuid) rename to module06_founder_workspace;
alter function public.module06_founder_workspace(uuid) set schema northfield_private;
revoke all on function northfield_private.module06_founder_workspace(uuid) from public,anon,authenticated,service_role;
create function public.founder_workspace(p_org uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;begin
 if not exists(select 1 from auth.users where id=auth.uid() and email_confirmed_at is not null) then return jsonb_build_object('status','denied');end if;
 result:=northfield_private.module06_founder_workspace(p_org);
 if result->>'status'<>'ok' then return result;end if;
 return jsonb_set(result,'{tickets}',coalesce((select jsonb_agg(item||jsonb_build_object('care_capability',(select care_capability from public.space_tickets where id=(item->>'id')::uuid and organization_id=(item->>'organization_id')::uuid)) order by position) from jsonb_array_elements(result->'tickets') with ordinality entries(item,position)),'[]'));
end $$;
revoke all on function public.founder_workspace(uuid) from public,anon;
grant execute on function public.founder_workspace(uuid) to authenticated;
commit;
