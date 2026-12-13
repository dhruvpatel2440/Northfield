-- Manual UPI billing. No browser table grants or service-key payment approval.
create sequence northfield_private.invoice_numbers;
create table northfield_private.billing_merchant (
  singleton boolean primary key default true check(singleton), vpa text not null,
  recipient text not null, enabled boolean not null default false,
  qr_url text not null default '', intent_enabled boolean not null default false,
  version integer not null default 1
);
-- Recipient and prices explicitly supplied/confirmed by the founder, 13 Dec 2026.
insert into northfield_private.billing_merchant(singleton,vpa,recipient,enabled) values(true,'dhruvkhirsariya590@oksbi','Dhruv Khirsariya',true);
create table northfield_private.billing_products (
  slug text primary key, title text not null, price_paise integer not null check(price_paise between 100 and 100000000),
  published boolean not null default true, sale_enabled boolean not null default false,
  license_version text not null default '', terms text not null default '', rights_note text not null default ''
);
insert into northfield_private.billing_products(slug,title,price_paise) values
 ('cafe-collection','Café Collection',29900),('festival-edition','Festival Edition',49900),
 ('wedding-edit','Wedding Edit',39900),('campus-collection','Campus Collection',34900),
 ('bakery-specials','Bakery Specials',24900),('night-market','Night Market',44900);
