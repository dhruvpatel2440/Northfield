-- OWNER RUN ONCE after design files 09/10. Adds real case-study publishing, intake pause and aggregate website analytics.
-- Preserves existing labelled concept content; no customer data, financial records, memberships or prices are rewritten.
-- Existing intake function is wrapped, with retry compatibility. No email is sent.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
-- Public case studies, real intake settings and permission-recorded aggregate website measurements.
create table northfield_private.studio_portfolio (
 slug text primary key, content jsonb not null, published boolean not null default false,
 rights_note text not null default '', revision integer not null default 1, updated_at timestamptz not null default now()
);
create table northfield_private.studio_settings (
 singleton boolean primary key default true check(singleton), accepting_briefs boolean not null default true, revision integer not null default 1
);
insert into northfield_private.studio_settings(singleton) values(true);
create table northfield_private.site_measurements (
 website_id uuid primary key references public.space_websites(id), organization_id uuid not null references public.organizations(id),
 source text not null, permission text not null, starts_on date not null, ends_on date not null check(ends_on>=starts_on),
 visitors integer not null check(visitors>=0), pageviews integer not null check(pageviews>=0),
 published boolean not null default false, revision integer not null default 1, updated_at timestamptz not null default now(), actor_id uuid not null references auth.users(id)
);
create index site_measurement_org on northfield_private.site_measurements(organization_id);
create table northfield_private.studio_operations (
 actor_id uuid not null references auth.users(id),request_key uuid not null,input jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(actor_id,request_key)
);
create table northfield_private.studio_history (
 id uuid primary key default gen_random_uuid(),actor_id uuid not null references auth.users(id),action text not null,target text not null,before_value jsonb,after_value jsonb,created_at timestamptz not null default now()
);
alter table northfield_private.studio_portfolio enable row level security;
alter table northfield_private.studio_settings enable row level security;
alter table northfield_private.site_measurements enable row level security;
alter table northfield_private.studio_operations enable row level security;
alter table northfield_private.studio_history enable row level security;
revoke all on northfield_private.studio_portfolio,northfield_private.studio_settings,northfield_private.site_measurements,northfield_private.studio_operations,northfield_private.studio_history from public,anon,authenticated;

