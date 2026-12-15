// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, test } from "vitest";
import intake from "../../supabase/migrations/20261212000100_public_intake.sql?raw";
import identity from "../../supabase/migrations/20261212000200_identity.sql?raw";
import space from "../../supabase/migrations/20261213000100_client_space.sql?raw";
import founder from "../../supabase/migrations/20261213000200_founder_operations.sql?raw";
import billing from "../../supabase/migrations/20261213080947_billing_checkout.sql?raw";
import indexes from "../../supabase/migrations/20261213081250_billing_query_indexes.sql?raw";
import localFounder from "../../supabase/migrations/20261213085254_local_founder_development.sql?raw";
import management from "../../supabase/migrations/20261213091006_client_project_management.sql?raw";
import reviews from "../../supabase/migrations/20261213093359_project_reviews.sql?raw";
import projectFiles from "../../supabase/migrations/20261213130828_project_files.sql?raw";
import notifications from "../../supabase/migrations/20261213134103_project_notifications.sql?raw";
import notificationFairness from "../../supabase/migrations/20261213135041_notification_queue_fairness.sql?raw";
import meetings from "../../supabase/migrations/20261213141511_meetings.sql?raw";
import billingNotifications from "../../supabase/migrations/20261213144636_billing_notifications.sql?raw";
import subscriptions from "../../supabase/migrations/20261213151043_subscriptions.sql?raw";
import schedulerSafety from "../../supabase/migrations/20261213151539_subscription_scheduler_safety.sql?raw";
import websites from "../../supabase/migrations/20261215045019_website_management.sql?raw";
const db = new PGlite();
const admin = crypto.randomUUID(), buyer = crypto.randomUUID(), other = crypto.randomUUID(), member = crypto.randomUUID();

async function asUser<T>(actor: string, sql: string, params: unknown[] = [], aal = "aal2") {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal',$2,true)", [actor, aal]);
    await tx.exec("set local role authenticated");
    return (await tx.query<{ result: T }>(sql, params)).rows[0]!.result;
  });
}
beforeAll(async () => {
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(bucket_id text,name text,metadata jsonb); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select on storage.objects to authenticated; create policy fixture_broad_storage on storage.objects for select to authenticated using(true);
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as 'select jsonb_build_object(''aal'',current_setting(''request.jwt.claim.aal'',true))';
    grant usage on schema auth to authenticated; grant execute on function auth.uid(),auth.jwt() to authenticated;`);
  for (const migration of [intake, identity, space, founder, billing, indexes, localFounder, management, reviews, projectFiles, notifications, notificationFairness, meetings, billingNotifications, subscriptions, schedulerSafety, websites]) await db.exec(migration);
  await db.query("insert into auth.users values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())", [admin, buyer, other, member]);
  await db.query("insert into public.founder_admins(user_id) values($1)", [admin]);
}, 120000);
afterAll(() => db.close());



let org:string,otherOrg:string,id:string;
const details={title:'Client website',live_url:'https://example.com/site',preview_url:'',domain_status:'Connected',hosting_status:'Active',renewal_date:'2027-01-31',published:false};
const save=(body:object,record:string|null=null,revision:number|null=null,key=crypto.randomUUID(),organization=org,actor=admin,aal='aal2')=>asUser<{status:string;id:string;revision:number}>(actor,'select public.website_action($1,$2,$3,$4::jsonb,$5)result',[organization,record,revision,JSON.stringify(body),key],aal);
const visible=(actor=buyer)=>asUser<{id:string}[]>(actor,"select coalesce(jsonb_agg(jsonb_build_object('id',id)),'[]'::jsonb)result from public.space_websites");
test('founder assignment and MFA are required; writes are private by default and duplicate safe',async()=>{
 org=crypto.randomUUID();otherOrg=crypto.randomUUID();await db.query("insert into public.organizations(id,name)values($1,'Website client'),($2,'Other client')",[org,otherOrg]);await db.query("insert into public.memberships(user_id,organization_id,role)values($1,$3,'owner'),($2,$4,'owner')",[buyer,other,org,otherOrg]);
 expect((await save(details,null,null,crypto.randomUUID(),org,buyer)).status).toBe('denied');expect((await save(details,null,null,crypto.randomUUID(),org,admin,'aal1')).status).toBe('denied');
 const key=crypto.randomUUID(),first=await save(details,null,null,key);id=first.id;expect(first.status).toBe('saved');expect(await save(details,null,null,key)).toEqual(first);expect((await save({...details,title:'Changed'},null,null,key)).status).toBe('conflict');expect(await visible()).toHaveLength(0);
 expect((await asUser<{status:string}>(buyer,'select public.website_workspace(null)result')).status).toBe('denied');
});
test('publishing is organisation scoped, updates are version checked and withdrawal removes client access',async()=>{
 expect((await save({...details,published:true},id,1,crypto.randomUUID(),otherOrg)).status).toBe('missing');
 expect((await save({...details,published:true},id,1)).status).toBe('saved');expect(await visible()).toEqual([{id}]);expect(await visible(other)).toHaveLength(0);
 expect((await save({...details,title:'Stale change'},id,1)).status).toBe('stale');expect((await save(details,id,2)).status).toBe('saved');expect(await visible()).toHaveLength(0);
 expect((await db.query('select count(*)::int count from northfield_private.founder_audit where record_id=$1',[id])).rows[0]).toEqual({count:3});
});
test('unsafe URLs, embedded credentials and invalid calendar dates are refused by SQL',async()=>{
 for(const url of ['javascript:alert(1)','http://example.com','https://user:secret@example.com','https://example.com\\evil','https://example.com/line\nbreak'])expect((await save({...details,live_url:url})).status).toBe('invalid');
 expect((await save({...details,renewal_date:'2027-02-30'})).status).toBe('invalid');expect((await save({...details,published:'true'})).status).toBe('invalid');
 const grants=await db.query("select has_table_privilege('authenticated','public.space_websites','insert') direct,has_function_privilege('anon','public.website_action(uuid,uuid,integer,jsonb,uuid)','execute') anon");expect(grants.rows[0]).toEqual({direct:false,anon:false});
});
test('local adapter supports website management only for verified assigned founders',async()=>{
 const result=await db.transaction(async tx=>{await tx.exec('set local role service_role');return(await tx.query<{result:{status:string;rows:{id:string}[]}}>("select public.service_local_founder($1,'website_workspace','{}')result",[admin])).rows[0]!.result;});expect(result.status).toBe('ok');expect(result.rows.some(site=>site.id===id)).toBe(true);
 const denied=await db.transaction(async tx=>{await tx.exec('set local role service_role');return(await tx.query<{result:{status:string}}>("select public.service_local_founder($1,'website_workspace','{}')result",[buyer])).rows[0]!.result;});expect(denied.status).toBe('denied');
});