-- Actual delivery assets must be supplied and reviewed before enabling a sale.
create table northfield_private.billing_assets (
  slug text primary key references northfield_private.billing_products(slug), delivery_url text not null
);
create table northfield_private.billing_quotes (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
  project_id uuid not null, revision integer not null, description text not null,
  amount_paise integer not null check(amount_paise between 100 and 100000000), terms text not null,
  status text not null default 'offered' check(status in ('offered','accepted')),
  expires_at timestamptz not null default now()+interval '14 days', created_at timestamptz not null default now(),
  foreign key(project_id,organization_id) references public.space_projects(id,organization_id)
);
create table northfield_private.billing_invoices (
  id uuid primary key default gen_random_uuid(), number text not null unique default ('NF-'||lpad(nextval('northfield_private.invoice_numbers')::text,8,'0')),
  kind text not null check(kind in ('market','project')), buyer_id uuid references auth.users(id), organization_id uuid references public.organizations(id),
  quote_id uuid unique references northfield_private.billing_quotes(id),
  lines jsonb not null, amount_paise integer not null check(amount_paise between 100 and 100000000), currency text not null default 'INR' check(currency='INR'),
  merchant jsonb not null, status text not null default 'pending' check(status in ('pending','submitted','verified','rejected','expired','partially_refunded','refunded')),
  refunded_paise integer not null default 0 check(refunded_paise>=0 and refunded_paise<=amount_paise),
  created_at timestamptz not null default now(), expires_at timestamptz not null default now()+interval '7 days',
  check ((kind='market' and buyer_id is not null and organization_id is null and quote_id is null) or (kind='project' and buyer_id is null and organization_id is not null and quote_id is not null))
);
create index billing_invoices_buyer on northfield_private.billing_invoices(buyer_id,created_at desc);
create index billing_invoices_org on northfield_private.billing_invoices(organization_id,created_at desc);
create table northfield_private.billing_orders (
  id uuid primary key default gen_random_uuid(), invoice_id uuid not null unique references northfield_private.billing_invoices(id),
  buyer_id uuid not null references auth.users(id), cart_key text not null, created_at timestamptz not null default now()
);
create index billing_orders_buyer on northfield_private.billing_orders(buyer_id,cart_key);
create table northfield_private.billing_attempts (
  id uuid primary key default gen_random_uuid(), invoice_id uuid not null references northfield_private.billing_invoices(id),
  actor_id uuid not null references auth.users(id), reference text not null check(length(reference) between 6 and 40),
  status text not null default 'submitted' check(status in ('submitted','verified','rejected')),
  reason text not null default '', created_at timestamptz not null default now()
);
create table northfield_private.billing_credits (
  id uuid primary key default gen_random_uuid(), invoice_id uuid not null unique references northfield_private.billing_invoices(id),
  merchant_vpa text not null, credit_id text not null, amount_paise integer not null, currency text not null check(currency='INR'),
  credited_at date not null, verifier_id uuid not null references auth.users(id), reason text not null, created_at timestamptz not null default now(),
  unique(merchant_vpa,credit_id)
);
create table northfield_private.billing_fulfillments (
  invoice_id uuid primary key references northfield_private.billing_invoices(id), created_at timestamptz not null default now()
);
create table northfield_private.billing_entitlement_sources (
  buyer_id uuid not null references auth.users(id), slug text not null references northfield_private.billing_products(slug),
  invoice_id uuid not null references northfield_private.billing_invoices(id), revoked_at timestamptz,
  primary key(buyer_id,slug,invoice_id)
);
create table northfield_private.billing_refunds (
  id uuid primary key default gen_random_uuid(), invoice_id uuid not null references northfield_private.billing_invoices(id),
  merchant_vpa text not null, bank_reference text not null, amount_paise integer not null check(amount_paise>0),
  slugs jsonb not null default '[]', reason text not null, refunded_at date not null, actor_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(), unique(merchant_vpa,bank_reference)
);
create table northfield_private.billing_operations (
  actor_id uuid not null references auth.users(id), request_key uuid not null, input jsonb not null, result jsonb not null,
  created_at timestamptz not null default now(), primary key(actor_id,request_key)
);
create table northfield_private.billing_events (
  id uuid primary key default gen_random_uuid(), invoice_id uuid references northfield_private.billing_invoices(id),
  actor_id uuid not null references auth.users(id), event text not null, details jsonb not null default '{}', created_at timestamptz not null default now()
);
create table northfield_private.billing_outbox (
  id uuid primary key default gen_random_uuid(), invoice_id uuid not null references northfield_private.billing_invoices(id),
  event text not null, dedupe_key text not null unique, status text not null default 'queued', created_at timestamptz not null default now()
);
alter table northfield_private.billing_merchant enable row level security;
revoke all on northfield_private.billing_merchant from public,anon,authenticated;
alter table northfield_private.billing_products enable row level security;
revoke all on northfield_private.billing_products from public,anon,authenticated;
alter table northfield_private.billing_assets enable row level security;
revoke all on northfield_private.billing_assets from public,anon,authenticated;
alter table northfield_private.billing_quotes enable row level security;
revoke all on northfield_private.billing_quotes from public,anon,authenticated;
alter table northfield_private.billing_invoices enable row level security;
revoke all on northfield_private.billing_invoices from public,anon,authenticated;
alter table northfield_private.billing_orders enable row level security;
revoke all on northfield_private.billing_orders from public,anon,authenticated;
alter table northfield_private.billing_attempts enable row level security;
revoke all on northfield_private.billing_attempts from public,anon,authenticated;
alter table northfield_private.billing_credits enable row level security;
revoke all on northfield_private.billing_credits from public,anon,authenticated;
alter table northfield_private.billing_fulfillments enable row level security;
revoke all on northfield_private.billing_fulfillments from public,anon,authenticated;
alter table northfield_private.billing_entitlement_sources enable row level security;
revoke all on northfield_private.billing_entitlement_sources from public,anon,authenticated;
alter table northfield_private.billing_refunds enable row level security;
revoke all on northfield_private.billing_refunds from public,anon,authenticated;
alter table northfield_private.billing_operations enable row level security;
revoke all on northfield_private.billing_operations from public,anon,authenticated;
alter table northfield_private.billing_events enable row level security;
revoke all on northfield_private.billing_events from public,anon,authenticated;
alter table northfield_private.billing_outbox enable row level security;
revoke all on northfield_private.billing_outbox from public,anon,authenticated;

create function public.billing_catalog() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug',slug,'title',title,'price_paise',price_paise,'sale_enabled',sale_enabled,'license_version',license_version,'terms',terms) order by slug),'[]'::jsonb) from northfield_private.billing_products where published
$$;
revoke all on function public.billing_catalog() from public;
grant execute on function public.billing_catalog() to anon,authenticated;

create function northfield_private.billing_access(p_invoice uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from northfield_private.billing_invoices i where i.id=p_invoice and (
    i.buyer_id=(select auth.uid()) or exists(select 1 from public.memberships m where m.organization_id=i.organization_id and m.user_id=(select auth.uid()) and m.role='owner') or
    (exists(select 1 from public.founder_admins where user_id=(select auth.uid())) and coalesce((select auth.jwt()->>'aal'),'')='aal2')))
