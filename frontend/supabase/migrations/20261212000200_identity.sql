create table public.founder_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role text not null check (role in ('owner','member')),
  primary key (user_id, organization_id)
);
alter table public.founder_admins enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
revoke all on public.founder_admins, public.organizations, public.memberships from anon, authenticated;
grant select on public.founder_admins, public.organizations, public.memberships to authenticated;
create policy own_admin on public.founder_admins for select to authenticated using (user_id = (select auth.uid()));
create policy own_membership on public.memberships for select to authenticated using (user_id = (select auth.uid()));
create policy member_organization on public.organizations for select to authenticated using (
  exists (select 1 from public.memberships m where m.organization_id = id and m.user_id = (select auth.uid()))
);
-- Founder assignments and memberships are provisioned only by a trusted database operator.

create function public.founder_intake()
returns table (id uuid, kind text, status text, created_at timestamptz, payload jsonb)
language sql stable security definer set search_path = ''
as $$
  select r.id, r.kind, r.status, r.created_at, r.payload
  from northfield_private.intake_requests r
  where exists (select 1 from public.founder_admins a where a.user_id = (select auth.uid()))
    and (select auth.jwt()->>'aal') = 'aal2'
  order by r.created_at desc limit 50
$$;
revoke all on function public.founder_intake() from public, anon;
grant execute on function public.founder_intake() to authenticated;
