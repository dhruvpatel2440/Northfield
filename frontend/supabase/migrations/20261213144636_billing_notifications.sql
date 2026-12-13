-- Financial notifications share the existing private, leased Brevo queue.
alter table northfield_private.notification_events add column invoice_id uuid references northfield_private.billing_invoices(id) on delete cascade;
create index notification_event_invoice on northfield_private.notification_events(invoice_id);
alter table northfield_private.notification_events drop constraint notification_events_kind_check;
alter table northfield_private.notification_events add constraint notification_events_kind_check check(kind in (
 'project_update','feedback','approval','deliverable','booking_request','booking_receipt','meeting_confirmation','meeting_rescheduled','meeting_cancelled','meeting_change_request',
 'invoice_issued','payment_submitted','payment_approved','payment_rejected','template_purchase'));

create function northfield_private.enqueue_billing_notification(p_invoice uuid,p_kind text,p_record uuid) returns void
language plpgsql security definer set search_path='' as $$
declare inv northfield_private.billing_invoices%rowtype; eid uuid;
begin
 select * into inv from northfield_private.billing_invoices where id=p_invoice;
 if not found then return; end if;
 if p_kind not in ('invoice_issued','payment_submitted','payment_approved','payment_rejected','template_purchase') then raise exception 'Unsupported billing notification'; end if;
 if p_kind='template_purchase' and (inv.kind<>'market' or inv.status<>'verified' or not exists(select 1 from northfield_private.billing_fulfillments where invoice_id=inv.id)
  or exists(select 1 from jsonb_array_elements(inv.lines) line where not exists(select 1 from northfield_private.billing_entitlement_sources s where s.invoice_id=inv.id and s.buyer_id=inv.buyer_id and s.slug=line->>'slug' and s.revoked_at is null))) then return; end if;
 insert into northfield_private.notification_events(event_key,kind,organization_id,record_id,actor_id,project_title,revision,invoice_id,details)
 values('billing:'||p_kind||':'||p_record,p_kind,inv.organization_id,p_record,(select auth.uid()),'Invoice '||inv.number,1,inv.id,
 jsonb_build_object('invoice_id',inv.id,'number',inv.number,'kind',inv.kind,'amount_paise',inv.amount_paise,'currency',inv.currency,'expires_at',inv.expires_at,
 'items',(select coalesce(jsonb_agg(left(value->>'title',160)),'[]') from jsonb_array_elements(inv.lines))))
 on conflict(event_key) do nothing returning id into eid;
 if eid is null then return; end if;
 if p_kind='payment_submitted' then
  insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
  select eid,u.id,lower(u.email) from public.founder_admins a join auth.users u on u.id=a.user_id where u.email_confirmed_at is not null and u.email is not null on conflict do nothing;
 else
  insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email)
  select eid,u.id,lower(u.email) from auth.users u where u.email_confirmed_at is not null and u.email is not null and
   (u.id=inv.buyer_id or (inv.kind='project' and exists(select 1 from public.memberships m where m.user_id=u.id and m.organization_id=inv.organization_id and m.role='owner'))) on conflict do nothing;
 end if;
end $$;
revoke all on function northfield_private.enqueue_billing_notification(uuid,text,uuid) from public,anon,authenticated;

create function northfield_private.capture_billing_notification() returns trigger
language plpgsql security definer set search_path='' as $$
declare attempt uuid;
begin
 if tg_op='INSERT' then
  perform northfield_private.enqueue_billing_notification(new.id,'invoice_issued',new.id);
 elsif new.status is distinct from old.status then
  if new.status in ('submitted','rejected') then
   select id into attempt from northfield_private.billing_attempts where invoice_id=new.id and status=new.status order by created_at desc,id desc limit 1;
   if attempt is not null then perform northfield_private.enqueue_billing_notification(new.id,case when new.status='submitted' then 'payment_submitted' else 'payment_rejected' end,attempt); end if;
  elsif new.status='verified' then
   perform northfield_private.enqueue_billing_notification(new.id,'payment_approved',new.id);
   perform northfield_private.enqueue_billing_notification(new.id,'template_purchase',new.id);
  end if;
 end if;
 return new;
