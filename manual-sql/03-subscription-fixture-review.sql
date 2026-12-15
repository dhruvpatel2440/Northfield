-- READ ONLY. Review the exact leftover QA fixture before considering cleanup.
-- No emails, credentials or bank references are returned.
begin read only;
select jsonb_build_object(
 'organization',(select jsonb_build_object('id',id,'name',name) from public.organizations where id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
 'subscription',(select jsonb_build_object('id',id,'plan_name',plan_name,'status',status,'amount_paise',amount_paise,'interval_months',interval_months,
   'synthetic_terms',terms like 'Synthetic test only. No actual sale or bank transfer.%')
   from northfield_private.subscriptions where id='81e72833-6c7f-4d34-8f8a-c9ac1919bb4f'),
 'invoices',(select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'number',i.number,'kind',i.kind,'status',i.status,'amount_paise',i.amount_paise,'refunded_paise',i.refunded_paise,
   'synthetic_lines',not exists(select 1 from jsonb_array_elements(i.lines) line where coalesce(line->>'title','') not like 'Starter · synthetic QA — no payment%' or coalesce(line->>'terms','') not like 'Synthetic test only. No actual sale or bank transfer.%'),
   'qa_credit_only',not exists(select 1 from northfield_private.billing_credits c where c.invoice_id=i.id and (c.credit_id not like 'QA-NO-BANK-TRANSFER-%' or c.reason not like 'Synthetic care QA only.%')))),'[]'::jsonb)
   from northfield_private.billing_invoices i where i.organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
 'unrelated_work_counts',jsonb_build_object(
  'projects',(select count(*) from public.space_projects where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
  'websites',(select count(*) from public.space_websites where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
  'tickets',(select count(*) from public.space_tickets where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'),
  'quotes',(select count(*) from northfield_private.billing_quotes where organization_id='72d0d361-bac7-4cac-82da-9613f30f26c6'))
) as northfield_fixture_review;
commit;