$$;
revoke all on function northfield_private.billing_access(uuid) from public,anon,authenticated;

create function public.billing_read(p_founder boolean default false,p_org uuid default null,p_invoice uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=(select auth.uid()); is_admin boolean; result jsonb; begin
  if actor is null then return jsonb_build_object('status','denied'); end if;
  is_admin:=exists(select 1 from public.founder_admins where user_id=actor) and coalesce((select auth.jwt()->>'aal'),'')='aal2';
  if p_founder and not is_admin then return jsonb_build_object('status','denied'); end if;
  if p_invoice is not null and not northfield_private.billing_access(p_invoice) then return jsonb_build_object('status','missing'); end if;
  select jsonb_build_object('status','ok',
    'invoices',coalesce((select jsonb_agg(to_jsonb(r)) from (select i.*,(select enabled and version::text=i.merchant->>'version' from northfield_private.billing_merchant) as payment_enabled,i.expires_at<=now() and i.status in ('pending','rejected','submitted') as overdue from northfield_private.billing_invoices i where (p_invoice is null or i.id=p_invoice) and (p_founder or (i.buyer_id=actor or (i.organization_id=p_org and exists(select 1 from public.memberships m where m.organization_id=i.organization_id and m.user_id=actor and m.role='owner')))) order by i.created_at desc,i.id limit 100) r),'[]'::jsonb),
    'quotes',coalesce((select jsonb_agg(to_jsonb(r)) from (select q.* from northfield_private.billing_quotes q where p_founder or (q.organization_id=p_org and exists(select 1 from public.memberships m where m.organization_id=q.organization_id and m.user_id=actor and m.role='owner')) order by q.created_at desc limit 100) r),'[]'::jsonb),
    'attempts',coalesce((select jsonb_agg(to_jsonb(r)) from (select a.* from northfield_private.billing_attempts a where northfield_private.billing_access(a.invoice_id) and (p_invoice is null or a.invoice_id=p_invoice) and (p_founder or exists(select 1 from northfield_private.billing_invoices i where i.id=a.invoice_id and (i.buyer_id=actor or i.organization_id=p_org))) order by a.created_at desc limit 100) r),'[]'::jsonb),
    'refunds',coalesce((select jsonb_agg(to_jsonb(r)) from (select f.id,f.invoice_id,f.amount_paise,f.slugs,f.reason,f.refunded_at from northfield_private.billing_refunds f where northfield_private.billing_access(f.invoice_id) and (p_invoice is null or f.invoice_id=p_invoice) and (p_founder or exists(select 1 from northfield_private.billing_invoices i where i.id=f.invoice_id and (i.buyer_id=actor or i.organization_id=p_org))) order by f.created_at desc limit 100) r),'[]'::jsonb),
    'library',coalesce((select jsonb_agg(to_jsonb(r)) from (select distinct on(s.slug) s.slug,l.value->>'title' as title,l.value->>'license_version' as license_version,l.value->>'terms' as terms from northfield_private.billing_entitlement_sources s join northfield_private.billing_invoices i on i.id=s.invoice_id cross join lateral jsonb_array_elements(i.lines) l(value) where s.buyer_id=actor and s.revoked_at is null and l.value->>'slug'=s.slug order by s.slug,i.created_at desc limit 100) r),'[]'::jsonb),
    'products',case when p_founder then (select coalesce(jsonb_agg(to_jsonb(p) order by p.slug),'[]'::jsonb) from northfield_private.billing_products p) else '[]'::jsonb end,
    'merchant',case when p_founder then (select to_jsonb(m) from northfield_private.billing_merchant m) else null end,
    'events',case when p_founder then (select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) from (select * from northfield_private.billing_events order by created_at desc limit 100) r) else '[]'::jsonb end
  ) into result;
  return result;
end $$;
revoke all on function public.billing_read(boolean,uuid,uuid) from public,anon;
grant execute on function public.billing_read(boolean,uuid,uuid) to authenticated;

