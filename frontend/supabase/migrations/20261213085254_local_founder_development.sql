-- Browser JWTs still need real aal2. The exception is a service-role-only
-- transaction entered by the guarded loopback development server.
create function northfield_private.founder_mfa_satisfied() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select auth.jwt()->>'aal'),'')='aal2'
    or (current_setting('role',true)='service_role' and current_setting('northfield.local_founder',true)='on')
$$;
revoke all on function northfield_private.founder_mfa_satisfied() from public,anon,authenticated;

do $$ declare fn text; original text; updated text; begin
  foreach fn in array array['public.founder_intake()','public.founder_workspace(uuid)','public.founder_action(text,uuid,uuid,integer,jsonb,uuid)','northfield_private.billing_access(uuid)','public.billing_read(boolean,uuid,uuid)','public.billing_action(text,uuid,uuid,jsonb,uuid)'] loop
    original:=pg_get_functiondef(fn::regprocedure);
    updated:=replace(original,$old$coalesce((select auth.jwt()->>'aal'),'') <> 'aal2'$old$,$new$not northfield_private.founder_mfa_satisfied()$new$);
    updated:=replace(updated,$old$coalesce((select auth.jwt()->>'aal'),'')='aal2'$old$,$new$northfield_private.founder_mfa_satisfied()$new$);
    updated:=replace(updated,$old$(select auth.jwt()->>'aal') = 'aal2'$old$,$new$northfield_private.founder_mfa_satisfied()$new$);
    updated:=replace(updated,$old$(select auth.jwt()->>'aal')='aal2'$old$,$new$northfield_private.founder_mfa_satisfied()$new$);
    if updated=original then raise exception 'MFA predicate was not found in %',fn; end if;
    execute updated;
  end loop;
end $$;

create function public.service_local_founder(p_actor uuid,p_operation text,p_args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; claims text; old_sub text; old_claim text; old_claims text; old_mode text; begin
  if current_setting('role',true)<>'service_role' then return jsonb_build_object('status','denied'); end if;
  perform 1 from public.founder_admins where user_id=p_actor for share;
  if not found or not exists(select 1 from auth.users where id=p_actor and email_confirmed_at is not null) then return jsonb_build_object('status','denied'); end if;
  if p_operation not in ('founder_workspace','founder_action','founder_intake','billing_read','billing_action') or jsonb_typeof(p_args) is distinct from 'object' then return jsonb_build_object('status','invalid'); end if;
  old_sub:=current_setting('request.jwt.claim.sub',true); old_claim:=current_setting('request.jwt.claim',true); old_claims:=current_setting('request.jwt.claims',true); old_mode:=current_setting('northfield.local_founder',true);
  claims:=jsonb_build_object('sub',p_actor,'role','service_role','aal','aal1','local_development',true)::text;
  perform set_config('request.jwt.claim.sub',p_actor::text,true),set_config('request.jwt.claim',claims,true),set_config('request.jwt.claims',claims,true),set_config('northfield.local_founder','on',true);
  if p_operation='founder_workspace' then result:=public.founder_workspace((p_args->>'p_org')::uuid);
  elsif p_operation='founder_intake' then select coalesce(jsonb_agg(to_jsonb(r)),'[]'::jsonb) into result from public.founder_intake() r;
  elsif p_operation='founder_action' then result:=public.founder_action(p_args->>'p_action',(p_args->>'p_org')::uuid,(p_args->>'p_record')::uuid,(p_args->>'p_revision')::integer,p_args->'p_body',(p_args->>'p_request_key')::uuid);
  elsif p_operation='billing_read' then result:=public.billing_read(coalesce((p_args->>'p_founder')::boolean,false),(p_args->>'p_org')::uuid,(p_args->>'p_invoice')::uuid);
  else result:=public.billing_action(p_args->>'p_action',(p_args->>'p_invoice')::uuid,(p_args->>'p_org')::uuid,p_args->'p_body',(p_args->>'p_request_key')::uuid); end if;
  insert into northfield_private.founder_audit(actor_id,action,request_key) values(p_actor,'local_development_mfa_skip:'||p_operation,gen_random_uuid());
  perform set_config('request.jwt.claim.sub',coalesce(old_sub,''),true),set_config('request.jwt.claim',coalesce(old_claim,''),true),set_config('request.jwt.claims',coalesce(old_claims,''),true),set_config('northfield.local_founder',coalesce(old_mode,''),true);
  return result;
end $$;
revoke all on function public.service_local_founder(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.service_local_founder(uuid,text,jsonb) to service_role;
