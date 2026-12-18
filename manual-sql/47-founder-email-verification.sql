-- Founder-only email step-up, bound to an existing password-authenticated Supabase session.
-- This does not mint/modify Supabase JWTs or claim that email OTP is native aal2.
begin;
do $$ begin
 if to_regclass('auth.sessions') is null or (select count(*) from information_schema.columns where table_schema='auth' and table_name='sessions' and ((column_name in ('id','user_id') and udt_name='uuid') or (column_name='not_after' and udt_name='timestamptz')))<>3 then raise exception 'Verify auth.sessions(id,user_id,not_after) before applying founder email verification';end if;
 if (select md5(replace(prosrc,E'\r','')) from pg_catalog.pg_proc where oid='northfield_private.founder_mfa_satisfied()'::regprocedure)<>'c3d9ca4dfd614c87e04687ce511cfd2c' then raise exception 'Founder MFA guard differs from the reviewed schema; stop and review';end if;
end $$;
create table northfield_private.founder_email_sessions (
 user_id uuid not null references auth.users(id), session_id uuid not null,
 challenge_id uuid not null unique, email text not null,
 nonce_hash text, code_hash text, password_at bigint not null,
 issued_at timestamptz not null default now(), expires_at timestamptz not null,
 attempts integer not null default 0 check(attempts between 0 and 5),
 delivered boolean not null default false, verified_until timestamptz,
 primary key(user_id,session_id),
 check(nonce_hash is null or nonce_hash ~ '^[0-9a-f]{64}$'),
 check(code_hash is null or code_hash ~ '^[0-9a-f]{64}$')
);
create table northfield_private.founder_email_limits (
 user_id uuid primary key references auth.users(id), window_start timestamptz not null,
 sends integer not null check(sends between 1 and 5), next_send_at timestamptz not null
);
alter table northfield_private.founder_email_sessions enable row level security;
alter table northfield_private.founder_email_limits enable row level security;
revoke all on northfield_private.founder_email_sessions,northfield_private.founder_email_limits from public,anon,authenticated,service_role;

create function northfield_private.founder_email_satisfied() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(
  select 1 from northfield_private.founder_email_sessions v
  join auth.sessions s on s.id=v.session_id and s.user_id=v.user_id
  join auth.users u on u.id=v.user_id join public.founder_admins a on a.user_id=u.id
  where v.user_id=auth.uid() and v.session_id::text=auth.jwt()->>'session_id'
   and u.email_confirmed_at is not null and lower(u.email)=v.email
   and v.verified_until>now() and (s.not_after is null or s.not_after>now())
   and exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) m where m->>'method'='password' and m->>'timestamp'=v.password_at::text)
 )
$$;
revoke all on function northfield_private.founder_email_satisfied() from public,anon,authenticated,service_role;
create function public.founder_email_verified() returns boolean
language sql stable security definer set search_path='' as $$select northfield_private.founder_email_satisfied()$$;
revoke all on function public.founder_email_verified() from public,anon,authenticated,service_role;
grant execute on function public.founder_email_verified() to authenticated;

