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
import leads from "../../supabase/migrations/20261215051037_lead_management.sql?raw";
import design from "../../supabase/migrations/20261215103000_design_workflow.sql?raw";
import studio from "../../supabase/migrations/20261215110000_studio_publishing_analytics.sql?raw";
import onboarding from "../../supabase/migrations/20261216060000_identity_onboarding.sql?raw";
import validation from "../../../manual-sql/20-public-action-validation.sql?raw";
import gates from "../../supabase/migrations/20261216090000_authenticated_public_actions.sql?raw";
import scope from "../../supabase/migrations/20261216070000_client_workspace_scope.sql?raw";
const db = new PGlite();
const admin = crypto.randomUUID(),
  buyer = crypto.randomUUID(),
  other = crypto.randomUUID(),
  member = crypto.randomUUID();

async function asUser<T>(
  actor: string,
  sql: string,
  params: unknown[] = [],
  aal = "aal2",
) {
  return db.transaction(async (tx) => {
    await tx.query(
      "select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal',$2,true)",
      [actor, aal],
    );
    await tx.exec("set local role authenticated");
    return (await tx.query<{ result: T }>(sql, params)).rows[0]!.result;
  });
}
beforeAll(async () => {
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(bucket_id text,name text,metadata jsonb); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select on storage.objects to authenticated; create policy fixture_broad_storage on storage.objects for select to authenticated using(true);
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as 'select jsonb_build_object(''aal'',current_setting(''request.jwt.claim.aal'',true))';
    grant usage on schema auth to authenticated; grant execute on function auth.uid(),auth.jwt() to authenticated;`);
  for (const migration of [
    intake,
    identity,
    space,
    founder,
    billing,
    indexes,
    localFounder,
    management,
    reviews,
    projectFiles,
    notifications,
    notificationFairness,
    meetings,
    billingNotifications,
    subscriptions,
    schedulerSafety,
    websites,
    leads,
    design,
    studio,
    onboarding,
    scope,
    gates,
  ])
    await db.exec(migration);
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at) values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())",
    [admin, buyer, other, member],
  );
  await db.query("insert into public.founder_admins(user_id) values($1)", [
    admin,
  ]);
}, 120000);
afterAll(() => db.close());



type Result={status:string;id?:string};
const payload={name:"Verified client",email:"buyer@example.com",business:"Business",service:"web",details:"A sufficiently detailed local test brief",budget:"",targetDate:"",consent:true};
async function submit(actor:string,key:string,body:object=payload,kind="brief") {
 return db.transaction(async tx=>{
  await tx.exec("set local role service_role");
  return (await tx.query<{result:Result}>("select public.northfield_submit_verified_intake($1,$2,$3,$4,$5,null) result",[actor,key,kind,body,actor])).rows[0]!.result;
 });
}
test("only trusted server delivery can execute verified intake; old entry is closed",async()=>{
 for(const role of ["anon","authenticated"]) {
  expect((await db.query("select has_function_privilege($1,'public.northfield_submit_verified_intake(uuid,uuid,text,jsonb,text,text)','execute') allowed",[role])).rows[0]).toEqual({allowed:false});
 }
 expect((await db.query("select has_function_privilege('service_role','public.northfield_submit_intake(uuid,text,jsonb,text,text)','execute') allowed")).rows[0]).toEqual({allowed:false});
});
test("verified retries capture one lead, bind the account and block request-key theft",async()=>{
 const key=crypto.randomUUID();
 const results=await Promise.all([submit(buyer,key),submit(buyer,key)]);
 expect(results[0].status).toBe("accepted");expect(results[1].id).toBe(results[0].id);
 expect((await db.query("select count(*)::int n from northfield_private.leads where id=$1",[results[0].id])).rows[0]).toEqual({n:1});
 expect((await db.query("select count(*)::int n from northfield_private.intake_requests where request_key=$1",[key])).rows[0]).toEqual({n:1});
 expect((await db.query("select actor_id from northfield_private.intake_actors where request_key=$1",[key])).rows[0]).toEqual({actor_id:buyer});
 expect(await submit(other,key,{...payload,email:"other@example.com"})).toMatchObject({status:"denied"});
 expect(await submit(buyer,crypto.randomUUID(),{...payload,email:"other@example.com"})).toMatchObject({status:"denied"});
 expect(await submit(buyer,key,{...payload,details:"Changed project brief content"})).toMatchObject({status:"conflict"});
});
test("pause permits confirmed retries and keeps booking linkage working",async()=>{
 const key=crypto.randomUUID();const first=await submit(buyer,key);
 await db.exec("update northfield_private.studio_settings set accepting_briefs=false where singleton=true");
 expect((await submit(buyer,key)).id).toBe(first.id);
 expect(await submit(buyer,crypto.randomUUID())).toMatchObject({status:"paused"});
 const booking=await submit(buyer,crypto.randomUUID(),{name:"Verified client",email:"buyer@example.com",phone:"",date:"2026-12-24",slot:"11:00",consent:true},"booking");
 expect(booking.status).toBe("accepted");
 expect((await db.query("select count(*)::int n from northfield_private.meetings where request_id=$1",[booking.id])).rows[0]).toEqual({n:1});
 await db.exec("update northfield_private.studio_settings set accepting_briefs=true where singleton=true");
});
test("checkout requires reviewed prices and preserves confirmed retries after price changes",async()=>{
 await db.exec("update northfield_private.billing_merchant set enabled=true where singleton=true");
 await db.exec("update northfield_private.billing_products set sale_enabled=true,published=true,license_version='local-v1',terms='Local test buyer terms',rights_note='Local synthetic rights review',price_paise=29900 where slug='cafe-collection'");
 await db.exec("insert into northfield_private.billing_assets(slug,delivery_url) values('cafe-collection','https://www.canva.com/design/SYNTHETIC/view')");
 const key=crypto.randomUUID();const slugs=["cafe-collection"];
 const checkout=(body:object,requestKey=key)=>asUser<Result>(buyer,"select public.billing_action('checkout',null,null,$1,$2) result",[body,requestKey]);
 expect(await checkout({slugs,expected_prices:{"cafe-collection":100}})).toMatchObject({status:"price_changed"});
 expect(await checkout({slugs})).toMatchObject({status:"invalid"});
 const first=await checkout({slugs,expected_prices:{"cafe-collection":29900}});
 expect(first.status).toBe("saved");
 await db.exec("update northfield_private.billing_products set price_paise=34900 where slug='cafe-collection'");
 expect(await checkout({slugs,expected_prices:{"cafe-collection":29900}})).toEqual(first);
 expect(await checkout({slugs,expected_prices:{"cafe-collection":29900}},crypto.randomUUID())).toMatchObject({status:"price_changed"});
});

test("owner validation confirms closed bypass paths and private intake ownership",async()=>{
 const result=(await db.query<{northfield_public_action_check:Record<string,unknown>}>(validation)).rows[0]!.northfield_public_action_check;
 expect(result).toMatchObject({ownership_rls:true,anonymous_intake:false,authenticated_intake:false,service_verified_intake:true,service_legacy_intake:false,service_pre_studio_intake:false,direct_actor_insert:false,direct_request_insert:false,anonymous_checkout:false,authenticated_checkout:true,preserved_checkout_execution:false});
});
