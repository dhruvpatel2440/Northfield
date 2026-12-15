-- OPTIONAL DATA DELETION. Owner-run only, after reviewing 03 and confirming
-- this exact organisation was never repurposed for real work. Back up first.
-- This is operational QA cleanup, NOT a schema migration to replay on other projects.
-- All changes are one transaction; a failed guard/FK/lock rolls back the cleanup.
-- No account, catalogue, scheduler, merchant, other membership or schema is deleted.
-- Previously sent emails cannot be recalled. Do not run old QA scripts afterward.
begin;
set local lock_timeout='5s';
set local statement_timeout='30s';

-- Use the application's lock order; block scheduling/payment changes during cleanup.
select pg_advisory_xact_lock(hashtextextended('northfield-subscription-billing',0));

do $$
declare
 org constant uuid := '72d0d361-bac7-4cac-82da-9613f30f26c6';
 sub constant uuid := '81e72833-6c7f-4d34-8f8a-c9ac1919bb4f';
 client constant uuid := '03217a55-7f6b-437c-a922-111983b91326';
 invoices uuid[];
begin
 perform 1 from public.organizations where id=org and name='Northfield care QA — synthetic only' for update;
 if not found then raise exception 'STOP: QA organization is missing or renamed. Inspect before cleanup.'; end if;
 perform 1 from northfield_private.subscriptions where id=sub and organization_id=org
  and plan_name='Starter · synthetic QA — no payment' and amount_paise=49900 and interval_months=1
  and terms like 'Synthetic test only. No actual sale or bank transfer.%' for update;
 if not found then raise exception 'STOP: subscription no longer matches the synthetic fixture.'; end if;
 if (select count(*) from northfield_private.subscriptions where organization_id=org)<>1
  or (select count(*) from public.memberships where organization_id=org)<>1
  or not exists(select 1 from public.memberships where organization_id=org and user_id=client and role='owner')
  or exists(select 1 from northfield_private.founder_clients where organization_id=org and (user_id is distinct from client or role<>'owner'))
 then raise exception 'STOP: unexpected subscriptions or client membership/contact records.'; end if;

 if exists(select 1 from public.space_projects where organization_id=org)
  or exists(select 1 from public.space_websites where organization_id=org)
  or exists(select 1 from public.space_tickets where organization_id=org)
  or exists(select 1 from northfield_private.billing_quotes where organization_id=org)
 then raise exception 'STOP: organisation contains work outside the synthetic care fixture.'; end if;

 perform 1 from northfield_private.billing_invoices where organization_id=org for update;
 select array_agg(id) into invoices from northfield_private.billing_invoices where organization_id=org;
 if coalesce(cardinality(invoices),0)<>2 then raise exception 'STOP: expected exactly two QA invoices.'; end if;
 if exists(select 1 from northfield_private.billing_invoices i where i.id=any(invoices) and
  (i.kind<>'subscription' or i.subscription_id is distinct from sub or i.amount_paise<>49900 or i.refunded_paise<>0
   or i.status<>'verified' or i.currency<>'INR' or jsonb_array_length(i.lines)<>1
   or exists(select 1 from jsonb_array_elements(i.lines) line where coalesce(line->>'title','') not like 'Starter · synthetic QA — no payment%'
     or coalesce(line->>'terms','') not like 'Synthetic test only. No actual sale or bank transfer.%')))
 then raise exception 'STOP: invoice content differs from the completed synthetic test.'; end if;
 if (select count(*) from northfield_private.billing_credits where invoice_id=any(invoices))<>2
  or exists(select 1 from northfield_private.billing_credits where invoice_id=any(invoices) and
    (credit_id not like 'QA-NO-BANK-TRANSFER-%' or reason not like 'Synthetic care QA only.%' or amount_paise<>49900))
  or exists(select 1 from northfield_private.billing_attempts where invoice_id=any(invoices) and
    (reference not like 'QA-NOT-A-PAYMENT-%' or actor_id<>client))
  or exists(select 1 from northfield_private.billing_refunds where invoice_id=any(invoices))
  or exists(select 1 from northfield_private.billing_orders where invoice_id=any(invoices))
  or exists(select 1 from northfield_private.billing_entitlement_sources where invoice_id=any(invoices))
  or exists(select 1 from northfield_private.subscription_cycles where subscription_id=sub and not invoice_id=any(invoices))
 then raise exception 'STOP: unexpected financial or fulfillment records; preserve and investigate.'; end if;

 -- Lock matching notification records; cascading deletes remove only their outbox/provider rows.
 -- Preserve events unexpectedly tied to other organisations by failing rather than broad deletion.
 if exists(select 1 from northfield_private.notification_events where
  (subscription_id=sub or invoice_id=any(invoices)) and organization_id is distinct from org)
 then raise exception 'STOP: unexpected notification scope.'; end if;
 delete from northfield_private.notification_events where organization_id=org;
 delete from northfield_private.subscription_history where subscription_id=sub;
 delete from northfield_private.subscription_cycles where subscription_id=sub;
 delete from northfield_private.subscription_operations where input->>'id'=sub::text
  or (input->>'action'='create' and input->>'org'=org::text and result->>'id'=sub::text);

 delete from northfield_private.billing_operations where input->>'invoice'=any(invoices::text[]);
 delete from northfield_private.billing_events where invoice_id=any(invoices);
 delete from northfield_private.billing_outbox where invoice_id=any(invoices);
 delete from northfield_private.billing_fulfillments where invoice_id=any(invoices);
 delete from northfield_private.billing_credits where invoice_id=any(invoices);
 delete from northfield_private.billing_attempts where invoice_id=any(invoices);
 delete from northfield_private.billing_invoices where id=any(invoices) and organization_id=org;
 delete from northfield_private.subscriptions where id=sub and organization_id=org;

 delete from northfield_private.founder_operations where input->>'org'=org::text or result->>'organization'=org::text;
 delete from northfield_private.founder_audit where organization_id=org;
 delete from northfield_private.founder_clients where organization_id=org and user_id=client;
 delete from public.memberships where organization_id=org and user_id=client;
 delete from public.organizations where id=org and name='Northfield care QA — synthetic only';
 -- Any unknown dependent records cause the final delete to fail and the transaction to roll back.
end $$;
commit;

-- Confirm after commit. All three counts must be zero.
select jsonb_build_object(
 'fixture_organizations',(select count(*) from public.organizations where id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
 'fixture_subscriptions',(select count(*) from northfield_private.subscriptions where id='81e72833-6c7f-4d34-8f8a-c9ac1919bb4f'),
 'fixture_invoices',(select count(*) from northfield_private.billing_invoices where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6')
) as northfield_cleanup_result;
