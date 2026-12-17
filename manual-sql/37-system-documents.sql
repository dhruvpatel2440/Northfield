-- Module 12: immutable document snapshots, deterministic rendering, no stored/public PDF bucket.
begin;
alter table northfield_private.billing_credits add constraint document_credit_invoice_unique unique(id,invoice_id);
alter table northfield_private.subscription_cycles add constraint document_cycle_invoice_unique unique(id,invoice_id);
alter table northfield_private.billing_refunds add constraint document_refund_invoice_unique unique(id,invoice_id);
create table northfield_private.system_documents (
 id uuid primary key, invoice_id uuid not null references northfield_private.billing_invoices(id),
 kind text not null check(kind in ('invoice','receipt','subscription','template','refund')), source_id uuid not null,
 credit_id uuid, cycle_id uuid, refund_id uuid, renderer_version text not null default 'northfield-v1' check(renderer_version='northfield-v1'),
 number text not null unique, issued_at timestamptz not null, captured_at timestamptz not null default now(),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'), unique(kind,invoice_id,source_id),
 foreign key(credit_id,invoice_id) references northfield_private.billing_credits(id,invoice_id),
 foreign key(cycle_id,invoice_id) references northfield_private.subscription_cycles(id,invoice_id),
 foreign key(refund_id,invoice_id) references northfield_private.billing_refunds(id,invoice_id),
 check((kind='invoice' and source_id=invoice_id and credit_id is null and cycle_id is null and refund_id is null)
  or (kind in ('receipt','template') and credit_id is not null and source_id=credit_id and cycle_id is null and refund_id is null)
  or (kind='subscription' and credit_id is not null and cycle_id is not null and source_id=cycle_id and refund_id is null)
  or (kind='refund' and credit_id is not null and refund_id is not null and source_id=refund_id and cycle_id is null))
);
alter table northfield_private.system_documents enable row level security;
revoke all on northfield_private.system_documents from public,anon,authenticated,service_role;
create index system_documents_invoice on northfield_private.system_documents(invoice_id,issued_at desc,id desc);
create index system_documents_credit on northfield_private.system_documents(credit_id) where credit_id is not null;
create index system_documents_cycle on northfield_private.system_documents(cycle_id) where cycle_id is not null;
create index system_documents_refund on northfield_private.system_documents(refund_id) where refund_id is not null;
create index document_refund_invoice on northfield_private.billing_refunds(invoice_id,created_at desc,id desc);
create function northfield_private.document_immutable() returns trigger language plpgsql set search_path='' as $$begin raise exception 'Issued document snapshot is immutable';end $$;
create trigger system_document_immutable before update or delete on northfield_private.system_documents for each row execute function northfield_private.document_immutable();

create function northfield_private.document_paid(p_invoice uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from northfield_private.billing_invoices i join northfield_private.billing_credits c on c.invoice_id=i.id join northfield_private.billing_fulfillments f on f.invoice_id=i.id
  where i.id=p_invoice and i.status in ('verified','partially_refunded','refunded') and c.currency=i.currency and c.amount_paise=i.amount_paise and c.merchant_vpa=i.merchant->>'vpa')
$$;

create function northfield_private.document_id(kind text,invoice uuid,source uuid) returns uuid language sql immutable set search_path='' as $$
 select (substr(h,1,8)||'-'||substr(h,9,4)||'-8'||substr(h,14,3)||'-8'||substr(h,18,3)||'-'||substr(h,21,12))::uuid from (select md5('northfield-v1:'||kind||':'||invoice||':'||source) h) digest
$$;

-- Source identities and eligibility only. Payloads are built only for a selected authorised document.
create view northfield_private.system_document_sources as
 select northfield_private.document_id('invoice',i.id,i.id) id,i.id invoice_id,'invoice'::text kind,i.id source_id,null::uuid credit_id,null::uuid cycle_id,null::uuid refund_id,i.number||'-INV-v1' number,i.created_at issued_at from northfield_private.billing_invoices i
 union all
 select northfield_private.document_id('receipt',i.id,c.id),i.id,'receipt',c.id,c.id,null,null,i.number||'-PAY-v1',c.created_at from northfield_private.billing_invoices i join northfield_private.billing_credits c on c.invoice_id=i.id where northfield_private.document_paid(i.id)
 union all
 select northfield_private.document_id('template',i.id,c.id),i.id,'template',c.id,c.id,null,null,i.number||'-TPL-v1',c.created_at from northfield_private.billing_invoices i join northfield_private.billing_credits c on c.invoice_id=i.id
  where i.kind='market' and northfield_private.document_paid(i.id) and exists(select 1 from northfield_private.billing_orders o where o.invoice_id=i.id and o.buyer_id=i.buyer_id)
   and not exists(select 1 from jsonb_array_elements(i.lines) l where not exists(select 1 from northfield_private.billing_entitlement_sources s where s.invoice_id=i.id and s.buyer_id=i.buyer_id and s.slug=l->>'slug'))
 union all
 select northfield_private.document_id('subscription',i.id,t.id),i.id,'subscription',t.id,c.id,t.id,null,i.number||'-CARE-v1',c.created_at from northfield_private.billing_invoices i join northfield_private.billing_credits c on c.invoice_id=i.id join northfield_private.subscription_cycles t on t.invoice_id=i.id and t.subscription_id=i.subscription_id
  where i.kind='subscription' and northfield_private.document_paid(i.id) and t.fulfilled and t.service_start is not null and t.service_end>t.service_start
 union all
 select northfield_private.document_id('refund',i.id,r.id),i.id,'refund',r.id,c.id,null,r.id,i.number||'-REF-'||replace(r.id::text,'-',''),r.created_at from northfield_private.billing_invoices i join northfield_private.billing_credits c on c.invoice_id=i.id join northfield_private.billing_refunds r on r.invoice_id=i.id where northfield_private.document_paid(i.id);
