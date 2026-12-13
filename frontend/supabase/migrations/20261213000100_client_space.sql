-- Delivery records are written by studio operations and explicitly published.
create table public.space_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  title text not null check (length(title) between 1 and 160),
  scope text not null default '',
  status text not null default 'planning' check (status in ('planning','in_progress','review','complete')),
  revision integer not null default 1 check (revision > 0),
  published boolean not null default false,
  due_date date,
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);
create table public.space_milestones (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid not null,
  title text not null,
  position integer not null default 0,
  due_date date,
  completed boolean not null default false,
  foreign key (project_id, organization_id) references public.space_projects(id, organization_id)
);
create table public.space_updates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid not null,
  body text not null,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (project_id, organization_id) references public.space_projects(id, organization_id)
);
create table public.space_websites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  title text not null,
  live_url text,
  preview_url text,
  domain_status text not null default 'Pending setup',
  hosting_status text not null default 'Pending setup',
  renewal_date date,
  published boolean not null default false
);
create table public.space_feedback (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid not null,
  actor_id uuid not null references auth.users(id),
  revision integer not null check (revision > 0),
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (project_id, organization_id) references public.space_projects(id, organization_id)
);
create table public.space_approvals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  project_id uuid not null,
  actor_id uuid not null references auth.users(id),
  revision integer not null check (revision > 0),
  created_at timestamptz not null default now(),
  unique (project_id, revision),
  foreign key (project_id, organization_id) references public.space_projects(id, organization_id)
);
create table public.space_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id),
  actor_id uuid not null references auth.users(id),
  title text not null check (length(title) between 2 and 160),
  body text not null check (length(body) between 10 and 4000),
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);
create table public.space_ticket_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  ticket_id uuid not null,
  actor_id uuid not null references auth.users(id),
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (ticket_id, organization_id) references public.space_tickets(id, organization_id)
);
create table northfield_private.space_operations (
  actor_id uuid not null references auth.users(id),
  request_key uuid not null,
  input jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (actor_id, request_key)
);
alter table northfield_private.space_operations enable row level security;
revoke all on northfield_private.space_operations from public,anon,authenticated;

