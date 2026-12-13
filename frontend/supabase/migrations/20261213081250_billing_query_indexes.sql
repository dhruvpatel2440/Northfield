-- Cover the billing foreign keys and the chronological review/outbox queues.
create index billing_attempts_invoice_created on northfield_private.billing_attempts(invoice_id,created_at desc);
create index billing_attempts_actor on northfield_private.billing_attempts(actor_id);
create index billing_credits_verifier on northfield_private.billing_credits(verifier_id);
create index billing_sources_invoice on northfield_private.billing_entitlement_sources(invoice_id);
create index billing_sources_slug on northfield_private.billing_entitlement_sources(slug);
create index billing_events_actor on northfield_private.billing_events(actor_id);
create index billing_events_invoice on northfield_private.billing_events(invoice_id);
create index billing_events_created on northfield_private.billing_events(created_at desc);
create index billing_outbox_invoice on northfield_private.billing_outbox(invoice_id);
create index billing_outbox_queue on northfield_private.billing_outbox(status,created_at);
create index billing_quotes_org_created on northfield_private.billing_quotes(organization_id,created_at desc);
create index billing_quotes_project_org on northfield_private.billing_quotes(project_id,organization_id);
create index billing_refunds_actor on northfield_private.billing_refunds(actor_id);
create index billing_refunds_invoice on northfield_private.billing_refunds(invoice_id);
