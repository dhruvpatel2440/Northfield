begin;
-- Scope is derived from trusted membership and the Module 01 primary mapping.
create function public.client_workspace_id() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); target uuid; total integer;
begin
 if not exists(select 1 from auth.users where id=actor and email_confirmed_at is not null) then return null; end if;
 select organization_id into target from northfield_private.account_workspaces where user_id=actor;
 if found then
  if exists(select 1 from public.memberships where user_id=actor and organization_id=target) then return target; end if;
  return null;
 end if;
 select count(*),min(organization_id::text)::uuid into total,target from public.memberships where user_id=actor;
 return case when total=1 then target else null end;
end $$;
revoke all on function public.client_workspace_id() from public,anon;
grant execute on function public.client_workspace_id() to authenticated;
alter policy member_organization on public.organizations using (id=public.client_workspace_id());
create function northfield_private.client_scope_admin() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.founder_admins where user_id=auth.uid()) and northfield_private.founder_mfa_satisfied()
$$;
revoke all on function northfield_private.client_scope_admin() from public,anon,authenticated;
create function northfield_private.client_invoice_scope(p_invoice uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from northfield_private.billing_invoices i where i.id=p_invoice and
  ((i.kind='market' and i.buyer_id=auth.uid()) or
   (i.organization_id=public.client_workspace_id() and exists(select 1 from public.memberships m where m.user_id=auth.uid() and m.organization_id=i.organization_id and m.role='owner'))))
