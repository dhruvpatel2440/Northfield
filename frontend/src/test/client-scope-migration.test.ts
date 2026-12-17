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
import validation from "../../../manual-sql/16-client-workspace-validation.sql?raw";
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


let orgA: string, orgB: string, projectA: string, projectB: string;
test("sets up two isolated clients and a secondary legitimate membership", async () => {
  orgA = crypto.randomUUID(); orgB = crypto.randomUUID();
  projectA = crypto.randomUUID(); projectB = crypto.randomUUID();
  await db.query("insert into public.organizations(id,name) values($1,'Studio A'),($2,'Studio B')", [orgA,orgB]);
  await db.query("insert into public.memberships values($1,$2,'owner'),($1,$3,'member'),($4,$3,'owner'),($5,$2,'member')", [buyer,orgA,orgB,other,member]);
  await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$2),($3,$4),($5,$2)", [buyer,orgA,other,orgB,member]);
  await db.query("insert into public.space_projects(id,organization_id,title,published,status) values($1,$2,'Project A',true,'review'),($3,$4,'Project B',true,'review')", [projectA,orgA,projectB,orgB]);
  await db.query("insert into public.space_websites(organization_id,title,published) values($1,'Website A',true),($2,'Website B',true),($1,'Hidden A',false)", [orgA,orgB]);
  expect(await asUser(buyer,"select public.client_workspace_id() result")).toBe(orgA);
});
test("RLS shows only canonical published website and project records", async () => {
  expect(await asUser(buyer,"select jsonb_agg(name order by name) result from public.organizations")).toEqual(["Studio A"]);
  expect(await asUser(buyer,"select jsonb_agg(title order by title) result from public.space_websites")).toEqual(["Website A"]);
  expect(await asUser(buyer,"select jsonb_agg(title order by title) result from public.space_projects")).toEqual(["Project A"]);
  expect(await asUser(other,"select jsonb_agg(title order by title) result from public.space_projects")).toEqual(["Project B"]);
});
test("direct RPC manipulation cannot cross scope in support, design, files, analytics or subscriptions", async () => {
  const calls: [string,unknown[]][] = [
    ["select public.space_action($1,'ticket',null,null,'{\"title\":\"Cross scope\",\"body\":\"Must be denied\"}',$2) result",[orgB,crypto.randomUUID()]],
    ["select public.design_workspace($1,false) result",[orgB]],
    ["select public.design_action('request',$1,$2,$3,false) result",[orgB,{project:projectB,title:"Cross scope",brief:"Must be denied"},crypto.randomUUID()]],
    ["select public.project_files('list',$1) result",[projectB]],
    ["select public.site_metrics($1) result",[orgB]],
    ["select public.subscription_workspace(false,$1) result",[orgB]],
    ["select public.billing_read(false,$1,null) result",[orgB]],
  ];
  for (const [sql,params] of calls) expect(await asUser(buyer,sql,params)).toMatchObject({status:"denied"});
});
test("preserves owner approval boundaries and founder filtering", async () => {
  const approval = "select public.space_action($1,'approve',$2,1,'{}',$3) result";
  expect(await asUser(member,approval,[orgA,projectA,crypto.randomUUID()])).toMatchObject({status:"denied"});
  expect(await asUser(buyer,approval,[orgA,projectA,crypto.randomUUID()])).toMatchObject({status:"saved"});
  expect(await asUser(admin,"select public.design_workspace($1,true) result",[orgB])).toMatchObject({status:"ok"});
  expect(await asUser(admin,"select public.design_workspace($1,true) result",[orgB],"aal1")).toMatchObject({status:"denied"});
  expect(await asUser(admin,"select public.founder_workspace($1) result",[orgB])).toMatchObject({status:"ok"});
});
test("buyer packs stay personal while invoices and subscription IDs stay canonical", async () => {
  const subA=crypto.randomUUID(),subB=crypto.randomUUID(),market=crypto.randomUUID(),invoiceB=crypto.randomUUID();
  await db.query("insert into northfield_private.subscriptions(id,organization_id,plan_id,plan_name,interval_months,amount_paise,policy_version,terms) values($1,$2,'starter','Starter',1,49900,'care-v1','Synthetic local terms'),($3,$4,'starter','Starter',1,49900,'care-v1','Synthetic local terms')",[subA,orgA,subB,orgB]);
  await db.query("insert into northfield_private.billing_invoices(id,kind,buyer_id,organization_id,subscription_id,lines,amount_paise,merchant) values($1,'market',$2,null,null,'[]',29900,'{}'),($3,'subscription',null,$4,$5,'[]',49900,'{}')",[market,buyer,invoiceB,orgB,subB]);
  expect(await asUser(buyer,"select public.billing_read(false,null,$1) result",[market])).toMatchObject({status:"ok"});
  expect(await asUser(other,"select public.billing_read(false,null,$1) result",[market])).toMatchObject({status:"denied"});
  expect(await asUser(buyer,"select public.billing_read(false,null,$1) result",[invoiceB])).toMatchObject({status:"denied"});
  expect(await asUser(buyer,"select public.billing_action('submit',$1,null,'{}',$2) result",[invoiceB,crypto.randomUUID()])).toMatchObject({status:"denied"});
  expect(await asUser(buyer,"select public.subscription_action('accept',$1,null,1,'{}',$2) result",[subB,crypto.randomUUID()])).toMatchObject({status:"denied"});
});
test("ambiguous and removed mappings fail closed with no first-workspace fallback", async () => {
  await db.query("delete from northfield_private.account_workspaces where user_id=$1",[buyer]);
  expect(await asUser(buyer,"select public.client_workspace_id() result")).toBeNull();
  expect(await asUser(buyer,"select public.design_workspace($1,false) result",[orgA])).toMatchObject({status:"denied"});
  expect(await asUser(buyer,"select jsonb_agg(title) result from public.space_websites")).toBeNull();
  await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$2)",[buyer,orgA]);
  await db.query("delete from public.memberships where user_id=$1 and organization_id=$2",[buyer,orgA]);
  expect(await asUser(buyer,"select public.client_workspace_id() result")).toBeNull();
  await db.query("insert into public.memberships values($1,$2,'owner')",[buyer,orgA]);
});
test("private implementations cannot be called directly by clients", async () => {
 const result=await db.query("select has_function_privilege('authenticated','northfield_private.module02_design_workspace(uuid,boolean)','execute') allowed");
 expect(result.rows[0]).toEqual({allowed:false});
});

test("owner validation reports the expected installed scope boundary",async()=>{
 const row=(await db.query<{northfield_client_workspace_check:Record<string,unknown>}>(validation)).rows[0]!.northfield_client_workspace_check;
 expect(row).toMatchObject({boundary_count:11,preserved_count:9,anonymous_boundary_execution:0,authenticated_boundary_execution:11,authenticated_preserved_execution:0,service_preserved_execution:0,unsafe_boundary_configuration:0,invalid_mappings:0});
});

test("guarded service-only local founder adapter still reaches the scoped public RPC", async () => {
 const result=await db.transaction(async tx=>{
  await tx.exec("set local role service_role");
  return (await tx.query<{result:{status:string}}>("select public.service_local_founder($1,'design_workspace',$2) result",[admin,{p_org:orgB,p_founder:true}])).rows[0]!.result;
 });
 expect(result.status).toBe("ok");
});
