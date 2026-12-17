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

import assignmentAudit from "../../supabase/migrations/20261216080000_workspace_assignment_audit.sql?raw";
import validation from "../../../manual-sql/36-founder-activity-validation.sql?raw";
import activity from "../../supabase/migrations/20261217110000_founder_activity.sql?raw";
import inbox from "../../supabase/migrations/20261217100000_notification_inbox.sql?raw";
import invitations from "../../supabase/migrations/20261216150000_meeting_invitations.sql?raw";
import independentDesign from "../../supabase/migrations/20261216140000_independent_design_requests.sql?raw";

import ordersLibrary from "../../supabase/migrations/20261216130000_template_orders_library.sql?raw";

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
    assignmentAudit,

    gates,

    products,

    payments,

    planCatalog,

    ordersLibrary,
    independentDesign,
    invitations,
    inbox,
    activity,
  ]) {
    if(migration===inbox) await db.exec(`insert into auth.users(id,email,email_confirmed_at) values('00000000-0000-4000-8000-000000000001','historical@example.invalid',now());
     insert into public.organizations(id,name) values('00000000-0000-4000-8000-000000000002','Historical fixture');
     insert into public.space_projects(id,organization_id,title,published) values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002','Historical project',true);
     insert into northfield_private.notification_events(id,event_key,kind,project_id,organization_id,record_id,project_title,revision) values('00000000-0000-4000-8000-000000000004','historical-event','project_update','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',gen_random_uuid(),'Historical event',1);
     insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email,state) values('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','historical@example.invalid','delivered');`);
    if(migration===activity) await db.exec("insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key,created_at) values('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','save_project','00000000-0000-4000-8000-000000000003',gen_random_uuid(),'2020-01-01T00:00:00Z')");
    await db.exec(migration);
  }

  await db.query(
    "insert into auth.users(id,email,email_confirmed_at) values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())",

    [admin, buyer, other, member],
  );

  await db.query("insert into public.founder_admins(user_id) values($1)", [
    admin,
  ]);
}, 120000);

afterAll(() => db.close());



async function call(actor:string,action='list',body:object={},aal='aal2') {return asUser<{status:string;rows:Array<{event_id:string;action:string;category:string;target_id:string|null;actor_id:string|null;actor_role:string;changes:object;result:string;correlation_id:string|null}>;total:number;anchor:{at:string;id:string};next:{at:string;id:string}|null;target:{available:boolean;title:string;id:string;section:string}}>(actor,"select public.founder_activity($1,$2) result",[action,body],aal);}
test('founder activity chain replays with safe history and MFA denial',async()=>{
 expect((await call(buyer)).status).toBe('denied');expect((await call(admin,'list',{},'aal1')).status).toBe('denied');expect((await call(admin)).status).toBe('ok');
});