end $$;
revoke all on function northfield_private.capture_billing_notification() from public,anon,authenticated;
create trigger notification_billing_invoice after insert or update of status on northfield_private.billing_invoices for each row execute function northfield_private.capture_billing_notification();

-- Mark new legacy payment events as forwarded; never replay old financial email.
create function northfield_private.forward_billing_notification() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.event='payment_verified' then
  perform northfield_private.enqueue_billing_notification(new.invoice_id,'payment_approved',new.invoice_id);
  perform northfield_private.enqueue_billing_notification(new.invoice_id,'template_purchase',new.invoice_id);
  new.status:='forwarded';
 end if;
 return new;
end $$;
revoke all on function northfield_private.forward_billing_notification() from public,anon,authenticated;
create trigger forward_billing_notification before insert on northfield_private.billing_outbox for each row execute function northfield_private.forward_billing_notification();

-- Recheck access and current financial state before sending or retrying.
alter function northfield_private.notification_eligible(uuid) rename to workspace_notification_eligible;
create function northfield_private.notification_eligible(p_outbox uuid) returns boolean language sql stable security definer set search_path='' as $$
 select northfield_private.workspace_notification_eligible(p_outbox) or exists(
  select 1 from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id
  join northfield_private.billing_invoices i on i.id=e.invoice_id join auth.users u on u.id=o.recipient_id
  where o.id=p_outbox and u.email_confirmed_at is not null and lower(u.email)=o.recipient_email
   and case when e.kind='payment_submitted' then exists(select 1 from public.founder_admins a where a.user_id=u.id)
    else i.buyer_id=u.id or (i.kind='project' and exists(select 1 from public.memberships m where m.organization_id=i.organization_id and m.user_id=u.id and m.role='owner')) end
   and case
    when e.kind='invoice_issued' then i.status in ('pending','submitted','rejected') and i.expires_at>now()
    when e.kind='payment_submitted' then i.status='submitted' and exists(select 1 from northfield_private.billing_attempts a where a.id=e.record_id and a.invoice_id=i.id and a.status='submitted')
    when e.kind='payment_rejected' then i.status='rejected' and exists(select 1 from northfield_private.billing_attempts a where a.id=e.record_id and a.invoice_id=i.id and a.status='rejected')
    when e.kind='payment_approved' then i.status='verified' and exists(select 1 from northfield_private.billing_fulfillments f where f.invoice_id=i.id)
    when e.kind='template_purchase' then i.kind='market' and i.buyer_id=u.id and i.status in ('verified','partially_refunded')
     and exists(select 1 from northfield_private.billing_fulfillments f where f.invoice_id=i.id)
     and not exists(select 1 from jsonb_array_elements(i.lines) line where not exists(
      select 1 from northfield_private.billing_entitlement_sources s join northfield_private.billing_assets a on a.slug=s.slug
       where s.invoice_id=i.id and s.buyer_id=u.id and s.slug=line->>'slug' and s.revoked_at is null))
    else false end)
$$;
revoke all on function northfield_private.notification_eligible(uuid) from public,anon,authenticated;

do $$ declare source text; begin
 source:=pg_get_functiondef('public.notification_service(text,jsonb)'::regprocedure);
 if position('''app_origin'',row.app_origin,' in source)=0 then raise exception 'Notification service layout changed'; end if;
 source:=replace(source,'''app_origin'',row.app_origin,','''app_origin'',row.app_origin,''billing'',case when e.invoice_id is not null then e.details else null end,');
 execute source;
 -- The RPC already checks invoice access first; permit its scoped deep link without an organisation selector.
 source:=pg_get_functiondef('public.billing_read(boolean,uuid,uuid)'::regprocedure);
 source:=replace(source,'i.organization_id=p_org','(i.organization_id=p_org or i.id=p_invoice)');
 execute source;
end $$;
