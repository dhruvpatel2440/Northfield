-- READ ONLY. Run only after 01 confirms pg_cron is installed.
-- Checks existing configuration; does not trigger, create, change or disable jobs.
begin read only;
select jsonb_build_object(
 'jobs',(select coalesce(jsonb_agg(jsonb_build_object('jobid',jobid,'jobname',jobname,'schedule',schedule,'active',active)),'[]'::jsonb)
   from cron.job where jobname='northfield-subscription-lifecycle'),
 'recent_runs',(select coalesce(jsonb_agg(to_jsonb(r) order by r.start_time desc),'[]'::jsonb) from (
   select d.status,d.start_time,d.end_time,d.return_message from cron.job_run_details d join cron.job j on j.jobid=d.jobid
   where j.jobname='northfield-subscription-lifecycle' order by d.start_time desc limit 5) r)
) as northfield_scheduler_check;
commit;