-- Invoker helpers reuse the caller's own membership RLS and avoid recursive policies.
create function public.space_member(p_org uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists(select 1 from public.memberships where organization_id=p_org and user_id=(select auth.uid()))
$$;
create function public.space_project_visible(p_project uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists(select 1 from public.space_projects where id=p_project)
$$;
revoke all on function public.space_member(uuid), public.space_project_visible(uuid) from public,anon;
grant execute on function public.space_member(uuid), public.space_project_visible(uuid) to authenticated;

alter table public.space_projects enable row level security;
alter table public.space_milestones enable row level security;
alter table public.space_updates enable row level security;
alter table public.space_websites enable row level security;
alter table public.space_feedback enable row level security;
alter table public.space_approvals enable row level security;
alter table public.space_tickets enable row level security;
alter table public.space_ticket_comments enable row level security;
revoke all on public.space_projects,public.space_milestones,public.space_updates,public.space_websites,
  public.space_feedback,public.space_approvals,public.space_tickets,public.space_ticket_comments from public,anon,authenticated;
grant select on public.space_projects,public.space_milestones,public.space_updates,public.space_websites,
  public.space_feedback,public.space_approvals,public.space_tickets,public.space_ticket_comments to authenticated;
create policy client_projects on public.space_projects for select to authenticated using (published and public.space_member(organization_id));
create policy client_milestones on public.space_milestones for select to authenticated using (public.space_member(organization_id) and public.space_project_visible(project_id));
create policy client_updates on public.space_updates for select to authenticated using (published and public.space_member(organization_id) and public.space_project_visible(project_id));
create policy client_websites on public.space_websites for select to authenticated using (published and public.space_member(organization_id));
create policy client_feedback on public.space_feedback for select to authenticated using (public.space_member(organization_id) and public.space_project_visible(project_id));
create policy client_approvals on public.space_approvals for select to authenticated using (public.space_member(organization_id) and public.space_project_visible(project_id));
create policy client_tickets on public.space_tickets for select to authenticated using (public.space_member(organization_id));
create policy client_comments on public.space_ticket_comments for select to authenticated using (public.space_member(organization_id));
create index space_projects_org on public.space_projects(organization_id,created_at);
create index space_milestones_org on public.space_milestones(organization_id,project_id,position);
create index space_updates_org on public.space_updates(organization_id,created_at);
create index space_websites_org on public.space_websites(organization_id);
create index space_feedback_org on public.space_feedback(organization_id,project_id,created_at);
create index space_approvals_org on public.space_approvals(organization_id,project_id);
create index space_tickets_org on public.space_tickets(organization_id,created_at);
create index space_comments_org on public.space_ticket_comments(organization_id,ticket_id,created_at);

create function public.space_action(p_org uuid,p_action text,p_record uuid,p_revision integer,p_body jsonb,p_request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := (select auth.uid());
  member_role text;
  project public.space_projects%rowtype;
  prior northfield_private.space_operations%rowtype;
  canonical jsonb := jsonb_build_object('org',p_org,'action',p_action,'record',p_record,'revision',p_revision,'body',p_body);
  result jsonb;
  record_id uuid;
begin
  -- Lock membership so concurrent revocation and writes have a consistent order.
  select role into member_role from public.memberships where user_id=actor and organization_id=p_org for share;
  if actor is null or member_role is null then return jsonb_build_object('status','denied'); end if;
  if p_request_key is null or p_body is null then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || p_request_key::text,0));
  select * into prior from northfield_private.space_operations where actor_id=actor and request_key=p_request_key;
  if found then
    if prior.input<>canonical then return jsonb_build_object('status','conflict'); end if;
    return prior.result;
  end if;
  if p_action in ('feedback','approve') then
    select * into project from public.space_projects where id=p_record and organization_id=p_org and published for update;
    if not found then return jsonb_build_object('status','denied'); end if;
    if p_revision is null or project.revision<>p_revision or project.status<>'review' then return jsonb_build_object('status','stale'); end if;
    if p_action='approve' then
      if member_role<>'owner' then return jsonb_build_object('status','denied'); end if;
      insert into public.space_approvals(organization_id,project_id,actor_id,revision) values(p_org,p_record,actor,p_revision)
        on conflict(project_id,revision) do nothing returning id into record_id;
      if record_id is null then select id into record_id from public.space_approvals where project_id=p_record and revision=p_revision; end if;
    else
      if length(trim(p_body->>'body')) not between 1 and 4000 or p_body->>'body' is null then return jsonb_build_object('status','invalid'); end if;
      insert into public.space_feedback(organization_id,project_id,actor_id,revision,body) values(p_org,p_record,actor,p_revision,trim(p_body->>'body')) returning id into record_id;
    end if;
  elsif p_action='ticket' then
    if p_body->>'title' is null or p_body->>'body' is null or length(trim(p_body->>'title')) not between 2 and 160 or length(trim(p_body->>'body')) not between 10 and 4000 then return jsonb_build_object('status','invalid'); end if;
    insert into public.space_tickets(organization_id,actor_id,title,body) values(p_org,actor,trim(p_body->>'title'),trim(p_body->>'body')) returning id into record_id;
  elsif p_action='comment' then
    perform 1 from public.space_tickets where id=p_record and organization_id=p_org and status in ('open','in_progress') for update;
    if not found then return jsonb_build_object('status','denied'); end if;
    if p_body->>'body' is null or length(trim(p_body->>'body')) not between 1 and 4000 then return jsonb_build_object('status','invalid'); end if;
    insert into public.space_ticket_comments(organization_id,ticket_id,actor_id,body) values(p_org,p_record,actor,trim(p_body->>'body')) returning id into record_id;
  else return jsonb_build_object('status','invalid');
  end if;
  result := jsonb_build_object('status','saved','id',record_id);
  insert into northfield_private.space_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
  return result;
end; $$;
revoke all on function public.space_action(uuid,text,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.space_action(uuid,text,uuid,integer,jsonb,uuid) to authenticated;