revoke all on northfield_private.system_document_sources from public,anon,authenticated,service_role;

create function northfield_private.document_payload(p_invoice uuid,p_kind text,p_source uuid,p_legacy boolean) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare i northfield_private.billing_invoices%rowtype; c northfield_private.billing_credits%rowtype; t northfield_private.subscription_cycles%rowtype; r northfield_private.billing_refunds%rowtype; s northfield_private.subscriptions%rowtype; source northfield_private.system_document_sources%rowtype; base jsonb; contact jsonb; contract jsonb; retained boolean;
begin
 select * into i from northfield_private.billing_invoices where id=p_invoice;
 select * into source from northfield_private.system_document_sources where invoice_id=p_invoice and kind=p_kind and source_id=p_source;
 if not found then return null;end if;
 select snapshot->'invoice' into base from northfield_private.system_documents where invoice_id=i.id and kind='invoice';
 if base is null then
  contact:=jsonb_build_object('full_name',coalesce(i.billing_snapshot->>'full_name',''),'business_name',coalesce(i.billing_snapshot->>'business_name',''),'email',coalesce(i.billing_snapshot->>'email',''),'phone',coalesce(i.billing_snapshot->>'phone',''),'city',coalesce(i.billing_snapshot->>'city',''));
  if i.subscription_id is not null then select * into s from northfield_private.subscriptions where id=i.subscription_id;
   contract:=jsonb_build_object('plan_name',s.plan_name,'interval_months',s.interval_months,'policy_version',s.policy_version,'terms',s.terms,'features',s.features);
  end if;
  base:=jsonb_build_object('id',i.id,'number',i.number,'kind',i.kind,'issued_at',i.created_at,'due_at',case when p_legacy then null else i.expires_at end,'currency',i.currency,'amount_paise',i.amount_paise,
   'billing',contact,'billing_retained',coalesce(length(contact->>'full_name'),0)>0,'lines',(select coalesce(jsonb_agg(jsonb_build_object('title',l->>'title','amount_paise',(l->>'amount_paise')::bigint,'license_version',l->>'license_version','terms',coalesce(l->>'terms',''))),'[]') from jsonb_array_elements(i.lines) l),
   'issuer',jsonb_build_object('brand','Northfield Studio','payee',coalesce(i.merchant->>'recipient',''),'compliance','pending','legal_name',null,'address',null,'gstin',null),'contract',contract,'legacy',p_legacy);
 end if;
 retained:=coalesce((base->>'legacy')::boolean,p_legacy);
 if source.credit_id is not null then select * into c from northfield_private.billing_credits where id=source.credit_id and invoice_id=i.id;end if;
 if source.cycle_id is not null then select * into t from northfield_private.subscription_cycles where id=source.cycle_id and invoice_id=i.id;end if;
 if source.refund_id is not null then select * into r from northfield_private.billing_refunds where id=source.refund_id and invoice_id=i.id;end if;
 return jsonb_build_object('id',source.id,'kind',p_kind,'number',source.number,'issued_at',source.issued_at,'renderer_version','northfield-v1','invoice',base,
  'status',case when p_kind='invoice' then 'issued' when p_kind='subscription' then 'term_confirmed' when p_kind='refund' then 'refund_recorded' else 'paid' end,
  'paid_paise',case when p_kind='invoice' then 0 else i.amount_paise end,'remaining_paise',case when p_kind='invoice' then i.amount_paise else 0 end,
  'document_amount_paise',case when p_kind='refund' then r.amount_paise else i.amount_paise end,'refund_paise',case when p_kind='refund' then r.amount_paise else 0 end,
  'payment',case when source.credit_id is null then null else jsonb_build_object('verified_at',c.created_at,'bank_date',c.credited_at,'reference_masked','****'||right(c.credit_id,4)) end,
  'term',case when p_kind='subscription' then jsonb_build_object('start',t.service_start,'end',t.service_end) else null end,
  'refund',case when p_kind='refund' then jsonb_build_object('date',r.refunded_at,'reference_masked','****'||right(r.bank_reference,4)) else null end,
  'source_mode',case when retained then 'retained_legacy' else 'captured' end);
