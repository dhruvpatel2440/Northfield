-- Durable lifecycle checks; Brevo credentials stay in the local/server dispatcher.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
select cron.schedule('northfield-subscription-lifecycle','*/5 * * * *',$job$begin; set local role service_role; select public.subscription_service(); commit;$job$);