create function public.billing_asset(p_slug text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare link text; begin
  if not exists(select 1 from northfield_private.billing_entitlement_sources where buyer_id=(select auth.uid()) and slug=p_slug and revoked_at is null) then return jsonb_build_object('status','missing'); end if;
  select delivery_url into link from northfield_private.billing_assets where slug=p_slug;
  if link is null then return jsonb_build_object('status','missing'); end if;
  return jsonb_build_object('status','ok','url',link);
end $$;
revoke all on function public.billing_asset(text) from public,anon;
grant execute on function public.billing_asset(text) to authenticated;

create function public.billing_action(p_action text,p_invoice uuid,p_org uuid,p_body jsonb,p_request_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid:=(select auth.uid()); is_admin boolean; prior northfield_private.billing_operations%rowtype;
  canonical jsonb:=jsonb_build_object('action',p_action,'invoice',p_invoice,'org',p_org,'body',p_body);
  inv northfield_private.billing_invoices%rowtype; configured_merchant northfield_private.billing_merchant%rowtype;
  quote northfield_private.billing_quotes%rowtype; product northfield_private.billing_products%rowtype;
  project public.space_projects%rowtype; result jsonb; record_id uuid; cart_lines jsonb:='[]';
  slugs text[]; selected_slug text; total bigint:=0; line jsonb; bank_ref text; refunded bigint; current_version integer;
begin
  if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
  -- Lock role rows across the transaction, including before an idempotent retry.
  perform 1 from public.founder_admins where user_id=actor for share;
  is_admin:=found and coalesce((select auth.jwt()->>'aal'),'')='aal2';
  if p_action not in ('checkout','submit','accept_quote') and not is_admin then return jsonb_build_object('status','denied'); end if;
  if p_org is not null and not is_admin then
    perform 1 from public.memberships where user_id=actor and organization_id=p_org and role='owner' for share;
    if not found then return jsonb_build_object('status','denied'); end if;
  end if;
  if p_invoice is not null then
    select * into inv from northfield_private.billing_invoices where id=p_invoice for update;
    if not found or not northfield_private.billing_access(p_invoice) then return jsonb_build_object('status','missing'); end if;
    if not is_admin and inv.organization_id is not null then
      perform 1 from public.memberships where user_id=actor and organization_id=inv.organization_id and role='owner' for share;
      if not found then return jsonb_build_object('status','denied'); end if;
    end if;
  end if;
  if p_request_key is null or p_body is null or jsonb_typeof(p_body)<>'object' then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
  select * into prior from northfield_private.billing_operations where actor_id=actor and request_key=p_request_key;
  if found then
    if prior.input=canonical then return prior.result; end if;
    return jsonb_build_object('status','conflict');
  end if;
  select * into configured_merchant from northfield_private.billing_merchant for share;
  if p_action='checkout' then
    if not configured_merchant.enabled then return jsonb_build_object('status','unavailable'); end if;
    if jsonb_typeof(p_body->'slugs')<>'array' or jsonb_array_length(p_body->'slugs') not between 1 and 12 then return jsonb_build_object('status','invalid'); end if;
    select array_agg(distinct value order by value) into slugs from jsonb_array_elements_text(p_body->'slugs');
    -- Serialise a buyer's cart creation independently of their retry key.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('cart:'||actor::text,0));
    foreach selected_slug in array slugs loop
      select * into product from northfield_private.billing_products where billing_products.slug=selected_slug for share;
      if not found or not product.published or not product.sale_enabled or not exists(select 1 from northfield_private.billing_assets a where a.slug=product.slug) then return jsonb_build_object('status','unavailable'); end if;
      if exists(select 1 from northfield_private.billing_entitlement_sources s where s.buyer_id=actor and s.slug=product.slug and s.revoked_at is null) then return jsonb_build_object('status','owned'); end if;
      cart_lines:=cart_lines||jsonb_build_array(jsonb_build_object('slug',product.slug,'title',product.title,'amount_paise',product.price_paise,'license_version',product.license_version,'terms',product.terms));
      total:=total+product.price_paise;
    end loop;
    if total>100000000 then return jsonb_build_object('status','invalid'); end if;
    -- A live invoice is reused only when its frozen prices and merchant still match.
    select i.* into inv from northfield_private.billing_orders o join northfield_private.billing_invoices i on i.id=o.invoice_id where o.buyer_id=actor and o.cart_key=array_to_string(slugs,',') and i.status in ('pending','rejected','submitted') and i.expires_at>now() and i.lines=cart_lines and i.merchant=to_jsonb(configured_merchant) order by i.created_at desc limit 1 for update of i;
    if inv.id is null then
      if (select count(*) from northfield_private.billing_invoices where buyer_id=actor and created_at>now()-interval '10 minutes')>=10 then return jsonb_build_object('status','throttled'); end if;
      insert into northfield_private.billing_invoices(kind,buyer_id,lines,amount_paise,merchant) values('market',actor,cart_lines,total,to_jsonb(configured_merchant)) returning * into inv;
      insert into northfield_private.billing_orders(invoice_id,buyer_id,cart_key) values(inv.id,actor,array_to_string(slugs,','));
    end if;
    record_id:=inv.id;
  elsif p_action='offer_quote' then
    select * into project from public.space_projects where id=(p_body->>'project_id')::uuid and organization_id=p_org and published for share;
    if not found or project.revision is distinct from (p_body->>'revision')::integer then return jsonb_build_object('status','stale'); end if;
    if coalesce(length(trim(p_body->>'description')),0) not between 3 and 1000 or coalesce(length(trim(p_body->>'terms')),0) not between 10 and 4000 then return jsonb_build_object('status','invalid'); end if;
    insert into northfield_private.billing_quotes(organization_id,project_id,revision,description,amount_paise,terms) values(p_org,project.id,project.revision,trim(p_body->>'description'),(p_body->>'amount_paise')::integer,trim(p_body->>'terms')) returning id into record_id;
  elsif p_action='accept_quote' then
    if p_org is null or coalesce(p_body->>'confirmed','')<>'true' or not configured_merchant.enabled then return jsonb_build_object('status','invalid'); end if;
    select * into quote from northfield_private.billing_quotes where id=(p_body->>'quote_id')::uuid and organization_id=p_org for update;
    if not found then return jsonb_build_object('status','missing'); end if;
    -- Founder cannot accept a quote on behalf of a client.
    perform 1 from public.memberships where organization_id=p_org and user_id=actor and role='owner' for share;
    if not found then return jsonb_build_object('status','denied'); end if;
    if quote.status='accepted' then select id into record_id from northfield_private.billing_invoices where quote_id=quote.id;
    else
      select revision into current_version from public.space_projects where id=quote.project_id for share;
      if quote.expires_at<=now() or current_version<>quote.revision then return jsonb_build_object('status','stale'); end if;
      insert into northfield_private.billing_invoices(kind,organization_id,quote_id,lines,amount_paise,merchant) values('project',p_org,quote.id,jsonb_build_array(jsonb_build_object('title',quote.description,'amount_paise',quote.amount_paise,'terms',quote.terms,'project_id',quote.project_id,'revision',quote.revision)),quote.amount_paise,to_jsonb(configured_merchant)) returning id into record_id;
      update northfield_private.billing_quotes set status='accepted' where id=quote.id;
    end if;
  elsif p_action='submit' then
    if inv.id is null then return jsonb_build_object('status','missing'); end if;
    if inv.expires_at<=now() or inv.status='expired' then return jsonb_build_object('status','late'); end if;
    if not configured_merchant.enabled or inv.merchant->>'version'<>configured_merchant.version::text then return jsonb_build_object('status','unavailable'); end if;
    bank_ref:=upper(regexp_replace(coalesce(p_body->>'reference',''),'\s','','g'));
    if bank_ref !~ '^[A-Z0-9-]{6,40}$' or coalesce(p_body->>'confirmed','')<>'true' then return jsonb_build_object('status','invalid'); end if;
    if inv.status='submitted' then
      if not exists(select 1 from northfield_private.billing_attempts where invoice_id=inv.id and status='submitted' and reference=bank_ref) then return jsonb_build_object('status','conflict'); end if;
    elsif inv.status in ('pending','rejected') then
      insert into northfield_private.billing_attempts(invoice_id,actor_id,reference) values(inv.id,actor,bank_ref);
      update northfield_private.billing_invoices set status='submitted' where id=inv.id;
    else return jsonb_build_object('status','conflict'); end if;
    record_id:=inv.id;
  elsif p_action='verify' then
    if inv.id is null then return jsonb_build_object('status','missing'); end if;
    bank_ref:=upper(regexp_replace(coalesce(p_body->>'credit_id',''),'\s','','g'));
    if bank_ref !~ '^[A-Z0-9-]{6,80}$' or coalesce(p_body->>'bank_confirmed','')<>'true' or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 then return jsonb_build_object('status','invalid'); end if;
    if (p_body->>'amount_paise')::integer is distinct from inv.amount_paise or coalesce(p_body->>'currency','')<>'INR' or lower(trim(p_body->>'recipient_vpa')) is distinct from (inv.merchant->>'vpa') then return jsonb_build_object('status','mismatch'); end if;
    if (p_body->>'credited_at')::date>current_date then return jsonb_build_object('status','invalid'); end if;
    if exists(select 1 from northfield_private.billing_credits where invoice_id=inv.id) then
      if exists(select 1 from northfield_private.billing_credits where invoice_id=inv.id and credit_id=bank_ref and merchant_vpa=inv.merchant->>'vpa') then return jsonb_build_object('status','saved','id',inv.id); end if;
      return jsonb_build_object('status','conflict');
    end if;
    if inv.status not in ('submitted','expired') then return jsonb_build_object('status','conflict'); end if;
    if (inv.expires_at<=now() or inv.status='expired') and coalesce(p_body->>'late_confirmed','')<>'true' then return jsonb_build_object('status','late'); end if;
    insert into northfield_private.billing_credits(invoice_id,merchant_vpa,credit_id,amount_paise,currency,credited_at,verifier_id,reason) values(inv.id,inv.merchant->>'vpa',bank_ref,inv.amount_paise,'INR',(p_body->>'credited_at')::date,actor,trim(p_body->>'reason')) on conflict(merchant_vpa,credit_id) do nothing returning id into record_id;
    if record_id is null then return jsonb_build_object('status','credit_used'); end if;
    -- Any fulfillment error rolls the credit and invoice transition back together.
    insert into northfield_private.billing_fulfillments(invoice_id) values(inv.id);
    if inv.kind='market' then
      for line in select value from jsonb_array_elements(inv.lines) loop
        if not exists(select 1 from northfield_private.billing_assets where slug=line->>'slug') then raise exception 'Delivery asset unavailable'; end if;
        insert into northfield_private.billing_entitlement_sources(buyer_id,slug,invoice_id) values(inv.buyer_id,line->>'slug',inv.id);
      end loop;
    end if;
    update northfield_private.billing_attempts set status='verified' where invoice_id=inv.id and status='submitted';
    update northfield_private.billing_invoices set status='verified' where id=inv.id;
    insert into northfield_private.billing_outbox(invoice_id,event,dedupe_key) values(inv.id,'payment_verified',inv.id::text||':verified');
    record_id:=inv.id;
  elsif p_action='reject' then
    if inv.id is null or inv.status<>'submitted' or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 then return jsonb_build_object('status','invalid'); end if;
    update northfield_private.billing_attempts set status='rejected',reason=trim(p_body->>'reason') where invoice_id=inv.id and status='submitted';
    update northfield_private.billing_invoices set status='rejected' where id=inv.id;
    record_id:=inv.id;
  elsif p_action='expire' then
    if inv.id is null or inv.status not in ('pending','rejected','submitted') or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 then return jsonb_build_object('status','invalid'); end if;
    update northfield_private.billing_invoices set status='expired' where id=inv.id;
    record_id:=inv.id;
  elsif p_action='refund' then
    if inv.id is null or inv.status not in ('verified','partially_refunded') or coalesce(p_body->>'bank_confirmed','')<>'true' or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 then return jsonb_build_object('status','invalid'); end if;
    bank_ref:=upper(regexp_replace(coalesce(p_body->>'bank_reference',''),'\s','','g'));
    total:=(p_body->>'amount_paise')::integer;
    if bank_ref !~ '^[A-Z0-9-]{6,80}$' or total<=0 or total+inv.refunded_paise>inv.amount_paise or (p_body->>'refunded_at')::date>current_date then return jsonb_build_object('status','invalid'); end if;
    if inv.kind='market' then
      if jsonb_typeof(p_body->'slugs')<>'array' then return jsonb_build_object('status','invalid'); end if;
      select array_agg(distinct value) into slugs from jsonb_array_elements_text(p_body->'slugs');
      if slugs is null then return jsonb_build_object('status','invalid'); end if;
      refunded:=0;
      foreach selected_slug in array slugs loop
        if not exists(select 1 from northfield_private.billing_entitlement_sources s where s.invoice_id=inv.id and s.slug=selected_slug and s.revoked_at is null) then return jsonb_build_object('status','invalid'); end if;
        select value into line from jsonb_array_elements(inv.lines) where value->>'slug'=selected_slug;
        refunded:=refunded+(line->>'amount_paise')::integer;
      end loop;
      if refunded<>total then return jsonb_build_object('status','mismatch'); end if;
    end if;
    insert into northfield_private.billing_refunds(invoice_id,merchant_vpa,bank_reference,amount_paise,slugs,reason,refunded_at,actor_id) values(inv.id,inv.merchant->>'vpa',bank_ref,total,coalesce(p_body->'slugs','[]'),trim(p_body->>'reason'),(p_body->>'refunded_at')::date,actor) on conflict(merchant_vpa,bank_reference) do nothing returning id into record_id;
    if record_id is null then return jsonb_build_object('status','conflict'); end if;
    if inv.kind='market' then update northfield_private.billing_entitlement_sources set revoked_at=now() where invoice_id=inv.id and billing_entitlement_sources.slug=any(slugs); end if;
    update northfield_private.billing_invoices set refunded_paise=refunded_paise+total,status=case when refunded_paise+total=amount_paise then 'refunded' else 'partially_refunded' end where id=inv.id;
    insert into northfield_private.billing_outbox(invoice_id,event,dedupe_key) values(inv.id,'refund_recorded',record_id::text||':refund');
    record_id:=inv.id;
  elsif p_action='configure_product' then
    select * into product from northfield_private.billing_products where billing_products.slug=p_body->>'slug' for update;
    if not found then return jsonb_build_object('status','missing'); end if;
    if jsonb_typeof(p_body->'sale_enabled') is distinct from 'boolean' or jsonb_typeof(p_body->'published') is distinct from 'boolean' then return jsonb_build_object('status','invalid'); end if;
    if coalesce(p_body->>'delivery_url','')<>'' and p_body->>'delivery_url' !~ '^https://(www\.)?canva\.com/design/[A-Za-z0-9_/-]+' then return jsonb_build_object('status','invalid'); end if;
    if (p_body->>'sale_enabled')::boolean and (coalesce(p_body->>'rights_confirmed','')<>'true' or coalesce(length(trim(p_body->>'license_version')),0)<3 or coalesce(length(trim(p_body->>'terms')),0)<10 or coalesce(length(trim(p_body->>'rights_note')),0)<10 or coalesce(nullif(p_body->>'delivery_url',''),(select delivery_url from northfield_private.billing_assets a where a.slug=product.slug),'') !~ '^https://(www\.)?canva\.com/design/[A-Za-z0-9_/-]+') then return jsonb_build_object('status','invalid'); end if;
    update northfield_private.billing_products set price_paise=(p_body->>'price_paise')::integer,published=(p_body->>'published')::boolean,sale_enabled=(p_body->>'sale_enabled')::boolean,license_version=trim(p_body->>'license_version'),terms=trim(p_body->>'terms'),rights_note=trim(p_body->>'rights_note') where billing_products.slug=product.slug;
    if coalesce(p_body->>'delivery_url','')<>'' then
      insert into northfield_private.billing_assets(slug,delivery_url) values(product.slug,p_body->>'delivery_url') on conflict(slug) do update set delivery_url=excluded.delivery_url;
    end if;
    record_id:=null;
  else return jsonb_build_object('status','invalid'); end if;
  result:=jsonb_build_object('status','saved','id',record_id);
  insert into northfield_private.billing_events(invoice_id,actor_id,event,details) values(case when p_action in ('offer_quote','configure_product') then null else record_id end,actor,p_action,case when p_action='configure_product' then jsonb_build_object('slug',p_body->>'slug','price_paise',p_body->'price_paise','published',p_body->'published','sale_enabled',p_body->'sale_enabled','license_version',p_body->>'license_version') when p_action='offer_quote' then jsonb_build_object('quote_id',record_id,'organization_id',p_org,'amount_paise',p_body->'amount_paise','revision',p_body->'revision') when p_action in ('refund','reject','expire','verify') then jsonb_build_object('reason',p_body->>'reason') else '{}' end);
  insert into northfield_private.billing_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
  return result;
end $$;
revoke all on function public.billing_action(text,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.billing_action(text,uuid,uuid,jsonb,uuid) to authenticated;