end $$;

create function northfield_private.capture_system_document() returns trigger language plpgsql security definer set search_path='' as $$
declare invoice uuid; row northfield_private.system_document_sources%rowtype; payload jsonb;
begin
 if tg_table_name='billing_refunds' then invoice:=new.invoice_id;else invoice:=new.id;end if;
 for row in select * from northfield_private.system_document_sources d where d.invoice_id=invoice and
  case when tg_table_name='billing_refunds' then d.kind='refund' and d.source_id=new.id when tg_name='document_invoice_issue' then d.kind='invoice' else d.kind in ('receipt','subscription','template') end
 loop
  if exists(select 1 from northfield_private.system_documents where id=row.id) then continue;end if;
  payload:=northfield_private.document_payload(invoice,row.kind,row.source_id,not exists(select 1 from northfield_private.system_documents where invoice_id=invoice and kind='invoice') and tg_name<>'document_invoice_issue');
  if payload is not null then insert into northfield_private.system_documents(id,invoice_id,kind,source_id,credit_id,cycle_id,refund_id,number,issued_at,snapshot) values(row.id,invoice,row.kind,row.source_id,row.credit_id,row.cycle_id,row.refund_id,row.number,row.issued_at,payload) on conflict(kind,invoice_id,source_id) do nothing;end if;
 end loop;
 return new;
end $$;
create trigger document_invoice_issue after insert on northfield_private.billing_invoices for each row execute function northfield_private.capture_system_document();
create constraint trigger document_payment_final after insert or update on northfield_private.billing_invoices deferrable initially deferred for each row execute function northfield_private.capture_system_document();
create trigger document_refund_issue after insert on northfield_private.billing_refunds for each row execute function northfield_private.capture_system_document();

create function public.billing_documents(p_invoice uuid,p_document uuid default null,p_founder boolean default false,p_before_at timestamptz default null,p_before_id uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); rows jsonb; row northfield_private.system_document_sources%rowtype; payload jsonb;
begin
 if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied');end if;
 if p_founder then
  if not exists(select 1 from public.founder_admins where user_id=actor) or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied');end if;
 elsif not northfield_private.client_invoice_scope(p_invoice) then return jsonb_build_object('status','unavailable');end if;
 if not exists(select 1 from northfield_private.billing_invoices where id=p_invoice) then return jsonb_build_object('status','unavailable');end if;
 if p_document is not null then
  select * into row from northfield_private.system_document_sources where id=p_document and invoice_id=p_invoice;
  if not found then return jsonb_build_object('status','unavailable');end if;
  select snapshot into payload from northfield_private.system_documents where id=row.id and invoice_id=p_invoice;
  if payload is null then payload:=northfield_private.document_payload(p_invoice,row.kind,row.source_id,true);end if;
  return jsonb_build_object('status','ok','document',payload);
 end if;
 if (p_before_at is null)<>(p_before_id is null) then return jsonb_build_object('status','invalid');end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind,'number',d.number,'issued_at',d.issued_at) order by d.issued_at desc,d.id desc),'[]') into rows from
  (select * from northfield_private.system_document_sources d where d.invoice_id=p_invoice and (p_before_at is null or (d.issued_at,d.id)<(p_before_at,p_before_id)) order by d.issued_at desc,d.id desc limit 21) d;
 return jsonb_build_object('status','ok','rows',case when jsonb_array_length(rows)>20 then rows-20 else rows end,'next',case when jsonb_array_length(rows)>20 then jsonb_build_object('at',rows->19->>'issued_at','id',rows->19->>'id') else null end);
end $$;
revoke all on function northfield_private.document_id(text,uuid,uuid),northfield_private.document_immutable(),northfield_private.document_paid(uuid),northfield_private.document_payload(uuid,text,uuid,boolean),northfield_private.capture_system_document() from public,anon,authenticated,service_role;
revoke all on function public.billing_documents(uuid,uuid,boolean,timestamptz,uuid) from public,anon,service_role;
grant execute on function public.billing_documents(uuid,uuid,boolean,timestamptz,uuid) to authenticated;
do $$declare source text;begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 if position('''founder_activity'')' in source)=0 then raise exception 'Activity adapter prerequisite missing';end if;
 source:=replace(source,'''founder_activity'')','''founder_activity'',''billing_documents'')');
 source:=replace(source,'elsif p_operation=''founder_activity'' then','elsif p_operation=''billing_documents'' then result:=public.billing_documents((p_args->>''p_invoice'')::uuid,(p_args->>''p_document'')::uuid,true,(p_args->>''p_before_at'')::timestamptz,(p_args->>''p_before_id'')::uuid); elsif p_operation=''founder_activity'' then');execute source;
end $$;
commit;
