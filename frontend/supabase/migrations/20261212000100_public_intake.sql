create schema northfield_private;
revoke all on schema northfield_private from public, anon, authenticated, service_role;

create table northfield_private.intake_requests (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  request_key uuid not null unique,
  kind text not null check (kind in ('brief', 'booking')),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  status text not null default 'new' check (status in ('new', 'contacted', 'confirmed', 'closed')),
  created_at timestamptz not null default now()
);
create index intake_queue_idx on northfield_private.intake_requests (kind, status, created_at);

create table northfield_private.intake_outbox (
  request_id uuid not null references northfield_private.intake_requests(id),
  event text not null check (event in ('visitor_receipt', 'founder_notification')),
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key (request_id, event)
);
create index intake_outbox_pending_idx on northfield_private.intake_outbox (created_at) where sent_at is null;

create table northfield_private.intake_limits (
  window_start timestamptz not null,
  bucket text not null,
  hits integer not null check (hits > 0),
  primary key (window_start, bucket)
);

alter table northfield_private.intake_requests enable row level security;
alter table northfield_private.intake_outbox enable row level security;
alter table northfield_private.intake_limits enable row level security;
revoke all on all tables in schema northfield_private from public, anon, authenticated, service_role;

create function public.northfield_submit_intake(
  p_request_key uuid, p_kind text, p_payload jsonb, p_contact text, p_network text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous northfield_private.intake_requests%rowtype;
  request_id uuid;
  current_window timestamptz := pg_catalog.date_bin(interval '10 minutes', now(), timestamptz '2000-01-01 UTC');
  bucket_id text;
  hit_count integer;
  max_hits integer;
begin
  -- Serialise retries for one request key before checking for an existing row.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request_key::text, 0));
  select * into previous from northfield_private.intake_requests where request_key = p_request_key;
  if found then
    if previous.kind <> p_kind or previous.payload <> p_payload then
      return pg_catalog.jsonb_build_object('status', 'conflict');
    end if;
    return pg_catalog.jsonb_build_object('status', 'accepted', 'id', previous.id);
  end if;

  -- Always take buckets in the same order. A capped bucket never increments further.
  foreach bucket_id in array array['contact:' || p_contact, 'network:' || p_network, 'global'] loop
    if bucket_id is null then continue; end if;
    max_hits := case when bucket_id = 'global' then 80 when bucket_id like 'network:%' then 16 else 5 end;
    insert into northfield_private.intake_limits as limits (window_start, bucket, hits)
      values (current_window, bucket_id, 1)
      on conflict (window_start, bucket) do update set hits = limits.hits + 1
      where limits.hits < max_hits returning hits into hit_count;
    if hit_count is null then
      return pg_catalog.jsonb_build_object('status', 'throttled');
    end if;
  end loop;

  insert into northfield_private.intake_requests (request_key, kind, payload)
    values (p_request_key, p_kind, p_payload) returning id into request_id;
  insert into northfield_private.intake_outbox (request_id, event)
    values (request_id, 'visitor_receipt'), (request_id, 'founder_notification');
  return pg_catalog.jsonb_build_object('status', 'accepted', 'id', request_id);
end;
$$;

revoke all on function public.northfield_submit_intake(uuid, text, jsonb, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.northfield_submit_intake(uuid, text, jsonb, text, text) to service_role;
