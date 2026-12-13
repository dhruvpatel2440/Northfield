-- Review history remains immutable and scoped by existing membership RLS.
alter table public.space_projects add column preview_url text
  check(preview_url is null or (length(preview_url)<=2048 and preview_url ~ '^https://[^/@[:space:]]+([/?#][^[:space:]]*)?$'));
-- Historical updates have no reliable revision; do not invent one.
alter table public.space_updates add column revision integer check(revision>0);

create or replace function public.founder_workspace(p_org uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not exists(select 1 from public.founder_admins where user_id=(select auth.uid()))
    or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
  return jsonb_build_object('status','ok',
    'clients',coalesce((select jsonb_agg(to_jsonb(r)) from (select c.id,c.organization_id,c.name,c.email,c.phone,c.company,c.role,exists(select 1 from public.memberships m where m.organization_id=c.organization_id and m.user_id=c.user_id) as connected from northfield_private.founder_clients c where p_org is null or c.organization_id=p_org order by c.created_at desc,c.id limit 100) r),'[]'::jsonb),
    'organizations',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,name from public.organizations order by created_at desc,id limit 100) r),'[]'::jsonb),
    'projects',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,organization_id,title,scope,status,revision,published,due_date,preview_url from public.space_projects where p_org is null or organization_id=p_org order by created_at desc,id limit 100) r),'[]'::jsonb),
    'memberships',coalesce((select jsonb_agg(to_jsonb(r)) from (select m.user_id,m.organization_id,m.role,u.email from public.memberships m join auth.users u on u.id=m.user_id where p_org is null or m.organization_id=p_org order by m.organization_id,m.user_id limit 100) r),'[]'::jsonb),
    'feedback',coalesce((select jsonb_agg(to_jsonb(r)) from (select f.id,f.organization_id,f.project_id,f.actor_id,f.revision,f.body,f.created_at,u.email as actor_email from public.space_feedback f join auth.users u on u.id=f.actor_id where p_org is null or f.organization_id=p_org order by f.created_at desc,f.id limit 100) r),'[]'::jsonb),
    'approvals',coalesce((select jsonb_agg(to_jsonb(r)) from (select a.id,a.organization_id,a.project_id,a.actor_id,a.revision,a.created_at,u.email as actor_email from public.space_approvals a join auth.users u on u.id=a.actor_id where p_org is null or a.organization_id=p_org order by a.created_at desc,a.id limit 100) r),'[]'::jsonb),
    'milestones',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,organization_id,project_id,title,completed,position,due_date from public.space_milestones where p_org is null or organization_id=p_org order by project_id,position,id limit 100) r),'[]'::jsonb),
    'updates',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,organization_id,project_id,body,published,revision,created_at from public.space_updates where p_org is null or organization_id=p_org order by created_at desc,id limit 100) r),'[]'::jsonb),
    'tickets',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,organization_id,title,body,status,created_at from public.space_tickets where p_org is null or organization_id=p_org order by created_at desc,id limit 100) r),'[]'::jsonb),
    'comments',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,ticket_id,organization_id,body,created_at from public.space_ticket_comments where p_org is null or organization_id=p_org order by created_at desc,id limit 100) r),'[]'::jsonb),
    'audit',coalesce((select jsonb_agg(to_jsonb(r)) from (select * from northfield_private.founder_audit where p_org is null or organization_id=p_org order by created_at desc,id limit 100) r),'[]'::jsonb));
end $$;
revoke all on function public.founder_workspace(uuid) from public,anon;
grant execute on function public.founder_workspace(uuid) to authenticated;