create function northfield_private.valid_portfolio(p jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare key text; item jsonb;
begin
 if jsonb_typeof(p) is distinct from 'object' or exists(select 1 from jsonb_object_keys(p) k where k not in ('slug','title','discipline','sector','label','summary','scope','challenge','approach','outcome','motif','palette','cover_url')) then return false; end if;
 foreach key in array array['slug','title','discipline','sector','label','summary','challenge','outcome','motif','cover_url'] loop
  if jsonb_typeof(p->key) is distinct from 'string' then return false; end if;
 end loop;
 if p->>'slug' !~ '^[a-z0-9][a-z0-9-]{1,79}$' or length(trim(p->>'title')) not between 3 and 160
  or p->>'discipline' not in ('Web','Design') or p->>'sector' not in ('Café','Retail','Salon','Gym','Restaurant','Student org')
  or p->>'label' not in ('Concept work','Personal work','Client work') or length(trim(p->>'summary')) not between 20 and 1000
  or length(trim(p->>'challenge')) not between 20 and 4000 or length(trim(p->>'outcome')) not between 20 and 4000
  or p->>'motif' not in ('menu','catalogue','inquiry','festival','cafe','wedding','campus','type') then return false; end if;
 foreach key in array array['scope','approach'] loop
  if jsonb_typeof(p->key) is distinct from 'array' or jsonb_array_length(p->key) not between 1 and 20 then return false; end if;
  for item in select value from jsonb_array_elements(p->key) loop
   if jsonb_typeof(item) is distinct from 'string' or length(trim(item#>>'{}')) not between 1 and 500 then return false; end if;
  end loop;
 end loop;
 if jsonb_typeof(p->'palette') is distinct from 'object' or (select count(*) from jsonb_object_keys(p->'palette'))<>4 then return false; end if;
 foreach key in array array['bg','ink','accent','soft'] loop
  if coalesce(p->'palette'->>key,'') !~ '^#[0-9a-fA-F]{6}$' then return false; end if;
 end loop;
 if length(p->>'cover_url')>2048 or (p->>'cover_url'<>'' and p->>'cover_url' !~ '^/media/[A-Za-z0-9/_.-]+[.](webp|png|jpg|jpeg)$' and p->>'cover_url' !~ '^https://[^/@?#[:space:]]+(/[^?#[:space:]]*)?$') then return false; end if;
 return true;
end $$;
revoke all on function northfield_private.valid_portfolio(jsonb) from public,anon,authenticated;

create function public.studio_catalog() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(content order by slug),'[]') from northfield_private.studio_portfolio where published
$$;
revoke all on function public.studio_catalog() from public;
grant execute on function public.studio_catalog() to anon,authenticated;

create function public.site_metrics(p_org uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.memberships m join auth.users u on u.id=m.user_id where m.organization_id=p_org and m.user_id=(select auth.uid()) and u.email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok','rows',coalesce((select jsonb_agg(jsonb_build_object('website_id',w.id,'title',w.title,'measurement',case when m.published then jsonb_build_object('source',m.source,'starts_on',m.starts_on,'ends_on',m.ends_on,'visitors',m.visitors,'pageviews',m.pageviews,'updated_at',m.updated_at) else null end) order by w.title,w.id) from public.space_websites w left join northfield_private.site_measurements m on m.website_id=w.id and m.organization_id=w.organization_id where w.organization_id=p_org and w.published),'[]'));
end $$;
revoke all on function public.site_metrics(uuid) from public,anon;
grant execute on function public.site_metrics(uuid) to authenticated;

create function public.studio_workspace() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=(select auth.uid()) and u.email_confirmed_at is not null) or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 return jsonb_build_object('status','ok',
  'portfolio',coalesce((select jsonb_agg(to_jsonb(p) order by slug) from northfield_private.studio_portfolio p),'[]'),
  'settings',(select jsonb_build_object('accepting_briefs',accepting_briefs,'revision',revision) from northfield_private.studio_settings where singleton=true),
  'organizations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id) from public.organizations),'[]'),
  'websites',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'organization_id',organization_id,'published',published) order by title,id) from public.space_websites),'[]'),
  'analytics',coalesce((select jsonb_agg(to_jsonb(m) order by website_id) from northfield_private.site_measurements m),'[]'),
  'reporting',jsonb_build_object('as_of',now(),'active_clients',(select count(distinct organization_id) from public.space_projects where status<>'complete'),
   'open_leads',(select count(*) from northfield_private.leads where stage not in ('converted','closed')),
   'mrr_paise',(select coalesce(sum(amount_paise/interval_months::numeric),0) from northfield_private.subscriptions where status='active' and period_end>now()),
   'verified_cash_30d_paise',(select coalesce(sum(amount_paise),0) from northfield_private.billing_credits where created_at>=now()-interval '30 days'),
   'refunds_30d_paise',(select coalesce(sum(amount_paise),0) from northfield_private.billing_refunds where created_at>=now()-interval '30 days'),
   'pending_invoices',(select count(*) from northfield_private.billing_invoices where status in ('pending','submitted','rejected') and expires_at>now())));
end $$;
revoke all on function public.studio_workspace() from public,anon;
grant execute on function public.studio_workspace() to authenticated;

create function public.studio_action(p_action text,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); canonical jsonb:=jsonb_build_object('action',p_action,'revision',p_revision,'body',p_body);
 prior northfield_private.studio_operations%rowtype; existing_revision integer; target text; org uuid; content jsonb; result jsonb; before_value jsonb; after_value jsonb;