const orgA=crypto.randomUUID(),projectA=crypto.randomUUID();
beforeAll(async()=>{
 await db.query("insert into public.organizations(id,name) values($1,'Local activity workspace')",[orgA]);
 await db.query("insert into public.memberships values($1,$2,'owner')",[buyer,orgA]);await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$2)",[buyer,orgA]);
 await db.query("insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Local activity project',true)",[projectA,orgA]);
});
test('retained timestamps and unknown historical metadata stay honest; projection is private',async()=>{
 const historical=(await call(admin,'list',{from:'2019-01-01T00:00:00Z',to:'2021-01-01T00:00:00Z'}));expect(historical.rows).toHaveLength(1);expect(historical.rows[0]?.action).toBe('save_project');
 expect((await db.query<{ok:boolean}>("select has_table_privilege('authenticated','northfield_private.activity_feed','select') ok")).rows[0]!.ok).toBe(false);
 expect((await db.query<{ok:boolean}>("select has_function_privilege('authenticated','public.record_auth_activity(uuid,text,text,uuid)','execute') ok")).rows[0]!.ok).toBe(false);
});
test('ordinary founder save logs once with exact correlation; retry and rollback add no success',async()=>{
 const key=crypto.randomUUID(),body={title:'Created through existing founder engine',scope:'PRIVATE SCOPE SENTINEL',published:true,due_date:'',preview_url:''};
 const run=()=>asUser<{status:string;id:string}>(admin,"select public.founder_action('create_project',$1,null,null,$2,$3) result",[orgA,body,key]);const saved=await run();expect(saved.status).toBe('saved');expect((await run()).id).toBe(saved.id);
 const rows=(await call(admin,'list',{target:saved.id})).rows;expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({actor_id:admin,actor_role:'founder',action:'create_project',correlation_id:key,result:'saved'});
 expect(JSON.stringify(rows)).not.toContain('PRIVATE SCOPE');expect((await call(admin,'resolve',{id:rows[0]!.event_id})).target).toMatchObject({available:true,id:saved.id,section:'projects'});
 const count=(await call(admin)).total;await expect(db.transaction(async tx=>{await tx.query("insert into northfield_private.founder_audit(actor_id,action,request_key) values($1,'rollback_fixture',gen_random_uuid())",[admin]);throw new Error('rollback');})).rejects.toThrow('rollback');expect((await call(admin)).total).toBe(count);
});
test('client support, membership and file facts capture actor and safe fields',async()=>{
 const ticket=await asUser<{status:string;id:string}>(buyer,"select public.space_action($1,'ticket',null,null,$2,$3) result",[orgA,{title:'Activity support ticket',body:'PRIVATE SUPPORT BODY THAT STAYS OUT OF AUDIT'},crypto.randomUUID()]);expect(ticket.status).toBe('saved');expect((await call(admin,'list',{target:ticket.id})).rows[0]).toMatchObject({actor_id:buyer,category:'support',target_id:ticket.id});
 await db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[admin]);await tx.query("update public.memberships set role='member' where user_id=$1 and organization_id=$2",[buyer,orgA]);});
 const memberships=(await call(admin,'list',{category:'accounts',actor:admin})).rows;expect(memberships[0]).toMatchObject({action:'membership_update',actor_role:'founder',changes:{role:'member'}});
 await db.query("update public.memberships set role='owner' where user_id=$1 and organization_id=$2",[buyer,orgA]);
 const file=crypto.randomUUID();await db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[buyer]);await tx.query("insert into northfield_private.project_files(id,organization_id,project_id,actor_id,request_key,input,name,mime,size,sha256,kind,path,revision,state) values($1,$2,$3,$4,gen_random_uuid(),'{}','PRIVATE FILENAME','application/pdf',100,repeat('a',64),'asset','PRIVATE STORAGE PATH',1,'ready')",[file,orgA,projectA,buyer]);});
 expect((await call(admin,'list',{target:file})).rows[0]).toMatchObject({action:'file_ready',actor_id:buyer,actor_role:'client',changes:{state:'ready',published:false}});expect(JSON.stringify((await call(admin,'list',{target:file})).rows)).not.toMatch(/PRIVATE FILENAME|PRIVATE STORAGE PATH/);
 await db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[buyer]);await tx.query("update northfield_private.project_files set state='removed' where id=$1",[file]);});expect((await call(admin,'list',{target:file})).rows.find(row=>row.action==='file_removed')?.correlation_id).toBeNull();
});
test('design, meetings, care, billing, product and studio histories project without private payloads or founder echoes',async()=>{
 const design=await asUser<{status:string;id:string}>(buyer,"select public.design_action('request',null,$1,$2,false) result",[{mode:'existing',project:projectA,title:'Local design activity',brief:'PRIVATE sufficiently detailed design brief for testing',deadline:'2027-02-01'},crypto.randomUUID()]);expect(design.status).toBe('saved');expect((await call(admin,'list',{target:design.id})).rows).toHaveLength(1);
 const start=new Date(Math.ceil(Date.now()/60000)*60000+86400000).toISOString();const meeting=await asUser<{status:string;id:string}>(buyer,"select public.meeting_action('invite_founder',null,null,$1,$2) result",[{title:'Activity meeting',confirmed:true,starts_at:start,ends_at:new Date(Date.parse(start)+1800000).toISOString()},crypto.randomUUID()]);expect(meeting.status).toBe('saved');expect((await call(admin,'list',{target:meeting.id})).rows[0]?.category).toBe('meetings');
 const invoice=(await db.query<{id:string}>("insert into northfield_private.billing_invoices(kind,buyer_id,lines,amount_paise,merchant) values('market',$1,'[]',100,'{}') returning id",[buyer])).rows[0]!.id;
 await db.query("insert into northfield_private.billing_events(invoice_id,actor_id,event,details) values($1,$2,'reject','{\"reason\":\"PRIVATE BANK REASON\",\"reference\":\"PRIVATE FULL BANK REFERENCE\"}')",[invoice,admin]);expect((await call(admin,'list',{target:invoice})).rows[0]).toMatchObject({action:'reject',result:'saved',actor_role:'founder'});
 const sub=(await db.query<{id:string}>("insert into northfield_private.subscriptions(organization_id,plan_id,plan_name,interval_months,amount_paise,policy_version,terms) values($1,'starter','Starter',1,49900,'care-v1','Private terms') returning id",[orgA])).rows[0]!.id;await db.query("insert into northfield_private.subscription_history(subscription_id,action,details) values($1,'expired','{\"private\":\"PRIVATE CARE BODY\"}')",[sub]);expect((await call(admin,'list',{target:sub})).rows[0]).toMatchObject({actor_id:null,actor_role:'system',category:'subscriptions'});
 await db.query("insert into northfield_private.product_operations(actor_id,request_key,input,result) values($1,gen_random_uuid(),'{\"action\":\"save_product\",\"body\":{\"slug\":\"cafe-collection\",\"delivery_url\":\"PRIVATE DELIVERY URL\"}}','{\"status\":\"saved\"}')",[admin]);
 await db.query("insert into northfield_private.studio_history(actor_id,action,target,before_value,after_value) values($1,'settings','singleton','{\"secret\":\"PRIVATE SETTING\"}','{}')",[admin]);
 const result=await call(admin,'list',{limit:50});expect(result.rows.some(r=>r.category==='templates')).toBe(true);expect(result.rows.some(r=>r.category==='settings')).toBe(true);expect(JSON.stringify(result)).not.toMatch(/PRIVATE BANK|PRIVATE FULL|PRIVATE CARE|PRIVATE DELIVERY|PRIVATE SETTING|PRIVATE SUPPORT/);
});
test('authentication outcomes are service-only, redacted, deduplicated and append-only',async()=>{
 const id=crypto.randomUUID();const send=(result='rejected')=>db.transaction(async tx=>{await tx.exec('set local role service_role');return (await tx.query<{result:{status:string}}>("select public.record_auth_activity($1,'login',$2,$3) result",[id,result,buyer])).rows[0]!.result;});
 expect((await send()).status).toBe('saved');await send();expect((await send('accepted')).status).toBe('conflict');const rows=(await call(admin,'list',{result:'rejected'})).rows.filter(row=>row.correlation_id===id);expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({actor_id:null,actor_role:'anonymous',target_id:null});
 const dbId=rows[0]!.event_id.split(':')[1];await expect(db.query("update northfield_private.activity_gaps set action='tampered' where id=$1",[dbId])).rejects.toThrow('append-only');await expect(db.query('delete from northfield_private.activity_gaps where id=$1',[dbId])).rejects.toThrow('append-only');
});
test('timestamp and stable-id pages traverse more than 100 equal-time rows, filter before paging and exclude normal new arrivals',async()=>{
 await db.query("insert into northfield_private.founder_audit(actor_id,organization_id,action,record_id,request_key,created_at) select $1,$2,'page_fixture',$3,gen_random_uuid(),'2026-12-01T00:00:00Z'::timestamptz from generate_series(1,125)",[admin,orgA,projectA]);
 const first=await call(admin,'list',{q:'page_fixture',limit:20});expect(first.total).toBe(125);expect(first.rows).toHaveLength(20);const seen=new Set<string>();let page=first;
 await db.query("insert into northfield_private.founder_audit(actor_id,action,request_key) values($1,'page_fixture',gen_random_uuid())",[admin]);
 for(;;){for(const row of page.rows){expect(seen.has(row.event_id)).toBe(false);seen.add(row.event_id);}if(!page.next)break;page=await call(admin,'list',{q:'page_fixture',limit:20,anchorAt:first.anchor.at,anchorId:first.anchor.id,beforeAt:page.next.at,beforeId:page.next.id});}expect(seen.size).toBe(125);
 expect((await call(admin,'list',{q:'%_'})).rows).toEqual([]);expect((await call(admin,'list',{actor:buyer,category:'support'})).rows.every(row=>row.actor_id===buyer&&row.category==='support')).toBe(true);
 expect((await call(admin,'list',{client:buyer,organization:orgA})).rows.length).toBeGreaterThan(0);expect((await call(admin,'list',{limit:51})).status).toBe('invalid');expect((await call(admin,'list',{beforeId:'founder:'+admin})).status).toBe('invalid');
});
test('missing targets are safe and source histories stay available; revoked founder and adapter checks',async()=>{
 const id=(await call(admin,'list',{q:'page_fixture',target:projectA})).rows[0]!.event_id;expect((await call(admin,'resolve',{id})).target.available).toBe(true);
 await db.query('update northfield_private.founder_audit set record_id=null where id=$1',[id.split(':')[1]]);expect((await call(admin,'resolve',{id})).target.available).toBe(false);
 const local=await db.transaction(async tx=>{await tx.exec('set local role service_role');return (await tx.query<{result:{status:string}}>("select public.service_local_founder($1,'founder_activity',$2) result",[admin,{p_action:'list',p_body:{limit:1}}])).rows[0]!.result;});expect(local.status).toBe('ok');
 await db.query('delete from public.founder_admins where user_id=$1',[admin]);expect((await db.query<{actor_role:string}>("select actor_role from northfield_private.activity_feed where source='billing_events' and actor_id=$1 limit 1",[admin])).rows[0]!.actor_role).toBe('founder');expect((await call(admin)).status).toBe('denied');await db.query('insert into public.founder_admins(user_id) values($1)',[admin]);
});
test('owner metadata matches all narrow grants and integrity checks',async()=>{
 const result=(await db.query<{northfield_founder_activity_check:object}>(validation)).rows[0]!.northfield_founder_activity_check;expect(result).toMatchObject({gap_rls:true,private_table_access:0,private_view_access:0,private_execution:0,anonymous_activity:false,authenticated_activity:true,service_direct_activity:false,anonymous_auth_writer:false,authenticated_auth_writer:false,service_auth_writer:true,append_only_trigger:true,capture_triggers:11,activity_indexes:13,local_adapter:true,duplicate_events:0,duplicate_gap_keys:0,unsafe_gap_fields:0});
});