create or replace function public.founder_action(p_action text,p_org uuid,p_record uuid,p_revision integer,p_body jsonb,p_request_key uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := (select auth.uid());
  prior northfield_private.founder_operations%rowtype;
  canonical jsonb := jsonb_build_object('action',p_action,'org',p_org,'record',p_record,'revision',p_revision,'body',p_body);
  record_id uuid; org_id uuid:=p_org; target_user uuid; project public.space_projects%rowtype; result jsonb;
begin
  perform 1 from public.founder_admins where user_id=actor for share;
  if not found or not northfield_private.founder_mfa_satisfied() then return jsonb_build_object('status','denied'); end if;
  if p_request_key is null or jsonb_typeof(p_body) <> 'object' or p_body is null then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
  select * into prior from northfield_private.founder_operations where actor_id=actor and request_key=p_request_key;
  if found then
    if prior.input=canonical then return prior.result; end if;
    return jsonb_build_object('status','conflict');
  end if;
  if p_action in ('create_project','save_project') and nullif(p_body->>'preview_url','') is not null then
    if jsonb_typeof(p_body->'preview_url') is distinct from 'string' or length(p_body->>'preview_url')>2048 or (p_body->>'preview_url') !~ '^https://[^/@[:space:]]+([/?#][^[:space:]]*)?$' then return jsonb_build_object('status','invalid'); end if;
  end if;
  if p_action='create_client' then
    if coalesce(length(trim(p_body->>'name')),0) not between 2 and 100
      or coalesce(length(p_body->>'email'),0) not between 3 and 160
      or trim(p_body->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      or coalesce(length(p_body->>'phone'),0)>40 or coalesce(length(p_body->>'company'),0)>100
      or coalesce(p_body->>'role','') not in ('owner','member') then return jsonb_build_object('status','invalid'); end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('client:'||lower(trim(p_body->>'email')),0));
    if org_id is null then
      if exists(select 1 from northfield_private.founder_clients where email=lower(trim(p_body->>'email'))) then return jsonb_build_object('status','conflict'); end if;
      insert into public.organizations(name) values(coalesce(nullif(trim(p_body->>'company'),''),trim(p_body->>'name'))) returning id into org_id;
    else
      perform 1 from public.organizations where id=org_id for share;
      if not found then return jsonb_build_object('status','missing'); end if;
      if exists(select 1 from northfield_private.founder_clients where organization_id=org_id and email=lower(trim(p_body->>'email'))) then return jsonb_build_object('status','conflict'); end if;
    end if;
    select id into target_user from auth.users where lower(email)=lower(trim(p_body->>'email')) and email_confirmed_at is not null for share;
    if target_user is not null then
      -- Never silently change an existing membership's role.
      if exists(select 1 from public.memberships where user_id=target_user and organization_id=org_id and role<>p_body->>'role') then return jsonb_build_object('status','conflict'); end if;
      insert into public.memberships(user_id,organization_id,role) values(target_user,org_id,p_body->>'role') on conflict do nothing;
    end if;
    insert into northfield_private.founder_clients(organization_id,name,email,phone,company,role,user_id)
      values(org_id,trim(p_body->>'name'),lower(trim(p_body->>'email')),coalesce(trim(p_body->>'phone'),''),coalesce(trim(p_body->>'company'),''),p_body->>'role',target_user) returning id into record_id;
  elsif p_action='create_organization' then
    if coalesce(length(trim(p_body->>'name')),0) not between 2 and 100 then return jsonb_build_object('status','invalid'); end if;
    insert into public.organizations(name) values(trim(p_body->>'name')) returning id into org_id;
    record_id:=org_id;
  else
    perform 1 from public.organizations where id=org_id for share;
    if not found then return jsonb_build_object('status','missing'); end if;
    if p_action='save_client' then
      if coalesce(length(trim(p_body->>'name')),0) not between 2 and 100 or coalesce(length(p_body->>'phone'),0)>40 or coalesce(length(p_body->>'company'),0)>100 then return jsonb_build_object('status','invalid'); end if;
      update northfield_private.founder_clients set name=trim(p_body->>'name'),phone=coalesce(trim(p_body->>'phone'),''),company=coalesce(trim(p_body->>'company'),'') where id=p_record and organization_id=org_id returning id into record_id;
      if not found then return jsonb_build_object('status','missing'); end if;
    elsif p_action='remove_client' then
      select user_id into target_user from northfield_private.founder_clients where id=p_record and organization_id=org_id for update;
      if not found then return jsonb_build_object('status','missing'); end if;
      delete from public.memberships where organization_id=org_id and user_id=target_user;
      delete from northfield_private.founder_clients where id=p_record and organization_id=org_id;
      record_id:=p_record;
    elsif p_action='add_client' then
      if coalesce(p_body->>'role','') not in ('owner','member') or coalesce(length(p_body->>'email'),0) not between 3 and 160 then return jsonb_build_object('status','invalid'); end if;
      select id into target_user from auth.users where lower(email)=lower(trim(p_body->>'email')) and email_confirmed_at is not null;
      if target_user is null then return jsonb_build_object('status','unverified'); end if;
      -- Adding cannot silently replace an existing owner's role.
      insert into public.memberships(user_id,organization_id,role) values(target_user,org_id,p_body->>'role') on conflict do nothing;
      if exists(select 1 from public.memberships where user_id=target_user and organization_id=org_id and role<>p_body->>'role') then return jsonb_build_object('status','conflict'); end if;
      insert into northfield_private.founder_clients(organization_id,name,email,role,user_id)
        values(org_id,case when length(split_part(p_body->>'email','@',1))>=2 then left(split_part(p_body->>'email','@',1),100) else 'Client' end,lower(trim(p_body->>'email')),p_body->>'role',target_user) on conflict(organization_id,email) do nothing;
      record_id:=target_user;
    elsif p_action='create_project' then
      if coalesce(length(trim(p_body->>'title')),0) not between 2 and 160 or coalesce(length(p_body->>'scope'),0)>10000 then return jsonb_build_object('status','invalid'); end if;
      if p_body ? 'published' and jsonb_typeof(p_body->'published') is distinct from 'boolean' then return jsonb_build_object('status','invalid'); end if;
      insert into public.space_projects(organization_id,title,scope,due_date,published,preview_url) values(org_id,trim(p_body->>'title'),coalesce(p_body->>'scope',''),nullif(p_body->>'due_date','')::date,coalesce((p_body->>'published')::boolean,false),nullif(p_body->>'preview_url','')) returning id into record_id;
    elsif p_action in ('save_project','add_milestone','publish_update') then
      select * into project from public.space_projects where id=p_record and organization_id=org_id for update;
      if not found then return jsonb_build_object('status','missing'); end if;
      if project.revision is distinct from p_revision then return jsonb_build_object('status','stale'); end if;
      if p_action='save_project' then
        if coalesce(length(trim(p_body->>'title')),0) not between 2 and 160 or coalesce(length(p_body->>'scope'),0)>10000 or coalesce(p_body->>'status','') not in ('planning','in_progress','review','complete') or jsonb_typeof(p_body->'published') is distinct from 'boolean' then return jsonb_build_object('status','invalid'); end if;
        update public.space_projects set title=trim(p_body->>'title'),scope=coalesce(p_body->>'scope',''),status=p_body->>'status',published=(p_body->>'published')::boolean,due_date=nullif(p_body->>'due_date','')::date,preview_url=case when p_body ? 'preview_url' then nullif(p_body->>'preview_url','') else preview_url end,revision=revision+1 where id=project.id;
        record_id:=project.id;
      elsif p_action='add_milestone' then
        if coalesce(length(trim(p_body->>'title')),0) not between 2 and 160 then return jsonb_build_object('status','invalid'); end if;
        insert into public.space_milestones(organization_id,project_id,title,due_date,position) values(org_id,project.id,trim(p_body->>'title'),nullif(p_body->>'due_date','')::date,(select coalesce(max(position),0)+1 from public.space_milestones where project_id=project.id)) returning id into record_id;
      else
        if coalesce(length(trim(p_body->>'body')),0) not between 1 and 4000 or jsonb_typeof(p_body->'published') is distinct from 'boolean' then return jsonb_build_object('status','invalid'); end if;
        insert into public.space_updates(organization_id,project_id,body,published,revision) values(org_id,project.id,trim(p_body->>'body'),(p_body->>'published')::boolean,project.revision) returning id into record_id;
      end if;
    elsif p_action='set_milestone' then
      if jsonb_typeof(p_body->'completed') is distinct from 'boolean' then return jsonb_build_object('status','invalid'); end if;
      update public.space_milestones set completed=(p_body->>'completed')::boolean where id=p_record and organization_id=org_id returning id into record_id;
      if not found then return jsonb_build_object('status','missing'); end if;
    elsif p_action='reply_ticket' then
      if coalesce(length(trim(p_body->>'body')),0) not between 1 and 4000 or coalesce(p_body->>'status','') not in ('open','in_progress','resolved','closed') then return jsonb_build_object('status','invalid'); end if;
      perform 1 from public.space_tickets where id=p_record and organization_id=org_id for update;
      if not found then return jsonb_build_object('status','missing'); end if;
      update public.space_tickets set status=p_body->>'status' where id=p_record;
      insert into public.space_ticket_comments(organization_id,ticket_id,actor_id,body) values(org_id,p_record,actor,trim(p_body->>'body')) returning id into record_id;
    else return jsonb_build_object('status','invalid'); end if;
  end if;
  result:=jsonb_build_object('status','saved','id',record_id,'organization',org_id);
  insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key) values(actor,org_id,p_action,record_id,p_request_key);
  insert into northfield_private.founder_operations(actor_id,request_key,input,result) values(actor,p_request_key,canonical,result);
  return result;
end $$;
revoke all on function public.founder_action(text,uuid,uuid,integer,jsonb,uuid) from public,anon;
grant execute on function public.founder_action(text,uuid,uuid,integer,jsonb,uuid) to authenticated;
