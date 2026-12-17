-- Operator assignments are recorded with the actual database principal.
-- Schema only. Account-specific owner choices remain in manual-sql.
begin;
create table northfield_private.workspace_assignment_audit (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id),
 organization_id uuid not null references public.organizations(id),
 database_role name not null,
 source text not null check(source='owner_sql_editor'),
 action text not null check(action='assign_primary_workspace'),
 recorded_at timestamptz not null default now()
);
alter table northfield_private.workspace_assignment_audit enable row level security;
revoke all on northfield_private.workspace_assignment_audit from public,anon,authenticated,service_role;
commit;
