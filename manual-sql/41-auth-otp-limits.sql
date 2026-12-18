begin;

create table northfield_private.auth_otp_limits (
  id text primary key,
  attempts integer not null,
  expires_at timestamptz not null
);
create index auth_otp_limits_expires_idx
  on northfield_private.auth_otp_limits (expires_at);
alter table northfield_private.auth_otp_limits enable row level security;
revoke all on northfield_private.auth_otp_limits from public, anon, authenticated, service_role;

create function public.consume_auth_otp_limit(p_id text, p_action text, p_global text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  checked_at timestamptz := pg_catalog.clock_timestamp();
  total integer;
begin
  if p_id is null or p_id !~ '^[0-9a-f]{64}$'
     or p_action is null or p_action not in ('send', 'verify')
     or (p_action = 'send' and (p_global is null or p_global !~ '^[0-9a-f]{64}$' or p_global = p_id))
     or (p_action = 'verify' and p_global is not null) then
    return false;
  end if;

  delete from northfield_private.auth_otp_limits
    where id in (
      select id from northfield_private.auth_otp_limits
      where expires_at <= checked_at
      order by expires_at, id
      limit 100 for update skip locked
    );

  insert into northfield_private.auth_otp_limits as counter values
    (p_id, 1, checked_at + interval '10 minutes')
  on conflict (id) do update
    set attempts = case when counter.expires_at <= checked_at then 1 else least(counter.attempts + 1, 9) end,
        expires_at = greatest(counter.expires_at, case when counter.expires_at <= checked_at then excluded.expires_at else counter.expires_at end)
  returning attempts into total;
  if p_action = 'verify' then
    return total <= 8;
  end if;
  if total > 3 then
    return false;
  end if;

  insert into northfield_private.auth_otp_limits as counter values
    (p_global, 1, checked_at + interval '10 minutes')
  on conflict (id) do update
    set attempts = case when counter.expires_at <= checked_at then 1 else least(counter.attempts + 1, 21) end,
        expires_at = greatest(counter.expires_at, case when counter.expires_at <= checked_at then excluded.expires_at else counter.expires_at end)
  returning attempts into total;
  return total <= 20;
end;
$$;

revoke all on function public.consume_auth_otp_limit(text, text, text) from public, anon, authenticated;
grant execute on function public.consume_auth_otp_limit(text, text, text) to service_role;

commit;
