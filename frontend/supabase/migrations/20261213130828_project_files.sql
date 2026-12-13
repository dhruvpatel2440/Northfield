-- No browser Storage policies: all bytes pass through the authenticated application.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('northfield-project-files','northfield-project-files',false,20971520,array['image/png','image/jpeg','image/webp','application/pdf','application/zip'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy northfield_project_storage_server_only on storage.objects as restrictive for all to anon,authenticated using(bucket_id<>'northfield-project-files') with check(bucket_id<>'northfield-project-files');

create table northfield_private.project_files (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id),
 project_id uuid not null, actor_id uuid not null references auth.users(id),
 request_key uuid not null, input jsonb not null,
 name text not null check(length(name) between 1 and 160),
 mime text not null check(mime in ('image/png','image/jpeg','image/webp','application/pdf','application/zip')),
 size bigint not null check(size between 1 and 20971520),
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 kind text not null check(kind in ('asset','deliverable')),
 path text not null unique, revision integer not null,
 state text not null default 'uploading' check(state in ('uploading','ready','removed')),
 published boolean not null default false, purged boolean not null default false,
 created_at timestamptz not null default now(),
 foreign key(project_id,organization_id) references public.space_projects(id,organization_id),
 unique(actor_id,request_key)
);
alter table northfield_private.project_files enable row level security;
revoke all on northfield_private.project_files from public,anon,authenticated;
create index project_files_org on northfield_private.project_files(organization_id,created_at);
create index project_files_project on northfield_private.project_files(project_id,created_at);
create index project_files_actor on northfield_private.project_files(actor_id,created_at);

create function public.project_files(p_action text,p_project uuid,p_file uuid default null,p_body jsonb default '{}',p_request_key uuid default null,p_founder boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=(select auth.uid()); studio boolean:=false; project public.space_projects%rowtype;
 file northfield_private.project_files%rowtype; file_id uuid; changed boolean:=false; old_result jsonb;
begin
 if actor is null then return jsonb_build_object('status','denied'); end if;
 if p_founder then
  perform 1 from public.founder_admins where user_id=actor for share;
  studio:=found and northfield_private.founder_mfa_satisfied();
  if not studio then return jsonb_build_object('status','denied'); end if;
 end if;
 select * into project from public.space_projects where id=p_project for update;
 if not found then return jsonb_build_object('status','missing'); end if;
 if not studio then
  perform 1 from public.memberships where user_id=actor and organization_id=project.organization_id for share;
  if not found or not project.published then return jsonb_build_object('status','denied'); end if;
 end if;
 if p_action='authorize' then return jsonb_build_object('status','ok'); end if;
 if p_action='list' then
  return jsonb_build_object('status','ok','files',coalesce((select jsonb_agg(to_jsonb(r)) from (
   select id,name,mime,size,kind,revision,published,created_at,actor_id=actor as mine
   from northfield_private.project_files where project_id=p_project and state='ready' and (studio or published)
   order by created_at desc,id limit 100) r),'[]'::jsonb));
 end if;
 if p_action='reserve' then
  if p_request_key is null or jsonb_typeof(p_body) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
  select * into file from northfield_private.project_files where actor_id=actor and request_key=p_request_key for update;
  if found then
   if file.project_id<>p_project or file.input<>p_body then return jsonb_build_object('status','conflict'); end if;
   if file.state='removed' then return jsonb_build_object('status','missing'); end if;
   return jsonb_build_object('status','ok','id',file.id,'path',file.path,'ready',file.state='ready');
  end if;
  if coalesce(length(p_body->>'name'),0) not between 1 and 160 or (p_body->>'name') ~ '[[:cntrl:]/\\]'
   or coalesce(p_body->>'mime','') not in ('image/png','image/jpeg','image/webp','application/pdf','application/zip')
   or coalesce(p_body->>'size','') !~ '^[0-9]{1,8}$' or (p_body->>'size')::bigint not between 1 and 20971520
   or coalesce(p_body->>'sha256','') !~ '^[0-9a-f]{64}$'
   or (studio and p_body->>'kind' is distinct from 'deliverable') or (not studio and p_body->>'kind' is distinct from 'asset') then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('file-quota:'||project.organization_id::text,0));
  if (select count(*) from northfield_private.project_files where actor_id=actor and created_at>now()-interval '1 minute')>=5 then return jsonb_build_object('status','limited'); end if;
  if (select count(*) from northfield_private.project_files where project_id=p_project and not purged)>=100
   or (select coalesce(sum(size),0) from northfield_private.project_files where organization_id=project.organization_id and not purged)+(p_body->>'size')::bigint>209715200 then return jsonb_build_object('status','quota'); end if;
  file_id:=gen_random_uuid();
  insert into northfield_private.project_files(id,organization_id,project_id,actor_id,request_key,input,name,mime,size,sha256,kind,path,revision,published)
   values(file_id,project.organization_id,p_project,actor,p_request_key,p_body,p_body->>'name',p_body->>'mime',(p_body->>'size')::bigint,p_body->>'sha256',p_body->>'kind',project.organization_id::text||'/'||p_project::text||'/'||file_id::text,project.revision,not studio);
  return jsonb_build_object('status','ok','id',file_id,'path',project.organization_id::text||'/'||p_project::text||'/'||file_id::text,'ready',false);
 end if;
 if p_action in ('publish','remove') and p_request_key is not null then
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
  select result into old_result from northfield_private.founder_operations where actor_id=actor and request_key=p_request_key;
  if found then
   if exists(select 1 from northfield_private.founder_operations where actor_id=actor and request_key=p_request_key and input=jsonb_build_object('project',p_project,'file',p_file,'action',p_action,'body',p_body)) then return old_result; end if;
   return jsonb_build_object('status','conflict');
  end if;
 end if;
 select * into file from northfield_private.project_files where id=p_file and project_id=p_project for update;
 if not found or file.state='removed' or (not studio and not file.published) then return jsonb_build_object('status','missing'); end if;
 if p_action='complete' then
  if file.actor_id<>actor then return jsonb_build_object('status','denied'); end if;
  if not exists(select 1 from storage.objects where bucket_id='northfield-project-files' and name=file.path and (metadata->>'size')::bigint=file.size and metadata->>'mimetype'=file.mime) then return jsonb_build_object('status','pending'); end if;
  if file.state<>'ready' then
   update northfield_private.project_files set state='ready' where id=file.id;
   if studio then insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key) values(actor,file.organization_id,'upload_deliverable',file.id,gen_random_uuid()); end if;
  end if;
  return jsonb_build_object('status','saved','id',file.id);
 end if;
 if file.state<>'ready' then return jsonb_build_object('status','pending'); end if;
 if p_action='download' then return jsonb_build_object('status','ok','path',file.path,'name',file.name,'size',file.size); end if;
 if p_action in ('publish','remove') then
  if p_action='publish' and (not studio or file.kind<>'deliverable' or jsonb_typeof(p_body->'published') is distinct from 'boolean') then return jsonb_build_object('status','denied'); end if;
  if p_action='remove' and not studio and file.actor_id<>actor then return jsonb_build_object('status','denied'); end if;
  if p_request_key is null then return jsonb_build_object('status','invalid'); end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text||p_request_key::text,0));
  select result into old_result from northfield_private.founder_operations where actor_id=actor and request_key=p_request_key;
  if found then
   if exists(select 1 from northfield_private.founder_operations where actor_id=actor and request_key=p_request_key and input=jsonb_build_object('project',p_project,'file',p_file,'action',p_action,'body',p_body)) then return old_result; end if;
   return jsonb_build_object('status','conflict');
  end if;
  changed:=file.kind='deliverable' and ((p_action='remove' and file.published) or (p_action='publish' and file.published is distinct from (p_body->>'published')::boolean));
  if changed then
   update public.space_projects set revision=revision+1,status='review' where id=p_project returning revision into project.revision;
  end if;
  if p_action='publish' then update northfield_private.project_files set published=(p_body->>'published')::boolean,revision=case when changed then project.revision else revision end where id=file.id;
  else update northfield_private.project_files set state='removed' where id=file.id; end if;
  old_result:=jsonb_build_object('status','saved','id',file.id);
  insert into northfield_private.founder_operations(actor_id,request_key,input,result) values(actor,p_request_key,jsonb_build_object('project',p_project,'file',p_file,'action',p_action,'body',p_body),old_result);
  if studio then insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key) values(actor,file.organization_id,p_action||'_project_file',file.id,p_request_key); end if;
  return old_result;
 end if;
 return jsonb_build_object('status','invalid');
