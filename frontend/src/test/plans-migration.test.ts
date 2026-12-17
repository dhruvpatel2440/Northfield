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
import payments from "../../supabase/migrations/20261216110000_shared_payment_engine.sql?raw";
import planCatalog from "../../supabase/migrations/20261216120000_plans_subscriptions.sql?raw";
import validation from "../../../manual-sql/26-plans-subscriptions-validation.sql?raw";
import products from "../../supabase/migrations/20261216100000_template_products.sql?raw";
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
    products,
    payments,
    planCatalog,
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

type Result={status:string;id:string;revision:number;invoice:string;rows:{id:string}[]};
const org=crypto.randomUUID(),otherOrg=crypto.randomUUID();
const call=(actor:string,action:string,body:object={},id:string|null=null,revision:number|null=null,organization:string|null=null,key:string=crypto.randomUUID(),aal="aal2")=>asUser<Result>(actor,"select public.subscription_action($1,$2,$3,$4,$5,$6) result",[action,id,organization,revision,body,key],aal);
const content={name:"Synthetic care",description:"A new authoritative care plan for local verification.",monthly_paise:61000,yearly_paise:610000,setup_paise:0,version:"local-v1",terms:"Local care terms with manual renewal and seven-day recovery grace.",features:["Local agreed care update"],capabilities:{care_updates:true,care_priority:false},intervals:[1,12]};
const contact={full_name:"Synthetic Buyer",business_name:"Synthetic business",phone:"+919999999999",city:"Surat"};
const purchase=(actor=buyer,extra:object={},key?:string)=>call(actor,"purchase",{plan:"local-care",plan_revision:2,interval_months:1,billing:contact,confirmed:true,...extra},null,null,null,key);
const credit=(id:string,amount:number)=>({credit_id:id,amount_paise:amount,currency:"INR",recipient_vpa:"dhruvkhirsariya590@oksbi",credited_at:"2026-01-01",bank_confirmed:true,late_confirmed:false,reason:"Local independent synthetic bank reconciliation"});
const billingAction=(actor:string,action:string,invoice:string,body:object,key:string=crypto.randomUUID())=>asUser<Result>(actor,"select public.billing_action($1,$2,null,$3,$4) result",[action,invoice,body,key]);
let purchased:Result;
test("founder plan CRUD is MFA-gated, versioned and public-only after explicit publication",async()=>{
 await db.query("insert into public.organizations(id,name) values($1,'Synthetic plan A'),($2,'Synthetic plan B')",[org,otherOrg]);
 await db.query("insert into public.memberships values($1,$4,'owner'),($2,$5,'owner'),($3,$4,'member')",[buyer,other,member,org,otherOrg]);
 await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$4),($2,$5),($3,$4)",[buyer,other,member,org,otherOrg]);
 expect((await call(buyer,"create_plan",{plan:"local-care",content})).status).toBe("denied");
 expect((await call(admin,"create_plan",{plan:"local-care",content},null,null,null,undefined,"aal1")).status).toBe("denied");
 const key=crypto.randomUUID(),first=await call(admin,"create_plan",{plan:"local-care",content},null,null,null,key);expect(first).toMatchObject({status:"saved",revision:1});
 expect(await call(admin,"create_plan",{plan:"local-care",content},null,null,null,key)).toEqual(first);
 expect((await call(admin,"create_plan",{plan:"local-care",content})).status).toBe("duplicate");
 expect(JSON.stringify((await db.query("select public.subscription_catalog() result")).rows)).not.toContain("local-care");
 expect((await call(admin,"publish_plan",{plan:"local-care",confirmed:true},null,1)).status).toBe("saved");
 expect(JSON.stringify((await db.query("select public.subscription_catalog() result")).rows)).toContain("local-care");
});
test("owner self-purchase freezes the published version and billing; pending grants no capabilities",async()=>{
 expect((await purchase(member)).status).toBe("denied");
 expect((await purchase(buyer,{content:{...content,amount_paise:100,capabilities:{care_priority:true}}})).status).toBe("invalid");
 expect((await purchase(buyer,{plan_revision:1})).status).toBe("stale");
 const key=crypto.randomUUID();purchased=await purchase(buyer,{},key);expect(purchased.status).toBe("saved");expect(await purchase(buyer,{},key)).toEqual(purchased);expect((await purchase()).status).toBe("conflict");
 expect(await asUser(buyer,"select public.subscription_capability($1,'care_updates') result",[org])).toBe(false);
 expect((await db.query("select amount_paise,billing_snapshot->>'email' email from northfield_private.billing_invoices where id=$1",[purchased.invoice])).rows[0]).toEqual({amount_paise:61000,email:"buyer@example.com"});
 expect((await call(admin,"save_plan",{plan:"local-care",content:{...content,monthly_paise:71000,terms:"New terms for future consent only"}},null,1)).status).toBe("stale");
 expect((await call(admin,"save_plan",{plan:"local-care",content:{...content,monthly_paise:71000,terms:"New terms for future consent only"}},null,2)).status).toBe("saved");
 expect((await db.query("select amount_paise,terms from northfield_private.subscriptions where id=$1",[purchased.id])).rows[0]).toEqual({amount_paise:61000,terms:content.terms});
 expect((await billingAction(buyer,"submit",purchased.invoice,{reference:"LOCALCAREPAYMENT",confirmed:true})).status).toBe("saved");
 const results=await Promise.all([billingAction(admin,"verify",purchased.invoice,credit("LOCALCARECREDIT",61000)),billingAction(admin,"verify",purchased.invoice,credit("LOCALCARECREDIT",61000))]);expect(results.map(result=>result.status)).toEqual(["saved","saved"]);
 expect((await db.query("select count(*)::int count from northfield_private.subscription_cycles where subscription_id=$1 and fulfilled",[purchased.id])).rows[0]).toEqual({count:1});
 expect(await asUser(buyer,"select public.subscription_capability($1,'care_updates') result",[org])).toBe(true);
 expect(await asUser(buyer,"select public.subscription_capability($1,'care_priority') result",[org])).toBe(false);
 expect(await asUser(other,"select public.subscription_capability($1,'care_updates') result",[org])).toBe(false);
});
test("new care requests are enforced in SQL at end-exclusive time while ordinary support remains available",async()=>{
 const send=(action:string)=>asUser<Result>(buyer,"select public.space_action($1,$2,null,null,$3,$4) result",[org,action,{title:"Synthetic care request",body:"Local scoped care request details",capability:"care_updates"},crypto.randomUUID()]);
 expect((await send("care_request")).status).toBe("saved");
 const end=(await db.query<{period_end:string}>("select period_end from northfield_private.subscriptions where id=$1",[purchased.id])).rows[0]!.period_end;
 expect((await db.query("select northfield_private.paid_care_capability($1,'care_updates',$2::timestamptz-interval '1 microsecond') before,northfield_private.paid_care_capability($1,'care_updates',$2::timestamptz) boundary",[org,end])).rows[0]).toEqual({before:true,boundary:false});
 await db.query("update northfield_private.subscriptions set period_start=now()-interval '1 month',period_end=now()-interval '1 second',status='active' where id=$1",[purchased.id]);
 expect((await send("care_request")).status).toBe("subscription_required");expect((await send("ticket")).status).toBe("saved");
 const workspace=await asUser<{rows:{effective_status:string}[]}>(buyer,"select public.subscription_workspace(false,null) result");expect(workspace.rows[0]?.effective_status).toBe("grace");
 await db.query("update northfield_private.subscriptions set period_end=$2 where id=$1",[purchased.id,end]);
});
test("private custom offers bind the selected owner and enforce expiry, rejection and withdrawal",async()=>{
 const body={plan:"local-care",plan_revision:3,interval_months:12,owner:other,expires_at:new Date(Date.now()+86400000).toISOString(),confirmed:true,content:{name:"Synthetic private care",amount_paise:99999,version:"private-v1",terms:"Private accepted scope and manual renewal terms",features:["Private agreed care"],capabilities:{care_updates:true,care_priority:true}}};
 let offered=await call(admin,"offer",body,null,null,otherOrg);expect(offered.status).toBe("saved");
 const a=await asUser<{rows:{id:string}[]}>(buyer,"select public.subscription_workspace(false,null) result");expect(a.rows.some(row=>row.id===offered.id)).toBe(false);
 expect((await call(buyer,"accept",{confirmed:true},offered.id,1)).status).toBe("denied");
 await db.query("update northfield_private.subscriptions set offer_expires_at=now()-interval '1 second' where id=$1",[offered.id]);
 expect((await call(other,"accept",{confirmed:true},offered.id,1)).status).toBe("offer_expired");
 expect((await call(admin,"withdraw",{confirmed:true},offered.id,1)).status).toBe("saved");
 offered=await call(admin,"offer",body,null,null,otherOrg);expect((await call(other,"reject_offer",{confirmed:true},offered.id,1)).status).toBe("saved");
 offered=await call(admin,"offer",body,null,null,otherOrg);const accepted=await call(other,"accept",{confirmed:true},offered.id,1);expect(accepted.status).toBe("saved");
 expect((await db.query("select amount_paise,terms from northfield_private.billing_invoices cross join lateral (select lines->0->>'terms' terms) t where id=$1",[accepted.invoice])).rows[0]).toEqual({amount_paise:99999,terms:body.content.terms});
 await billingAction(other,"submit",accepted.invoice,{reference:"PRIVATECAREPAYMENT",confirmed:true});expect((await billingAction(admin,"verify",accepted.invoice,credit("PRIVATECARECREDIT",99999))).status).toBe("saved");
 expect(await asUser(other,"select public.subscription_capability($1,'care_priority') result",[otherOrg])).toBe(true);
 expect(await asUser<Result>(other,"select public.space_action($1,'care_request',null,null,$2,$3) result",[otherOrg,{title:"Priority local care",body:"Synthetic accepted priority care request",capability:"care_priority"},crypto.randomUUID()])).toMatchObject({status:"saved"});
 const support=await asUser<{tickets:{care_capability:string|null}[]}>(admin,"select public.founder_workspace(null) result");expect(support.tickets.some(ticket=>ticket.care_capability==="care_priority")).toBe(true);
});
test("archival preserves existing renewal contracts, scheduler dedup and calendar arithmetic",async()=>{
 expect((await call(admin,"archive_plan",{plan:"local-care",confirmed:true},null,3)).status).toBe("saved");
 expect(JSON.stringify((await db.query("select public.subscription_catalog() result")).rows)).not.toContain("local-care");
 await db.query("update northfield_private.subscriptions set period_start=now()-interval '25 days',period_end=now()+interval '5 days' where id=$1",[purchased.id]);
 const tick=()=>db.transaction(async tx=>{await tx.exec("set local role service_role");return(await tx.query("select public.subscription_service() result")).rows[0];});await tick();await tick();
 expect((await db.query("select count(*)::int count from northfield_private.subscription_cycles where subscription_id=$1 and not fulfilled",[purchased.id])).rows[0]).toEqual({count:1});
 expect((await db.query("select count(*)::int count from northfield_private.notification_events where subscription_id=$1",[purchased.id])).rows[0]).toEqual({count:1});
 expect(new Date((await db.query<{end_at:string}>("select northfield_private.subscription_end('2027-01-31T05:30:00Z',1,31) end_at")).rows[0]!.end_at).toISOString()).toBe("2027-02-28T05:30:00.000Z");
 expect((await call(admin,"list_plans",{limit:1,offset:0})).rows).toHaveLength(1);
});
test("cancel/resume preserve the paid term, and legacy founder offers still accept through the new boundary",async()=>{
 let row=(await db.query<{revision:number;period_end:string}>("select revision,period_end from northfield_private.subscriptions where id=$1",[purchased.id])).rows[0]!;
 expect((await call(buyer,"cancel",{confirmed:true},purchased.id,row.revision)).status).toBe("saved");
 expect((await db.query("select period_end from northfield_private.subscriptions where id=$1",[purchased.id])).rows[0]).toEqual({period_end:row.period_end});
 row=(await db.query<{revision:number;period_end:string}>("select revision,period_end from northfield_private.subscriptions where id=$1",[purchased.id])).rows[0]!;
 expect((await call(buyer,"resume",{confirmed:true},purchased.id,row.revision)).status).toBe("saved");
 const third=crypto.randomUUID();await db.query("insert into public.organizations(id,name) values($1,'Synthetic legacy offer')",[third]);await db.query("insert into public.memberships values($1,$2,'owner')",[member,third]);await db.query("update northfield_private.account_workspaces set organization_id=$2 where user_id=$1",[member,third]);
 const offered=await call(admin,"create",{plan:"starter",interval_months:1,confirmed:true},null,null,third);expect(offered.status).toBe("saved");
 expect((await call(member,"accept",{confirmed:true},offered.id,1)).status).toBe("saved");
 const unused=await call(admin,"create_plan",{plan:"local-disposable",content});expect(unused.status).toBe("saved");expect((await call(admin,"delete_plan",{plan:"local-disposable",confirmed:true},null,1)).status).toBe("saved");
 expect((await db.query("select count(*)::int count from northfield_private.plan_versions where plan_id='local-disposable'")).rows[0]).toEqual({count:2});
});
test("owner validation confirms approval, private grants, publication and existing price preservation",async()=>{
 const result=(await db.query<{northfield_plans_check:Record<string,unknown>}>(validation)).rows[0]!.northfield_plans_check;
 expect(result).toMatchObject({private_tables:2,direct_private_access:0,plan_columns:9,subscription_columns:6,care_request_column:true,anonymous_catalog:true,anonymous_subscription_action:false,authenticated_subscription_action:true,anonymous_capability:false,authenticated_capability:true,direct_private_capability:false,preserved_boundary_execution:0,billing_lock_boundary:true,policy:{approved:true,version:"care-access-v1",feature_grace:false},incomplete_published_plans:0,missing_current_plan_versions:0,overlapping_open_plans:0});
 const local=await db.transaction(async tx=>{await tx.exec("set local role service_role");return(await tx.query<{result:Result}>("select public.service_local_founder($1,'subscription_action',$2) result",[admin,{p_action:"list_plans",p_body:{limit:1}}])).rows[0]!.result;});expect(local.status).toBe("ok");expect(local.rows).toHaveLength(1);
});
test("a due approved cancellation closes at purchase time without waiting for the scheduler",async()=>{
 const row=(await db.query<{revision:number}>("select revision from northfield_private.subscriptions where id=$1",[purchased.id])).rows[0]!;
 expect((await call(buyer,"cancel",{confirmed:true},purchased.id,row.revision)).status).toBe("saved");
 await db.query("update northfield_private.subscriptions set period_end=now()-interval '1 second' where id=$1",[purchased.id]);
 await db.query("update northfield_private.subscription_cycles set service_end=now()-interval '1 second' where subscription_id=$1 and fulfilled",[purchased.id]);
 const fresh=await call(buyer,"purchase",{plan:"starter",plan_revision:1,interval_months:1,billing:contact,confirmed:true});expect(fresh.status).toBe("saved");
 expect((await db.query("select status from northfield_private.subscriptions where id=$1",[purchased.id])).rows[0]).toEqual({status:"cancelled"});
 expect((await db.query("select count(*)::int count from northfield_private.subscriptions where organization_id=$1 and status<>'cancelled'",[org])).rows[0]).toEqual({count:1});
 expect(await asUser(buyer,"select public.subscription_capability($1,'care_updates') result",[org])).toBe(false);
});