create function public.founder_email_service(p_action text,p_user uuid,p_session uuid,p_email text,p_challenge uuid,p_nonce_hash text,p_code_hash text,p_password_at bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v northfield_private.founder_email_sessions%rowtype; limits northfield_private.founder_email_limits%rowtype; session_end timestamptz;
begin
 if current_setting('role',true)<>'service_role' then return jsonb_build_object('status','denied');end if;
 if p_user is null or p_session is null or p_challenge is null or p_action is null or p_action not in ('issue','delivered','cancel','verify') then return jsonb_build_object('status','invalid');end if;
 perform 1 from auth.users u join public.founder_admins a on a.user_id=u.id where u.id=p_user and u.email_confirmed_at is not null and lower(u.email)=p_email for share of u,a;
 if not found then return jsonb_build_object('status','denied');end if;
 select not_after into session_end from auth.sessions where id=p_session and user_id=p_user for share;
 if not found or session_end<=now() then return jsonb_build_object('status','denied');end if;
 perform pg_advisory_xact_lock(hashtextextended('founder-email:'||p_user::text,0));
 if p_action='issue' then
  if p_password_at is null or p_password_at<extract(epoch from now()-interval '15 minutes')::bigint or p_password_at>extract(epoch from now()+interval '30 seconds')::bigint then return jsonb_build_object('status','password_required');end if;
  if p_nonce_hash !~ '^[0-9a-f]{64}$' or p_code_hash !~ '^[0-9a-f]{64}$' or p_nonce_hash is null or p_code_hash is null then return jsonb_build_object('status','invalid');end if;
  select * into limits from northfield_private.founder_email_limits where user_id=p_user for update;
  if found and (limits.next_send_at>now() or (limits.window_start>now()-interval '1 hour' and limits.sends>=5)) then return jsonb_build_object('status','rate_limited');end if;
  insert into northfield_private.founder_email_limits values(p_user,now(),1,now()+interval '60 seconds')
   on conflict(user_id) do update set window_start=case when founder_email_limits.window_start<=now()-interval '1 hour' then now() else founder_email_limits.window_start end,
    sends=case when founder_email_limits.window_start<=now()-interval '1 hour' then 1 else founder_email_limits.sends+1 end,next_send_at=now()+interval '60 seconds';
  insert into northfield_private.founder_email_sessions(user_id,session_id,challenge_id,email,nonce_hash,code_hash,password_at,expires_at)
   values(p_user,p_session,p_challenge,p_email,p_nonce_hash,p_code_hash,p_password_at,now()+interval '5 minutes')
   on conflict(user_id,session_id) do update set challenge_id=excluded.challenge_id,email=excluded.email,nonce_hash=excluded.nonce_hash,code_hash=excluded.code_hash,password_at=excluded.password_at,issued_at=now(),expires_at=excluded.expires_at,attempts=0,delivered=false,verified_until=null;
  return jsonb_build_object('status','issued');
 end if;
 select * into v from northfield_private.founder_email_sessions where user_id=p_user and session_id=p_session and challenge_id=p_challenge for update;
 if not found then return jsonb_build_object('status','invalid');end if;
 if p_action='cancel' then
  update northfield_private.founder_email_sessions set expires_at=now(),nonce_hash=null,code_hash=null,delivered=false,verified_until=null where user_id=p_user and session_id=p_session;
  return jsonb_build_object('status','cancelled');
 end if;
 if v.expires_at<=now() or v.verified_until is not null or v.attempts>=5 then return jsonb_build_object('status','invalid');end if;
 if p_action='delivered' then
  update northfield_private.founder_email_sessions set delivered=true where user_id=p_user and session_id=p_session;
  return jsonb_build_object('status','ready');
 end if;
 if not v.delivered or p_nonce_hash is distinct from v.nonce_hash then return jsonb_build_object('status','invalid');end if;
 update northfield_private.founder_email_sessions set attempts=attempts+1 where user_id=p_user and session_id=p_session;
 if p_code_hash is distinct from v.code_hash or p_password_at is distinct from v.password_at then return jsonb_build_object('status','invalid');end if;
 update northfield_private.founder_email_sessions set verified_until=least(now()+interval '1 hour',coalesce(session_end,'infinity'::timestamptz)),nonce_hash=null,code_hash=null where user_id=p_user and session_id=p_session;
 return jsonb_build_object('status','verified');
end $$;
revoke all on function public.founder_email_service(text,uuid,uuid,text,uuid,text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.founder_email_service(text,uuid,uuid,text,uuid,text,text,bigint) to service_role;

-- All existing founder RPCs already call this central guard. Preserve native aal2
-- sessions and the guarded local-only exception while adding the email proof.
create or replace function northfield_private.founder_mfa_satisfied() returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce((select auth.jwt()->>'aal'),'')='aal2'
  or northfield_private.founder_email_satisfied()
  or (current_setting('role',true)='service_role' and current_setting('northfield.local_founder',true)='on')
$$;
revoke all on function northfield_private.founder_mfa_satisfied() from public,anon,authenticated,service_role;
notify pgrst, 'reload schema';
commit;
