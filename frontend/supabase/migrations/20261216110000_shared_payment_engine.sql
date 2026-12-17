begin;
alter table northfield_private.billing_invoices add column billing_snapshot jsonb not null default '{}';
alter table northfield_private.billing_operations add column checkout_billing jsonb;
-- Legacy invoices retain their original records. New invoices freeze current billing contact.
create function northfield_private.freeze_invoice_billing() returns trigger language plpgsql security definer set search_path='' as $$
declare account auth.users%rowtype; contact jsonb; begin
 if tg_op='UPDATE' then
  if new.billing_snapshot is distinct from old.billing_snapshot or new.lines is distinct from old.lines or new.amount_paise<>old.amount_paise or new.currency<>old.currency or new.merchant is distinct from old.merchant or new.buyer_id is distinct from old.buyer_id or new.organization_id is distinct from old.organization_id or new.kind<>old.kind or new.quote_id is distinct from old.quote_id or new.subscription_id is distinct from old.subscription_id or new.created_at<>old.created_at or (new.expires_at<>old.expires_at and (new.status<>'expired' or new.expires_at>old.expires_at)) then raise exception 'Invoice snapshot is immutable'; end if;
  return new;
 end if;
 select * into account from auth.users where id=coalesce(new.buyer_id,(select user_id from public.memberships where organization_id=new.organization_id and role='owner' order by (user_id=auth.uid()) desc,user_id limit 1));
 contact:=nullif(current_setting('northfield.checkout_billing',true),'')::jsonb;
 new.billing_snapshot:=jsonb_build_object('full_name',coalesce(contact->>'full_name',account.raw_user_meta_data->>'full_name',''),'business_name',coalesce(contact->>'business_name',account.raw_user_meta_data->>'business_name',(select name from public.organizations where id=new.organization_id),''),'email',coalesce(account.email,''),'phone',coalesce(contact->>'phone',account.raw_user_meta_data->>'phone',''),'city',coalesce(contact->>'city',account.raw_user_meta_data->>'city',''));
 return new;
end $$;
revoke all on function northfield_private.freeze_invoice_billing() from public,anon,authenticated,service_role;
create trigger freeze_invoice_billing before insert or update on northfield_private.billing_invoices for each row execute function northfield_private.freeze_invoice_billing();

create table northfield_private.billing_proofs (
 id uuid primary key default gen_random_uuid(), invoice_id uuid not null references northfield_private.billing_invoices(id), actor_id uuid not null references auth.users(id),
 request_key uuid not null, name text not null check(length(name) between 1 and 160), mime text not null check(mime in ('image/png','image/jpeg','image/webp')),
 size integer not null check(size between 1 and 5242880), sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'), path text not null unique,
 ready boolean not null default false, deleted_at timestamptz, storage_removed boolean not null default false, created_at timestamptz not null default now(), unique(actor_id,request_key),unique(id,invoice_id)
);
alter table northfield_private.billing_proofs enable row level security;
revoke all on northfield_private.billing_proofs from public,anon,authenticated,service_role;
alter table northfield_private.billing_attempts alter column reference drop not null;
alter table northfield_private.billing_attempts add column proof_id uuid, add constraint billing_attempt_proof_invoice foreign key(proof_id,invoice_id) references northfield_private.billing_proofs(id,invoice_id), add constraint billing_attempt_evidence check(reference is not null or proof_id is not null);
create index billing_attempt_reference on northfield_private.billing_attempts(reference,invoice_id) where reference is not null;
create index billing_proof_invoice on northfield_private.billing_proofs(invoice_id,created_at);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('northfield-payment-proofs','northfield-payment-proofs',false,5242880,array['image/png','image/jpeg','image/webp']);
create policy northfield_payment_proof_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'northfield-payment-proofs') with check(bucket_id<>'northfield-payment-proofs');