end $$;
revoke all on function public.project_files(text,uuid,uuid,jsonb,uuid,boolean) from public,anon;
grant execute on function public.project_files(text,uuid,uuid,jsonb,uuid,boolean) to authenticated;

-- Service-only garbage collection, never usable to change client visibility.
create function public.project_file_cleanup(p_file uuid default null,p_cancel boolean default false) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if current_setting('role',true)<>'service_role' then return jsonb_build_object('status','denied'); end if;
 if p_file is not null then
  if p_cancel then update northfield_private.project_files set state='removed' where id=p_file and state='uploading'; end if;
  update northfield_private.project_files set purged=true where id=p_file and state='removed' and not exists(select 1 from storage.objects where bucket_id='northfield-project-files' and name=path);
 else
  update northfield_private.project_files set state='removed' where state='uploading' and created_at<now()-interval '15 minutes';
 end if;
 return jsonb_build_object('status','ok','files',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,path from northfield_private.project_files where state='removed' and not purged order by created_at limit 10) r),'[]'::jsonb));
end $$;
revoke all on function public.project_file_cleanup(uuid,boolean) from public,anon,authenticated;
grant execute on function public.project_file_cleanup(uuid,boolean) to service_role;

-- Extend the existing explicitly local founder adapter without weakening live MFA.
do $$ declare source text; begin
 source:=pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure);
 source:=replace(source,'''billing_read'',''billing_action'')','''billing_read'',''billing_action'',''project_files'')');
 source:=replace(source,'else result:=public.billing_action', 'elsif p_operation=''project_files'' then result:=public.project_files(p_args->>''p_action'',(p_args->>''p_project'')::uuid,(p_args->>''p_file'')::uuid,coalesce(p_args->''p_body'',''{}''::jsonb),(p_args->>''p_request_key'')::uuid,true); else result:=public.billing_action');
 execute source;
end $$;
