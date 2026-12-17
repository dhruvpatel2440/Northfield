begin;
create table northfield_private.account_workspaces (
 user_id uuid primary key references auth.users(id) on delete cascade,
 organization_id uuid not null references public.organizations(id),
 created_at timestamptz not null default now()
);
alter table northfield_private.account_workspaces enable row level security;
revoke all on northfield_private.account_workspaces from public, anon, authenticated;
create table northfield_private.recovery_uses (
 nonce uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table northfield_private.recovery_uses enable row level security;
revoke all on northfield_private.recovery_uses from public,anon,authenticated;
create function public.consume_recovery(p_nonce uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then return false; end if;
 insert into northfield_private.recovery_uses values(p_nonce,auth.uid(),now()) on conflict do nothing;
 return found;
end $$;
revoke all on function public.consume_recovery(uuid) from public,anon;
grant execute on function public.consume_recovery(uuid) to authenticated;
create function public.account_workspace() returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); account auth.users; target uuid; total integer; business text;
begin
 if actor is null then return jsonb_build_object('status','denied'); end if;
 -- Serialize concurrent onboarding, including Auth updates which link pending contacts.
 select * into account from auth.users where id=actor for update;
 if account.email_confirmed_at is null then return jsonb_build_object('status','denied'); end if;
 if exists(select 1 from public.founder_admins where user_id=actor) then return jsonb_build_object('status','founder'); end if;
 select organization_id into target from northfield_private.account_workspaces where user_id=actor;
 if target is not null then
  if exists(select 1 from public.memberships where user_id=actor and organization_id=target) then
   return jsonb_build_object('status','ready','organization',target);
  end if;
  return jsonb_build_object('status','assignment_required');
 end if;
 select count(*),min(organization_id::text)::uuid into total,target from public.memberships where user_id=actor;
 if total>1 then return jsonb_build_object('status','assignment_required'); end if;
 if total=0 then
  business:=trim(coalesce(account.raw_user_meta_data->>'business_name',''));
  if length(business) not between 1 and 100 or length(trim(coalesce(account.raw_user_meta_data->>'full_name',''))) not between 2 and 100
    or coalesce(account.raw_user_meta_data->>'phone','') !~ '^\+?[0-9]{7,15}$' then
   return jsonb_build_object('status','profile_required');
  end if;
  insert into public.organizations(name) values(business) returning id into target;
  insert into public.memberships values(actor,target,'owner');
 end if;
 insert into northfield_private.account_workspaces(user_id,organization_id) values(actor,target);
 return jsonb_build_object('status','ready','organization',target);
end $$;
revoke all on function public.account_workspace() from public,anon;
grant execute on function public.account_workspace() to authenticated;
commit;