alter function public.billing_read(boolean,uuid,uuid) rename to module05_billing_read;
alter function public.module05_billing_read(boolean,uuid,uuid) set schema northfield_private;
revoke all on function northfield_private.module05_billing_read(boolean,uuid,uuid) from public,anon,authenticated,service_role;
create function public.billing_read(p_founder boolean default false,p_org uuid default null,p_invoice uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; begin
 result:=northfield_private.module05_billing_read(p_founder,p_org,p_invoice);
 if result->>'status'<>'ok' then return result; end if;
 result:=jsonb_set(result,'{proofs}',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'invoice_id',p.invoice_id,'name',p.name,'mime',p.mime,'size',p.size)) from northfield_private.billing_proofs p where p.ready and p.deleted_at is null and exists(select 1 from jsonb_array_elements(result->'invoices') i where (i->>'id')::uuid=p.invoice_id) and exists(select 1 from northfield_private.billing_attempts a where a.proof_id=p.id)),'[]'));
 return result||jsonb_build_object('server_now',now());
end $$;
revoke all on function public.billing_read(boolean,uuid,uuid) from public,anon;
grant execute on function public.billing_read(boolean,uuid,uuid) to authenticated;

alter function public.billing_action(text,uuid,uuid,jsonb,uuid) rename to module05_billing_action;
alter function public.module05_billing_action(text,uuid,uuid,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module05_billing_action(text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.billing_action(p_action text,p_invoice uuid,p_org uuid,p_body jsonb,p_request_key uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); admin boolean:=northfield_private.client_scope_admin(); inv northfield_private.billing_invoices%rowtype; proof northfield_private.billing_proofs%rowtype;
 prior northfield_private.billing_operations%rowtype; result jsonb; bank_ref text; previous_ref text; attempt_id uuid; canonical jsonb:=jsonb_build_object('action',p_action,'invoice',p_invoice,'org',p_org,'body',p_body);
 ids uuid[]; contact jsonb:=p_body->'billing'; old_contact text; page_size integer; skip_count integer;
begin
 if p_action not in ('checkout','submit','verify','record_reference','proof_reserve','proof_complete','proof_discard','proof_read','proof_cleanup','proof_purged','list_payments') then return northfield_private.module05_billing_action(p_action,p_invoice,p_org,p_body,p_request_key); end if;
 if actor is null or not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
 perform 1 from auth.users where id=actor and email_confirmed_at is not null for share;
 perform 1 from public.founder_admins where user_id=actor for share;
 admin:=northfield_private.client_scope_admin();
 if p_action='list_payments' then
  if not admin then return jsonb_build_object('status','denied'); end if;
  page_size:=least(40,greatest(1,coalesce((p_body->>'limit')::integer,12)));skip_count:=greatest(0,coalesce((p_body->>'offset')::integer,0));
  with matching as (select i.id,i.created_at from northfield_private.billing_invoices i left join public.organizations o on o.id=i.organization_id left join auth.users u on u.id=i.buyer_id where
   (coalesce(p_body->>'status','')='' or i.status=p_body->>'status') and (coalesce(p_body->>'kind','')='' or i.kind=p_body->>'kind') and
   (coalesce(p_body->>'q','')='' or position(lower(p_body->>'q') in lower(i.number||' '||coalesce(o.name,'')||' '||i.billing_snapshot::text||' '||coalesce(u.email,'')||' '||coalesce(u.raw_user_meta_data->>'full_name','')||' '||coalesce(u.raw_user_meta_data->>'business_name','')))>0 or exists(select 1 from northfield_private.billing_attempts a where a.invoice_id=i.id and position(lower(p_body->>'q') in lower(coalesce(a.reference,'')))>0)))
  select jsonb_build_object('total',count(*),'ids',(select coalesce(jsonb_agg(id order by created_at desc,id),'[]') from (select * from matching order by created_at desc,id offset skip_count limit page_size) paged)) into result from matching;
  select array_agg(value::uuid) into ids from jsonb_array_elements_text(result->'ids');
  result:=result||public.billing_read(true,null,null)||jsonb_build_object('invoices',(select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc,r.id),'[]') from (select i.*,coalesce(o.name,'') organization_name,case when i.billing_snapshot='{}' then (select jsonb_build_object('full_name',a.raw_user_meta_data->>'full_name','business_name',a.raw_user_meta_data->>'business_name','email',a.email,'phone',a.raw_user_meta_data->>'phone') from auth.users a where a.id=coalesce(i.buyer_id,(select user_id from public.memberships where organization_id=i.organization_id and role='owner' order by user_id limit 1))) else null end current_customer,(select enabled and version::text=i.merchant->>'version' from northfield_private.billing_merchant) payment_enabled,i.expires_at<=now() and i.status in ('pending','rejected','submitted') overdue from northfield_private.billing_invoices i left join public.organizations o on o.id=i.organization_id where i.id=any(ids)) r),
   'attempts',(select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc,a.id),'[]') from northfield_private.billing_attempts a where a.invoice_id=any(ids)),
   'proofs',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'invoice_id',p.invoice_id,'name',p.name,'size',p.size,'mime',p.mime)),'[]') from northfield_private.billing_proofs p where p.invoice_id=any(ids) and p.ready and p.deleted_at is null and exists(select 1 from northfield_private.billing_attempts a where a.proof_id=p.id)),
   'refunds',(select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'invoice_id',f.invoice_id,'amount_paise',f.amount_paise,'slugs',f.slugs,'reason',f.reason,'refunded_at',f.refunded_at)),'[]') from northfield_private.billing_refunds f where f.invoice_id=any(ids)));
  return result-'ids';
 end if;
 if p_action='checkout' then
  if p_request_key is null then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
  select * into prior from northfield_private.billing_operations where actor_id=actor and request_key=p_request_key;
  -- Null context identifies a pre-module operation: return its original invoice without rewriting contact.
  if found and prior.checkout_billing is not null and prior.checkout_billing is distinct from jsonb_build_object('provided',contact) then return jsonb_build_object('status','conflict'); end if;
  if found then return northfield_private.module05_billing_action(p_action,p_invoice,p_org,p_body-'billing',p_request_key); end if;
  if contact is null then select jsonb_build_object('full_name',raw_user_meta_data->>'full_name','business_name',raw_user_meta_data->>'business_name','phone',raw_user_meta_data->>'phone','city',coalesce(raw_user_meta_data->>'city','')) into contact from auth.users where id=actor; end if;
  if contact is not null and (jsonb_typeof(contact) is distinct from 'object' or coalesce(length(trim(contact->>'full_name')),0) not between 2 and 100 or coalesce(length(trim(contact->>'business_name')),0) not between 1 and 100 or coalesce(contact->>'phone','') !~ '^\+?[0-9]{7,15}$' or length(coalesce(contact->>'city',''))>100 or contact ?| array['email','amount','recipient']) then return jsonb_build_object('status','invalid'); end if;
  old_contact:=current_setting('northfield.checkout_billing',true);perform set_config('northfield.checkout_billing',coalesce(contact::text,''),true);
  result:=northfield_private.module05_billing_action(p_action,p_invoice,p_org,p_body-'billing',p_request_key);
  perform set_config('northfield.checkout_billing',coalesce(old_contact,''),true);
  if result->>'status'='saved' then update northfield_private.billing_operations set checkout_billing=jsonb_build_object('provided',p_body->'billing') where actor_id=actor and request_key=p_request_key; end if;
  return result;
 end if;
 if not admin and ((p_org is not null and p_org is distinct from public.client_workspace_id()) or not northfield_private.client_invoice_scope(p_invoice)) then return jsonb_build_object('status','missing'); end if;
 if not northfield_private.billing_access(p_invoice) then return jsonb_build_object('status','missing'); end if;
 select * into inv from northfield_private.billing_invoices where id=p_invoice for update;
 if not found then return jsonb_build_object('status','missing'); end if;
 if not admin and inv.organization_id is not null then
  perform 1 from public.memberships where organization_id=inv.organization_id and user_id=actor and role='owner' for share;
  if not found then return jsonb_build_object('status','denied'); end if;
 end if;
 if p_action='verify' then
  if not admin then return jsonb_build_object('status','denied'); end if;
  -- A screenshot cannot substitute for an actual reference. Existing unique bank-credit identity remains independent.
  if exists(select 1 from northfield_private.billing_attempts where invoice_id=inv.id and proof_id is not null) and not exists(select 1 from northfield_private.billing_attempts where invoice_id=inv.id and reference is not null and status='submitted') and inv.status not in ('verified','partially_refunded','refunded') then return jsonb_build_object('status','reference_required'); end if;
  return northfield_private.module05_billing_action(p_action,p_invoice,p_org,p_body,p_request_key);
 end if;
 if p_action like 'proof_%' then
  if p_action='proof_cleanup' then
   with eligible as (select p.id from northfield_private.billing_proofs p where p.invoice_id=inv.id and p.actor_id=actor and not p.storage_removed and (p.created_at<now()-interval '24 hours' or p.deleted_at is not null) and not exists(select 1 from northfield_private.billing_attempts a where a.proof_id=p.id) order by p.created_at,p.id limit 20 for update skip locked), marked as (update northfield_private.billing_proofs p set deleted_at=coalesce(p.deleted_at,now()),ready=false where p.id in (select id from eligible) returning p.id,p.path)
   select jsonb_build_object('status','ok','files',coalesce(jsonb_agg(to_jsonb(marked)),'[]')) into result from marked;
   return result;
  end if;
  if p_action='proof_reserve' then
   if inv.expires_at<=now() or inv.status not in ('pending','rejected','submitted') then return jsonb_build_object('status','late'); end if;
   if p_request_key is null or coalesce(p_body->>'mime','') not in ('image/png','image/jpeg','image/webp') or coalesce(p_body->>'size','') !~ '^[0-9]+$' or (p_body->>'size')::bigint not between 1 and 5242880 or coalesce(p_body->>'sha256','') !~ '^[a-f0-9]{64}$' or coalesce(length(p_body->>'name'),0) not between 1 and 160 then return jsonb_build_object('status','invalid'); end if;
   perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('proof:'||actor::text||p_request_key::text,0));
   select * into proof from northfield_private.billing_proofs where actor_id=actor and request_key=p_request_key for update;
   if found then
    if proof.invoice_id<>inv.id or proof.name<>p_body->>'name' or proof.mime<>p_body->>'mime' or proof.size<>(p_body->>'size')::integer or proof.sha256<>p_body->>'sha256' or proof.deleted_at is not null then return jsonb_build_object('status','conflict'); end if;
   else
    if (select count(*) from northfield_private.billing_proofs where invoice_id=inv.id and deleted_at is null)>=20 then return jsonb_build_object('status','throttled'); end if;
    insert into northfield_private.billing_proofs(invoice_id,actor_id,request_key,name,mime,size,sha256,path) values(inv.id,actor,p_request_key,p_body->>'name',p_body->>'mime',(p_body->>'size')::integer,p_body->>'sha256',inv.id::text||'/'||gen_random_uuid()::text) returning * into proof;
   end if;
  else
   select * into proof from northfield_private.billing_proofs where id=(p_body->>'proof')::uuid and invoice_id=inv.id for update;
   if not found then return jsonb_build_object('status','missing'); end if;
   if p_action='proof_read' then
    if not proof.ready or proof.deleted_at is not null or (proof.actor_id<>actor and not admin and not exists(select 1 from northfield_private.billing_attempts where proof_id=proof.id)) then return jsonb_build_object('status','missing'); end if;
   else
    if proof.actor_id<>actor or exists(select 1 from northfield_private.billing_attempts where proof_id=proof.id) then return jsonb_build_object('status','conflict'); end if;
    if p_action='proof_purged' then
     if proof.deleted_at is null then return jsonb_build_object('status','conflict'); end if;
     update northfield_private.billing_proofs set storage_removed=true where id=proof.id;
    elsif p_action='proof_discard' then
     update northfield_private.billing_proofs set deleted_at=coalesce(deleted_at,now()),ready=false where id=proof.id;
    elsif p_action='proof_complete' then
     if proof.deleted_at is not null or inv.expires_at<=now() or inv.status not in ('pending','rejected','submitted') then return jsonb_build_object('status','late'); end if;
     if not exists(select 1 from storage.objects where bucket_id='northfield-payment-proofs' and name=proof.path and (metadata->>'size')::bigint=proof.size and metadata->>'mimetype'=proof.mime) then return jsonb_build_object('status','upload_pending'); end if;
     update northfield_private.billing_proofs set ready=true where id=proof.id;
    else return jsonb_build_object('status','invalid'); end if;
   end if;
  end if;
  return jsonb_build_object('status','ok','id',proof.id,'path',proof.path,'name',proof.name,'mime',proof.mime,'ready',proof.ready);
 end if;
 if p_action='record_reference' and not admin then return jsonb_build_object('status','denied'); end if;
 if p_request_key is null or (p_action='submit' and p_body->>'confirmed' is distinct from 'true') then return jsonb_build_object('status','invalid'); end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
 select * into prior from northfield_private.billing_operations where actor_id=actor and request_key=p_request_key;
 if found then if prior.input=canonical then return prior.result; else return jsonb_build_object('status','conflict'); end if; end if;
 if p_action='submit' and (inv.expires_at<=now() or inv.status='expired') then return jsonb_build_object('status','late'); end if;
 if p_action='submit' and not exists(select 1 from northfield_private.billing_merchant where enabled and version::text=inv.merchant->>'version') then return jsonb_build_object('status','unavailable'); end if;
 bank_ref:=nullif(upper(regexp_replace(coalesce(p_body->>'reference',''),'\s','','g')),'');
 if bank_ref is not null and bank_ref !~ '^[A-Z0-9-]{6,40}$' then return jsonb_build_object('status','invalid'); end if;
 if p_action='record_reference' and (bank_ref is null or coalesce(length(trim(p_body->>'reason')),0) not between 5 and 500 or inv.status not in ('submitted','expired') or not exists(select 1 from northfield_private.billing_attempts where invoice_id=inv.id and proof_id is not null) or exists(select 1 from northfield_private.billing_attempts where invoice_id=inv.id and reference is not null and status='submitted')) then return jsonb_build_object('status','invalid'); end if;
 if p_body->>'proof' is not null then
  select * into proof from northfield_private.billing_proofs where id=(p_body->>'proof')::uuid and invoice_id=inv.id and actor_id=actor and ready and deleted_at is null for update;
  if not found then return jsonb_build_object('status','missing'); end if;
 end if;
 if bank_ref is null and proof.id is null then return jsonb_build_object('status','invalid'); end if;
 if bank_ref is not null then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('reference:'||(inv.merchant->>'vpa')||bank_ref,0));
  if exists(select 1 from northfield_private.billing_attempts a join northfield_private.billing_invoices i on i.id=a.invoice_id where a.reference=bank_ref and a.invoice_id<>inv.id and a.status<>'rejected' and i.merchant->>'vpa'=inv.merchant->>'vpa') then return jsonb_build_object('status','reference_used'); end if;
 end if;
 if inv.status='submitted' then
  select reference into previous_ref from northfield_private.billing_attempts where invoice_id=inv.id and status='submitted' order by created_at desc,id desc limit 1;
  if previous_ref is not null or bank_ref is null then return jsonb_build_object('status','conflict'); end if;
 elsif inv.status not in ('pending','rejected') and p_action<>'record_reference' then return jsonb_build_object('status','conflict'); end if;
 insert into northfield_private.billing_attempts(invoice_id,actor_id,reference,proof_id) values(inv.id,actor,bank_ref,proof.id) returning id into attempt_id;
 if p_action='submit' then update northfield_private.billing_invoices set status='submitted' where id=inv.id; end if;
 insert into northfield_private.billing_events(invoice_id,actor_id,event,details) values(inv.id,actor,p_action,jsonb_build_object('attempt_id',attempt_id,'has_reference',bank_ref is not null,'has_screenshot',proof.id is not null));
 result:=jsonb_build_object('status','saved','id',inv.id);
 insert into northfield_private.billing_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
 return result;
end $$;
revoke all on function public.billing_action(text,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.billing_action(text,uuid,uuid,jsonb,uuid) to authenticated;
commit;
