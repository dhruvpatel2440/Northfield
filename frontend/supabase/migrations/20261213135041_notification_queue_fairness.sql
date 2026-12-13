-- Held local recipients must not starve authorized queued notifications.
create or replace function public.notification_service(p_action text,p_body jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare row northfield_private.notification_outbox%rowtype; allowed text[]; result jsonb:='[]'; budget integer; limit_count integer; origin text; event_state text;
begin
 if current_setting('role',true)<>'service_role' then return jsonb_build_object('status','denied'); end if;
 if p_action='claim' then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('northfield-notification-budget',0));
  if p_body->'allowed' is not null and p_body->'allowed'<>'null'::jsonb then select array_agg(lower(value)) into allowed from jsonb_array_elements_text(p_body->'allowed'); if allowed is null then allowed:=array[]::text[]; end if; end if;
  origin:=p_body->>'origin'; if origin is null or length(origin)>250 then return jsonb_build_object('status','invalid'); end if;
  limit_count:=least(3,greatest(1,coalesce((p_body->>'limit')::integer,3)));
  budget:=least(500,greatest(1,coalesce((p_body->>'daily_limit')::integer,100)))-(select count(*) from northfield_private.notification_outbox where last_attempt_at>=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC');
  update northfield_private.notification_outbox set state='uncertain',error_code='lease_expired',updated_at=now() where state='sending' and lease_until<now();
  if allowed is not null then
   update northfield_private.notification_outbox set state='held_local',error_code='local_allowlist',updated_at=now()
    where state in ('queued','retry') and not recipient_email=any(allowed);
  end if;
  for row in select * from northfield_private.notification_outbox where state in ('queued','retry','held_local') and next_at<=now()
    and (allowed is null or recipient_email=any(allowed)) order by created_at,id for update skip locked limit 100 loop
   if not northfield_private.notification_eligible(row.id) then update northfield_private.notification_outbox set state='cancelled',error_code='access_changed',updated_at=now() where id=row.id; continue; end if;
   if allowed is not null and not row.recipient_email=any(allowed) then update northfield_private.notification_outbox set state='held_local',error_code='local_allowlist',updated_at=now() where id=row.id; continue; end if;
   if budget<=0 or jsonb_array_length(result)>=limit_count then continue; end if;
   update northfield_private.notification_outbox set state='sending',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes',first_attempt_at=coalesce(first_attempt_at,now()),last_attempt_at=now(),app_origin=coalesce(app_origin,origin),error_code=null,updated_at=now() where id=row.id returning * into row;
   result:=result||jsonb_build_array((select jsonb_build_object('id',row.id,'email',row.recipient_email,'lease',row.lease_token,'kind',e.kind,'project_title',e.project_title,'revision',e.revision,'occurred_at',e.created_at,'app_origin',row.app_origin) from northfield_private.notification_events e where e.id=row.event_id));
   budget:=budget-1;
  end loop;
  return jsonb_build_object('status','ok','rows',result);
 elsif p_action='settle' then
  select * into row from northfield_private.notification_outbox where id=(p_body->>'id')::uuid for update;
  if not found or row.lease_token is distinct from (p_body->>'lease')::uuid then return jsonb_build_object('status','denied'); end if;
  if row.state in ('accepted','delivered','bounced','blocked') then return jsonb_build_object('status','ok'); end if;
  if p_body->>'state' not in ('accepted','retry','failed','uncertain') then return jsonb_build_object('status','invalid'); end if;
  update northfield_private.notification_outbox set state=case when p_body->>'state'='retry' and attempts>=5 then 'failed' else p_body->>'state' end,
   provider_id=coalesce(provider_id,nullif(p_body->>'provider_id','')),error_code=left(p_body->>'error_code',80),
   next_at=now()+make_interval(secs=>least(3600,greatest(30,coalesce((p_body->>'retry_after')::integer,60)))),updated_at=now() where id=row.id;
  return jsonb_build_object('status','ok');
 elsif p_action='reconcile' then
  for row in select * from northfield_private.notification_outbox where state in ('accepted','uncertain') and created_at>now()-interval '2 days' and (checked_at is null or checked_at<now()-interval '5 minutes') order by checked_at nulls first,id for update skip locked limit 3 loop
   update northfield_private.notification_outbox set checked_at=now() where id=row.id;
   result:=result||jsonb_build_array(jsonb_build_object('id',row.id,'email',row.recipient_email,'provider_id',row.provider_id));
  end loop;
  return jsonb_build_object('status','ok','rows',result);
 elsif p_action='event' then
  select * into row from northfield_private.notification_outbox where recipient_email=lower(p_body->>'email')
   and (provider_id=p_body->>'provider_id' or (id=nullif(p_body->>'outbox_id','')::uuid and provider_id is null and state in ('sending','uncertain'))) for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  event_state:=p_body->>'state'; if event_state not in ('accepted','delivered','bounced','blocked') then return jsonb_build_object('status','invalid'); end if;
  insert into northfield_private.notification_provider_events(event_key,outbox_id,event) values(left(p_body->>'event_key',250),row.id,event_state) on conflict do nothing;
  if not found then return jsonb_build_object('status','ok'); end if;
  update northfield_private.notification_outbox set provider_id=coalesce(provider_id,p_body->>'provider_id'),
   state=case when state='delivered' then state when event_state='delivered' then event_state when state in ('bounced','blocked') then state else event_state end,updated_at=now() where id=row.id;
  return jsonb_build_object('status','ok');
 end if;
 return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.notification_service(text,jsonb) from public,anon,authenticated;
grant execute on function public.notification_service(text,jsonb) to service_role;

