// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, test } from "vitest";
import migration from "../../supabase/migrations/20261218020000_founder_email_verification.sql?raw";
const db=new PGlite(),founder=crypto.randomUUID(),buyer=crypto.randomUUID();
const email="founder@example.invalid",passwordAt=Math.floor(Date.now()/1000),nonce="a".repeat(64),code="b".repeat(64);
async function session(user=founder){const id=crypto.randomUUID();await db.query("insert into auth.sessions(id,user_id) values($1,$2)",[id,user]);return id;}
async function service(action:string,id:string,challenge:string,hash=code,user=founder){return db.transaction(async tx=>{await tx.exec("set local role service_role");return (await tx.query<{result:{status:string}}>("select public.founder_email_service($1,$2,$3,$4,$5,$6,$7,$8) result",[action,user,id,user===founder?email:"buyer@example.invalid",challenge,nonce,hash,passwordAt])).rows[0]!.result;});}
async function asUser(id:string,user=founder,sql="select public.founder_email_verified() result",overrides:Record<string,unknown>={}){return db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[user,JSON.stringify({sub:user,session_id:id,aal:"aal1",amr:[{method:"password",timestamp:passwordAt}],...overrides})]);await tx.exec("set local role authenticated");return (await tx.query<{result:unknown}>(sql)).rows[0]!.result;});}
async function resetLimit(){await db.query("delete from northfield_private.founder_email_limits where user_id=$1",[founder]);}
async function grant(){await resetLimit();const id=await session(),challenge=crypto.randomUUID();expect((await service("issue",id,challenge)).status).toBe("issued");expect((await service("delivered",id,challenge)).status).toBe("ready");expect((await service("verify",id,challenge)).status).toBe("verified");return {id,challenge};}
beforeAll(async()=>{
 await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text,metadata jsonb);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select on storage.objects to authenticated;create policy fixture_broad_storage on storage.objects for select to authenticated using(true);
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');create table auth.sessions(id uuid primary key,user_id uuid references auth.users(id),not_after timestamptz);
 create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
 create function auth.jwt() returns jsonb language sql stable as 'select coalesce(nullif(current_setting(''request.jwt.claims'',true),''''),''{}'')::jsonb';
 grant usage on schema auth to authenticated;grant execute on function auth.uid(),auth.jwt() to authenticated;`);
 const folder=new URL("../../supabase/migrations/",import.meta.url);
 for(const name of readdirSync(folder).filter(name=>name.endsWith('.sql')&&name!=='20261213151150_subscription_scheduler.sql'&&name<'20261218020000').sort())await db.exec(readFileSync(new URL(name,folder),'utf8'));
 const metadata=(await db.query<{founder_email_preflight:{current_guard_hash:string;email_objects_absent:boolean}}>(readFileSync(new URL('../../../manual-sql/46-founder-email-preflight.sql',import.meta.url),'utf8'))).rows[0]!.founder_email_preflight;
 expect(metadata).toMatchObject({current_guard_hash:"c3d9ca4dfd614c87e04687ce511cfd2c",email_objects_absent:true});
 await db.exec(migration);
 const validation=(await db.query<{founder_email_validation:Record<string,unknown>}>(readFileSync(new URL('../../../manual-sql/48-founder-email-validation.sql',import.meta.url),'utf8'))).rows[0]!.founder_email_validation;
 for(const [key,value] of Object.entries(validation)) if(!['stored_session_rows','active_email_proofs'].includes(key))expect(value,key).toBe(true);
 await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$3,now()),($2,'buyer@example.invalid',now())",[founder,buyer,email]);await db.query("insert into public.founder_admins(user_id) values($1)",[founder]);
},120000);
afterAll(()=>db.close());
test("keeps storage private and exposes only session status to signed-in accounts",async()=>{
 for(const name of ['founder_email_sessions','founder_email_limits']){
  const result=(await db.query<{rls:boolean;denied:boolean}>("select c.relrowsecurity rls,not has_table_privilege('authenticated',c.oid,'SELECT,INSERT,UPDATE,DELETE') denied from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='northfield_private' and c.relname=$1",[name])).rows[0]!;expect(result).toEqual({rls:true,denied:true});
 }
 const grants=(await db.query("select has_function_privilege('service_role','public.founder_email_service(text,uuid,uuid,text,uuid,text,text,bigint)','EXECUTE') service,has_function_privilege('authenticated','public.founder_email_service(text,uuid,uuid,text,uuid,text,text,bigint)','EXECUTE') client")).rows[0];expect(grants).toEqual({service:true,client:false});
 expect(readFileSync(new URL('../../../manual-sql/47-founder-email-verification.sql',import.meta.url),'utf8')).toBe(migration);
});
test("password alone cannot access the Console, while native verified MFA remains supported",async()=>{
 const id=await session();expect(await asUser(id)).toBe(false);expect(await asUser(id,founder,"select public.studio_workspace() result")).toEqual({status:"denied"});expect((await asUser(id,founder,"select public.studio_workspace() result",{aal:"aal2"}) as {status:string}).status).toBe("ok");
});
test("only delivered codes grant the one session; another browser, buyer or AMR cannot reuse it",async()=>{
 await resetLimit();const id=await session(),challenge=crypto.randomUUID();expect((await service("issue",id,challenge)).status).toBe('issued');expect((await service("verify",id,challenge)).status).toBe('invalid');expect(await asUser(id)).toBe(false);
 await service("delivered",id,challenge);expect((await service("verify",id,challenge)).status).toBe('verified');expect(await asUser(id)).toBe(true);
 expect((await asUser(id,founder,"select public.studio_workspace() result") as {status:string}).status).toBe('ok');expect(await asUser(await session())).toBe(false);expect(await asUser(id,buyer)).toBe(false);expect(await asUser(id,founder,undefined,{amr:[{method:"otp",timestamp:passwordAt}]})).toBe(false);
 expect((await service("verify",id,challenge)).status).toBe('invalid');
});
test("rate limits resends per founder across different sessions",async()=>{
 await resetLimit();const id=await session();expect((await service("issue",id,crypto.randomUUID())).status).toBe('issued');expect((await service("issue",await session(),crypto.randomUUID())).status).toBe('rate_limited');
 for(let i=1;i<5;i++){await db.query("update northfield_private.founder_email_limits set next_send_at=now()-interval '1 second' where user_id=$1",[founder]);expect((await service("issue",id,crypto.randomUUID())).status).toBe('issued');}
 await db.query("update northfield_private.founder_email_limits set next_send_at=now()-interval '1 second' where user_id=$1",[founder]);expect((await service("issue",id,crypto.randomUUID())).status).toBe('rate_limited');
});
test("five guesses lock a challenge and expired or cancelled codes cannot grant access",async()=>{
 await resetLimit();let id=await session(),challenge=crypto.randomUUID();await service('issue',id,challenge);await service('delivered',id,challenge);
 for(let i=0;i<5;i++)expect((await service('verify',id,challenge,'c'.repeat(64))).status).toBe('invalid');expect((await service('verify',id,challenge)).status).toBe('invalid');expect(await asUser(id)).toBe(false);
 await resetLimit();id=await session();challenge=crypto.randomUUID();await service('issue',id,challenge);await service('delivered',id,challenge);await db.query("update northfield_private.founder_email_sessions set expires_at=now()-interval '1 second' where session_id=$1",[id]);expect((await service('verify',id,challenge)).status).toBe('invalid');
 await resetLimit();id=await session();challenge=crypto.randomUUID();await service('issue',id,challenge);await service('cancel',id,challenge);expect((await service('delivered',id,challenge)).status).toBe('invalid');
});
test("superseded challenges and non-founders cannot obtain a grant",async()=>{
 await resetLimit();const id=await session(),old=crypto.randomUUID(),latest=crypto.randomUUID();await service('issue',id,old);await db.query("update northfield_private.founder_email_limits set next_send_at=now()-interval '1 second' where user_id=$1",[founder]);await service('issue',id,latest);expect((await service('delivered',id,old)).status).toBe('invalid');expect((await service('issue',await session(buyer),crypto.randomUUID(),code,buyer)).status).toBe('denied');
});
test("proof expires and is immediately invalid when the Auth session, founder role or email changes",async()=>{
 let proof=await grant();await db.query("update northfield_private.founder_email_sessions set verified_until=now()-interval '1 second' where session_id=$1",[proof.id]);expect(await asUser(proof.id)).toBe(false);
 proof=await grant();await db.query("delete from auth.sessions where id=$1",[proof.id]);expect(await asUser(proof.id)).toBe(false);
 proof=await grant();await db.query("update auth.users set email='changed@example.invalid' where id=$1",[founder]);expect(await asUser(proof.id)).toBe(false);await db.query("update auth.users set email=$2 where id=$1",[founder,email]);
 await db.query("delete from public.founder_admins where user_id=$1",[founder]);expect(await asUser(proof.id)).toBe(false);
});
