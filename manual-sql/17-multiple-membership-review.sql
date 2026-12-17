-- Optional read-only review after Module 02 validation.
-- Returns identifiers, workspace names and roles only.
-- Includes founder accounts so the owner can distinguish console-only use.
with ambiguous as (
 select m.user_id
 from public.memberships m
 left join northfield_private.account_workspaces a on a.user_id=m.user_id
 where a.user_id is null
 group by m.user_id
 having count(*)>1
)
select coalesce(jsonb_agg(jsonb_build_object(
 'user_id',a.user_id,
 'founder',exists(select 1 from public.founder_admins f where f.user_id=a.user_id),
 'email_verified',u.email_confirmed_at is not null,
 'memberships',(select jsonb_agg(jsonb_build_object(
   'organization_id',m.organization_id,
   'organization_name',o.name,
   'role',m.role
 ) order by o.name,m.organization_id)
 from public.memberships m join public.organizations o on o.id=m.organization_id
 where m.user_id=a.user_id)
) order by a.user_id),'[]'::jsonb) as northfield_multiple_membership_review
from ambiguous a join auth.users u on u.id=a.user_id;
