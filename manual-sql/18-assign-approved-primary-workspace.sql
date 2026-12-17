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

-- Approved by the owner in chat: dhruv is this client's primary workspace.
-- Run once in SQL Editor. The entire schema/data/audit operation is atomic.
do $$
declare
 client_id constant uuid:='03217a55-7f6b-437c-a922-111983b91326';
 primary_org constant uuid:='e1ee2b9b-3609-4955-aab0-0f904bfeb1c2';
 qa_org constant uuid:='e314be12-181c-4a5c-8b68-1602a847b857';
 existing_org uuid;
begin
 perform 1 from auth.users where id=client_id and email_confirmed_at is not null for update;
 if not found or exists(select 1 from public.founder_admins where user_id=client_id) then
  raise exception 'Client identity differs from owner-reviewed result';
 end if;
 perform 1 from public.memberships where user_id=client_id for update;
 if (select count(*) from public.memberships where user_id=client_id)<>2
   or not exists(select 1 from public.memberships m join public.organizations o on o.id=m.organization_id
     where m.user_id=client_id and m.organization_id=primary_org and m.role='owner' and o.name='dhruv')
   or not exists(select 1 from public.memberships m join public.organizations o on o.id=m.organization_id
     where m.user_id=client_id and m.organization_id=qa_org and m.role='owner') then
  raise exception 'Memberships differ from owner-reviewed result';
 end if;
 select organization_id into existing_org from northfield_private.account_workspaces where user_id=client_id for update;
 if existing_org is not null then raise exception 'Primary mapping already exists; inspect before changing it'; end if;
 insert into northfield_private.account_workspaces(user_id,organization_id) values(client_id,primary_org);
 insert into northfield_private.workspace_assignment_audit(user_id,organization_id,database_role,source,action)
 values(client_id,primary_org,current_user,'owner_sql_editor','assign_primary_workspace');
end $$;
commit;

-- Read-only confirmation after commit.
select jsonb_build_object(
 'user_id','03217a55-7f6b-437c-a922-111983b91326',
 'primary_organization',(select organization_id from northfield_private.account_workspaces where user_id='03217a55-7f6b-437c-a922-111983b91326'),
 'membership_count',(select count(*) from public.memberships where user_id='03217a55-7f6b-437c-a922-111983b91326'),
 'qa_owner_membership_retained',exists(select 1 from public.memberships where user_id='03217a55-7f6b-437c-a922-111983b91326' and organization_id='e314be12-181c-4a5c-8b68-1602a847b857' and role='owner'),
 'assignment_audit_count',(select count(*) from northfield_private.workspace_assignment_audit where user_id='03217a55-7f6b-437c-a922-111983b91326' and organization_id='e1ee2b9b-3609-4955-aab0-0f904bfeb1c2'),
 'audit_rls',(select relrowsecurity from pg_class where oid='northfield_private.workspace_assignment_audit'::regclass),
 'direct_audit_insert',has_table_privilege('authenticated','northfield_private.workspace_assignment_audit','INSERT')
) as northfield_primary_assignment_check;