begin
 perform 1 from public.founder_admins a join auth.users u on u.id=a.user_id where a.user_id=actor and u.email_confirmed_at is not null for share of a;
 if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
 if p_request_key is null or p_revision is null or p_revision<0 or jsonb_typeof(p_body) is distinct from 'object' or p_action is null or p_action not in ('portfolio','settings','analytics') then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio:'||actor||':'||p_request_key,0));
 select * into prior from northfield_private.studio_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; end if; return jsonb_build_object('status','conflict'); end if;
 target:=case when p_action='portfolio' then p_body->'content'->>'slug' when p_action='settings' then 'singleton' else p_body->>'website' end;
 if target is null then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('studio-record:'||p_action||':'||target,0));
 if p_action='portfolio' then
  select revision,to_jsonb(p) into existing_revision,before_value from northfield_private.studio_portfolio p where slug=target for update;
 elsif p_action='settings' then
  select revision,to_jsonb(s) into existing_revision,before_value from northfield_private.studio_settings s where singleton=true for update;
 else
  select revision,to_jsonb(m) into existing_revision,before_value from northfield_private.site_measurements m where website_id=target::uuid for update;
 end if;
 if coalesce(existing_revision,0)<>p_revision then return jsonb_build_object('status','stale'); end if;
 if p_action='portfolio' then
  content:=p_body->'content';
  if not northfield_private.valid_portfolio(content) or jsonb_typeof(p_body->'published') is distinct from 'boolean' or jsonb_typeof(p_body->'rights_note') is distinct from 'string'
   or length(p_body->>'rights_note')>4000 or ((p_body->>'published')::boolean and length(trim(p_body->>'rights_note'))<20) then return jsonb_build_object('status','invalid'); end if;
  insert into northfield_private.studio_portfolio(slug,content,published,rights_note) values(target,content,(p_body->>'published')::boolean,p_body->>'rights_note')
   on conflict(slug) do update set content=excluded.content,published=excluded.published,rights_note=excluded.rights_note,revision=studio_portfolio.revision+1,updated_at=now();
  select to_jsonb(p) into after_value from northfield_private.studio_portfolio p where slug=target;
 elsif p_action='settings' then
  if jsonb_typeof(p_body->'accepting_briefs') is distinct from 'boolean' or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 then return jsonb_build_object('status','invalid'); end if;
  update northfield_private.studio_settings set accepting_briefs=(p_body->>'accepting_briefs')::boolean,revision=revision+1 where singleton=true;
  select to_jsonb(s)||jsonb_build_object('reason',p_body->>'reason') into after_value from northfield_private.studio_settings s where singleton=true;
 else
  org:=(p_body->>'organization')::uuid;
  perform 1 from public.space_websites where id=target::uuid and organization_id=org for share;
  if not found then return jsonb_build_object('status','missing'); end if;
  if coalesce(length(trim(p_body->>'source')),0) not between 3 and 160 or coalesce(length(trim(p_body->>'permission')),0) not between 20 and 1000
   or coalesce(p_body->>'starts_on','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or coalesce(p_body->>'ends_on','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   or (p_body->>'ends_on')::date<(p_body->>'starts_on')::date or (p_body->>'ends_on')::date>(now() at time zone 'Asia/Kolkata')::date
   or coalesce(p_body->>'visitors','') !~ '^[0-9]+$' or coalesce(p_body->>'pageviews','') !~ '^[0-9]+$' or jsonb_typeof(p_body->'published') is distinct from 'boolean' then return jsonb_build_object('status','invalid'); end if;
  insert into northfield_private.site_measurements(website_id,organization_id,source,permission,starts_on,ends_on,visitors,pageviews,published,actor_id)
   values(target::uuid,org,trim(p_body->>'source'),trim(p_body->>'permission'),(p_body->>'starts_on')::date,(p_body->>'ends_on')::date,(p_body->>'visitors')::integer,(p_body->>'pageviews')::integer,(p_body->>'published')::boolean,actor)
   on conflict(website_id) do update set source=excluded.source,permission=excluded.permission,starts_on=excluded.starts_on,ends_on=excluded.ends_on,visitors=excluded.visitors,pageviews=excluded.pageviews,published=excluded.published,revision=site_measurements.revision+1,updated_at=now(),actor_id=actor;
  select to_jsonb(m) into after_value from northfield_private.site_measurements m where website_id=target::uuid;
 end if;
 insert into northfield_private.studio_history(actor_id,action,target,before_value,after_value) values(actor,p_action,target,before_value,after_value);
 insert into northfield_private.founder_audit(actor_id,organization_id,action,request_key) values(actor,org,'studio_'||p_action,p_request_key);
 result:=jsonb_build_object('status','saved','revision',coalesce(existing_revision,0)+1);
 insert into northfield_private.studio_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
 return result;
exception when invalid_datetime_format or datetime_field_overflow or invalid_text_representation or numeric_value_out_of_range then return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.studio_action(text,integer,jsonb,uuid) from public,anon;
grant execute on function public.studio_action(text,integer,jsonb,uuid) to authenticated;

-- Pausing new briefs preserves duplicate-safe retries and does not pause meeting requests.
alter function public.northfield_submit_intake(uuid,text,jsonb,text,text) rename to pre_studio_submit_intake;
revoke all on function public.pre_studio_submit_intake(uuid,text,jsonb,text,text) from public,anon,authenticated,service_role;
create function public.northfield_submit_intake(p_request_key uuid,p_kind text,p_payload jsonb,p_contact text,p_network text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if p_kind='brief' and not exists(select 1 from northfield_private.intake_requests where request_key=p_request_key) and not (select accepting_briefs from northfield_private.studio_settings where singleton=true) then return jsonb_build_object('status','paused'); end if;
 return public.pre_studio_submit_intake(p_request_key,p_kind,p_payload,p_contact,p_network);
end $$;
revoke all on function public.northfield_submit_intake(uuid,text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.northfield_submit_intake(uuid,text,jsonb,text,text) to service_role;

do $$ declare source text; begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 if position('''design_action'')' in source)=0 then raise exception 'Design workflow adapter prerequisite missing'; end if;
 source:=replace(source,'''design_action'')','''design_action'',''studio_workspace'',''studio_action'')');
 source:=replace(source,'elsif p_operation=''design_workspace'' then','elsif p_operation=''studio_workspace'' then result:=public.studio_workspace(); elsif p_operation=''studio_action'' then result:=public.studio_action(p_args->>''p_action'',(p_args->>''p_revision'')::integer,p_args->''p_body'',(p_args->>''p_request_key'')::uuid); elsif p_operation=''design_workspace'' then');execute source;
end $$;

-- Preserve the existing explicitly labelled concept showcase. New publication requires recorded rights.
insert into northfield_private.studio_portfolio(slug,content,published) values
('ember-and-oat-cafe-menu','{"slug":"ember-and-oat-cafe-menu","title":"Ember & Oat — a café menu that updates itself","sector":"Café","discipline":"Web","label":"Concept work","motif":"menu","palette":{"bg":"#3a3027","ink":"#f4e9d6","accent":"#dab17d","soft":"#795b43"},"summary":"A phone-first menu and ordering page for a neighbourhood café, with daily specials the owner edits in seconds.","scope":["Mobile menu site","Specials editor","Table QR","Google Maps listing"],"challenge":"Printed menus go stale within a week and most guests scan from the table on a phone.","approach":["One scrolling menu with sticky category tabs","Specials pinned to the top each morning","Large type and prices you can read in dim light"],"outcome":"A concept showing how a small café could publish menu changes without a designer on call.","cover_url":""}'::jsonb,true),
('rowan-supply-retail-catalogue','{"slug":"rowan-supply-retail-catalogue","title":"Rowan Supply — a shop catalogue with real stock","sector":"Retail","discipline":"Web","label":"Concept work","motif":"catalogue","palette":{"bg":"#ece6dc","ink":"#1b1b1b","accent":"#c2492b","soft":"#b9ad9b"},"summary":"An editorial catalogue for a homeware shop, with in-store availability and a WhatsApp enquiry on every item.","scope":["Catalogue site","Product photography direction","Enquiry flow","Stock badges"],"challenge":"Customers called to ask if items were in stock before visiting.","approach":["Collections laid out like a printed lookbook","Stock status per item","One-tap enquiry with the product prefilled"],"outcome":"A concept for turning a walk-in shop into a browsable catalogue.","cover_url":""}'::jsonb,true),
('form-studio-inquiry-site','{"slug":"form-studio-inquiry-site","title":"Form Studio — salon & gym inquiry site","sector":"Salon","discipline":"Web","label":"Concept work","motif":"inquiry","palette":{"bg":"#263c3b","ink":"#edf1e7","accent":"#b8ccaa","soft":"#536c68"},"summary":"A booking-intent site for a combined salon and training studio, routing each visitor to the right enquiry.","scope":["Service pages","Inquiry forms","Class timetable","Trainer profiles"],"challenge":"Two businesses under one roof were sharing one confusing contact form.","approach":["Split paths for hair, skin and training","Short forms that ask only what the front desk needs","Timetable that reads well on a phone"],"outcome":"A concept for cleaner enquiries and fewer back-and-forth messages.","cover_url":""}'::jsonb,true),
('monsoon-sound-festival-posters','{"slug":"monsoon-sound-festival-posters","title":"Monsoon Sound — festival poster system","sector":"Student org","discipline":"Design","label":"Concept work","motif":"festival","palette":{"bg":"#d59c62","ink":"#34251e","accent":"#873c32","soft":"#ebbf82"},"summary":"A modular poster and social system for a student music festival, built to be edited in Canva by the team.","scope":["Poster series","Social templates","Line-up grid","Canva handoff"],"challenge":"A volunteer team needed to make dozens of assets in two weeks without breaking the look.","approach":["One bold type lockup","Grid that fits any number of acts","Locked brand elements in Canva"],"outcome":"A concept showing a festival identity a student team can run on its own.","cover_url":""}'::jsonb,true),
('kettle-house-cafe-identity','{"slug":"kettle-house-cafe-identity","title":"Kettle House — café print and signage","sector":"Café","discipline":"Design","label":"Concept work","motif":"cafe","palette":{"bg":"#c9d2bf","ink":"#1d2419","accent":"#3d5a2a","soft":"#9aa88b"},"summary":"Window posters, table cards and loyalty cards for a tea house opening a second location.","scope":["Window posters","Table cards","Loyalty card","Menu board"],"challenge":"The second location needed to feel related, not copied.","approach":["Shared type, new colour","Illustrated tea leaf motif","Print-ready files with bleed"],"outcome":"A concept for a small brand family across two shops.","cover_url":""}'::jsonb,true);

commit;