$$;
revoke all on function northfield_private.client_invoice_scope(uuid) from public,anon,authenticated;
create or replace function public.space_member(p_org uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select p_org=public.client_workspace_id() and exists(select 1 from public.memberships where organization_id=p_org and user_id=auth.uid())
$$;
revoke all on function public.space_member(uuid) from public,anon;
grant execute on function public.space_member(uuid) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.space_action(uuid,text,uuid,integer,jsonb,uuid) rename to module02_space_action;
alter function public.module02_space_action(uuid,text,uuid,integer,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module02_space_action(uuid,text,uuid,integer,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.space_action(p_org uuid,p_action text,p_record uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if not northfield_private.client_scope_admin() and (primary_org is null or p_org is distinct from primary_org) then return jsonb_build_object('status','denied'); end if;
 return northfield_private.module02_space_action(p_org,p_action,p_record,p_revision,p_body,p_request_key);
end $$;
revoke all on function public.space_action(uuid,text,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.space_action(uuid,text,uuid,integer,jsonb,uuid) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.design_workspace(uuid,boolean) rename to module02_design_workspace;
alter function public.module02_design_workspace(uuid,boolean) set schema northfield_private;
revoke all on function northfield_private.module02_design_workspace(uuid,boolean) from public,anon,authenticated,service_role;
create function public.design_workspace(p_org uuid default null,p_founder boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if not northfield_private.client_scope_admin() and (primary_org is null or p_org is distinct from primary_org) then return jsonb_build_object('status','denied'); end if;
 return northfield_private.module02_design_workspace(p_org,p_founder);
end $$;
revoke all on function public.design_workspace(uuid,boolean) from public,anon;
grant execute on function public.design_workspace(uuid,boolean) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.design_action(text,uuid,jsonb,uuid,boolean) rename to module02_design_action;
alter function public.module02_design_action(text,uuid,jsonb,uuid,boolean) set schema northfield_private;
revoke all on function northfield_private.module02_design_action(text,uuid,jsonb,uuid,boolean) from public,anon,authenticated,service_role;
create function public.design_action(p_action text,p_org uuid,p_body jsonb,p_request_key uuid,p_founder boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if not northfield_private.client_scope_admin() and (primary_org is null or p_org is distinct from primary_org) then return jsonb_build_object('status','denied'); end if;
 return northfield_private.module02_design_action(p_action,p_org,p_body,p_request_key,p_founder);
end $$;
revoke all on function public.design_action(text,uuid,jsonb,uuid,boolean) from public,anon;
grant execute on function public.design_action(text,uuid,jsonb,uuid,boolean) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.site_metrics(uuid) rename to module02_site_metrics;
alter function public.module02_site_metrics(uuid) set schema northfield_private;
revoke all on function northfield_private.module02_site_metrics(uuid) from public,anon,authenticated,service_role;
create function public.site_metrics(p_org uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if not northfield_private.client_scope_admin() and (primary_org is null or p_org is distinct from primary_org) then return jsonb_build_object('status','denied'); end if;
 return northfield_private.module02_site_metrics(p_org);
end $$;
revoke all on function public.site_metrics(uuid) from public,anon;
grant execute on function public.site_metrics(uuid) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.project_files(text,uuid,uuid,jsonb,uuid,boolean) rename to module02_project_files;
alter function public.module02_project_files(text,uuid,uuid,jsonb,uuid,boolean) set schema northfield_private;
revoke all on function northfield_private.module02_project_files(text,uuid,uuid,jsonb,uuid,boolean) from public,anon,authenticated,service_role;
create function public.project_files(p_action text,p_project uuid,p_file uuid default null,p_body jsonb default '{}',p_request_key uuid default null,p_founder boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if not northfield_private.client_scope_admin() and (primary_org is null or not exists(select 1 from public.space_projects where id=p_project and organization_id=primary_org and published)) then return jsonb_build_object('status','denied'); end if;
 return northfield_private.module02_project_files(p_action,p_project,p_file,p_body,p_request_key,p_founder);
end $$;
revoke all on function public.project_files(text,uuid,uuid,jsonb,uuid,boolean) from public,anon;
grant execute on function public.project_files(text,uuid,uuid,jsonb,uuid,boolean) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.subscription_workspace(boolean,uuid) rename to module02_subscription_workspace;
alter function public.module02_subscription_workspace(boolean,uuid) set schema northfield_private;
revoke all on function northfield_private.module02_subscription_workspace(boolean,uuid) from public,anon,authenticated,service_role;
create function public.subscription_workspace(p_founder boolean default false,p_org uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if northfield_private.client_scope_admin() then return northfield_private.module02_subscription_workspace(p_founder,p_org); end if;
 if p_founder or (p_org is not null and p_org is distinct from primary_org) then return jsonb_build_object('status','denied'); end if;
 if primary_org is null then return jsonb_build_object('status','ok','organizations','[]'::jsonb,'rows','[]'::jsonb,'plans','[]'::jsonb); end if;
 return northfield_private.module02_subscription_workspace(false,primary_org);
end $$;
revoke all on function public.subscription_workspace(boolean,uuid) from public,anon;
grant execute on function public.subscription_workspace(boolean,uuid) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) rename to module02_subscription_action;
alter function public.module02_subscription_action(text,uuid,uuid,integer,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module02_subscription_action(text,uuid,uuid,integer,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.subscription_action(p_action text,p_id uuid,p_org uuid,p_revision integer,p_body jsonb,p_request_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if not northfield_private.client_scope_admin() and (primary_org is null or (p_org is not null and p_org is distinct from primary_org) or (p_id is not null and not exists(select 1 from northfield_private.subscriptions where id=p_id and organization_id=primary_org))) then return jsonb_build_object('status','denied'); end if;
 return northfield_private.module02_subscription_action(p_action,p_id,p_org,p_revision,p_body,p_request_key);
end $$;
revoke all on function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.subscription_action(text,uuid,uuid,integer,jsonb,uuid) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.billing_read(boolean,uuid,uuid) rename to module02_billing_read;
alter function public.module02_billing_read(boolean,uuid,uuid) set schema northfield_private;
revoke all on function northfield_private.module02_billing_read(boolean,uuid,uuid) from public,anon,authenticated,service_role;
create function public.billing_read(p_founder boolean default false,p_org uuid default null,p_invoice uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if northfield_private.client_scope_admin() then return northfield_private.module02_billing_read(p_founder,p_org,p_invoice); end if;
 if p_founder or (p_org is not null and p_org is distinct from primary_org) or
   (p_invoice is not null and not northfield_private.client_invoice_scope(p_invoice)) then return jsonb_build_object('status','denied'); end if;
 result:=northfield_private.module02_billing_read(false,primary_org,p_invoice);
 if result->>'status'<>'ok' then return result; end if;
 -- Buyer packs stay account-scoped; organisation invoices stay in the primary workspace.
 result:=jsonb_set(result,'{invoices}',coalesce((select jsonb_agg(item order by position) from jsonb_array_elements(result->'invoices') with ordinality as entries(item,position) where northfield_private.client_invoice_scope((item->>'id')::uuid)),'[]'));
 result:=jsonb_set(result,'{attempts}',coalesce((select jsonb_agg(item order by position) from jsonb_array_elements(result->'attempts') with ordinality as entries(item,position) where northfield_private.client_invoice_scope((item->>'invoice_id')::uuid)),'[]'));
 result:=jsonb_set(result,'{refunds}',coalesce((select jsonb_agg(item order by position) from jsonb_array_elements(result->'refunds') with ordinality as entries(item,position) where northfield_private.client_invoice_scope((item->>'invoice_id')::uuid)),'[]'));
 return result;
end $$;
revoke all on function public.billing_read(boolean,uuid,uuid) from public,anon;
grant execute on function public.billing_read(boolean,uuid,uuid) to authenticated;

-- Retain the installed business implementation behind the scope boundary.
alter function public.billing_action(text,uuid,uuid,jsonb,uuid) rename to module02_billing_action;
alter function public.module02_billing_action(text,uuid,uuid,jsonb,uuid) set schema northfield_private;
revoke all on function northfield_private.module02_billing_action(text,uuid,uuid,jsonb,uuid) from public,anon,authenticated,service_role;
create function public.billing_action(p_action text,p_invoice uuid,p_org uuid,p_body jsonb,p_request_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare primary_org uuid:=public.client_workspace_id(); result jsonb;
begin
 if not northfield_private.client_scope_admin() and ((p_org is not null and p_org is distinct from primary_org) or (p_invoice is not null and not northfield_private.client_invoice_scope(p_invoice))) then return jsonb_build_object('status','denied'); end if;
 return northfield_private.module02_billing_action(p_action,p_invoice,p_org,p_body,p_request_key);
end $$;
revoke all on function public.billing_action(text,uuid,uuid,jsonb,uuid) from public,anon;
grant execute on function public.billing_action(text,uuid,uuid,jsonb,uuid) to authenticated;

commit;
