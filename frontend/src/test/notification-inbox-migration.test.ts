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

import validation from "../../../manual-sql/34-notification-inbox-validation.sql?raw";
import inbox from "../../supabase/migrations/20261217100000_notification_inbox.sql?raw";
import invitations from "../../supabase/migrations/20261216150000_meeting_invitations.sql?raw";
import independentDesign from "../../supabase/migrations/20261216140000_independent_design_requests.sql?raw";

import ordersLibrary from "../../supabase/migrations/20261216130000_template_orders_library.sql?raw";

import products from "../../supabase/migrations/20261216100000_template_products.sql?raw";

import gates from "../../supabase/migrations/20261216090000_authenticated_public_actions.sql?raw";

import scope from "../../supabase/migrations/20261216070000_client_workspace_scope.sql?raw";

import type { InboxPage, InboxTarget } from "../lib/inbox-contract";
type Result = Omit<Partial<InboxPage>, "status"> & { status: string; target?: InboxTarget };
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

    ordersLibrary,
    independentDesign,
    invitations,
    inbox,
  ]) {
    if(migration===inbox) await db.exec(`insert into auth.users(id,email,email_confirmed_at) values('00000000-0000-4000-8000-000000000001','historical@example.invalid',now());
     insert into public.organizations(id,name) values('00000000-0000-4000-8000-000000000002','Historical fixture');
     insert into public.space_projects(id,organization_id,title,published) values('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002','Historical project',true);
     insert into northfield_private.notification_events(id,event_key,kind,project_id,organization_id,record_id,project_title,revision) values('00000000-0000-4000-8000-000000000004','historical-event','project_update','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',gen_random_uuid(),'Historical event',1);
     insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email,state) values('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000001','historical@example.invalid','delivered');`);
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


async function inboxCall(actor: string, action = "list", body: object = {}, founder = false, aal = "aal2") {
 return asUser<Result>(actor,"select public.notification_inbox($1,$2,$3) result",[action,body,founder],aal);
}
test("inbox schema replays without exposing direct access or backfilling history",async()=>{
 expect((await inboxCall(buyer)).rows).toEqual([]);
 expect((await db.query<{count:number}>("select count(*)::integer count from northfield_private.notification_inbox where recipient_id='00000000-0000-4000-8000-000000000001'")).rows[0]!.count).toBe(0);
 expect((await db.query<{allowed:boolean}>("select has_table_privilege('authenticated','northfield_private.notification_inbox','select,insert,update,delete') allowed")).rows[0]?.allowed).toBe(false);
 expect((await inboxCall(admin,"list",{},true,"aal1")).status).toBe("denied");
});

const orgA=crypto.randomUUID(),orgB=crypto.randomUUID(),projectA=crypto.randomUUID();
beforeAll(async()=>{
 await db.query("insert into public.organizations(id,name) values($1,'Inbox client workspace'),($2,'Other inbox workspace')",[orgA,orgB]);
 await db.query("insert into public.memberships values($1,$2,'owner'),($3,$2,'member'),($4,$5,'owner')",[buyer,orgA,member,other,orgB]);
 await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$2),($3,$4)",[buyer,orgA,other,orgB]);
 await db.query("insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Authorised current project',true)",[projectA,orgA]);
});
async function items(actor:string,kind:string,target:string){return (await db.query<{id:string;title:string;founder_only:boolean}>("select id,title,founder_only from northfield_private.notification_inbox where recipient_id=$1 and target_kind=$2 and target_id=$3 order by position",[actor,kind,target])).rows;}
async function updateProject(){return (await db.query<{id:string}>("insert into public.space_updates(organization_id,project_id,body,published,revision) values($1,$2,'PRIVATE RAW BODY MUST NEVER ENTER INBOX',true,1) returning id",[orgA,projectA])).rows[0]!.id;}
test("onboarding and project/feedback/approval events select intended recipients once",async()=>{
 expect((await items(admin,'onboarding',buyer)).length).toBe(1);expect((await items(buyer,'onboarding',buyer)).length).toBe(0);
 await updateProject();const mine=await items(buyer,'project',projectA);expect(mine.length).toBe(1);expect((await items(member,'project',projectA)).length).toBe(1);expect((await items(other,'project',projectA)).length).toBe(0);
 const target=await inboxCall(buyer,'resolve',{id:mine[0]!.id});expect(target.target).toMatchObject({id:projectA,title:'Authorised current project',section:'projects'});
 expect(JSON.stringify(await inboxCall(buyer))).not.toContain('PRIVATE RAW BODY');
 await db.query("insert into public.space_feedback(organization_id,project_id,actor_id,revision,body) values($1,$2,$3,1,'Private feedback text')",[orgA,projectA,buyer]);
 await db.query("insert into public.space_approvals(organization_id,project_id,actor_id,revision) values($1,$2,$3,1)",[orgA,projectA,buyer]);
 expect((await items(admin,'project',projectA)).map(x=>x.title).sort()).toEqual(['approval','feedback']);
 await db.exec("insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email,template_version) select event_id,recipient_id,recipient_email,'duplicate-local-version' from northfield_private.notification_outbox limit 1");
 expect((await items(buyer,'project',projectA)).length).toBe(1);
});
test("support create/reply/status and file sharing are transactional and private",async()=>{
 const ticket=(await db.query<{id:string}>("insert into public.space_tickets(organization_id,actor_id,title,body) values($1,$2,'Local support','Sensitive support body') returning id",[orgA,buyer])).rows[0]!.id;
 expect((await items(admin,'support',ticket)).length).toBe(1);expect((await items(other,'support',ticket)).length).toBe(0);
 await db.query("insert into public.space_ticket_comments(organization_id,ticket_id,actor_id,body) values($1,$2,$3,'Private comment body')",[orgA,ticket,admin]);
 await db.query("update public.space_tickets set status='resolved' where id=$1",[ticket]);
 expect((await items(buyer,'support',ticket)).length).toBe(2);
 const file=(await db.query<{id:string}>("insert into northfield_private.project_files(organization_id,project_id,actor_id,request_key,input,name,mime,size,sha256,kind,path,revision,state,published) values($1,$2,$3,gen_random_uuid(),'{}','Shared local asset','application/pdf',100,repeat('a',64),'asset',gen_random_uuid()::text,1,'ready',true) returning id",[orgA,projectA,admin])).rows[0]!.id;
 expect((await items(buyer,'file',file)).length).toBe(1);expect((await inboxCall(buyer,'resolve',{id:(await items(buyer,'file',file))[0]!.id})).target?.title).toBe('Shared local asset');
 await db.query("update northfield_private.project_files set published=false where id=$1",[file]);expect((await inboxCall(buyer,'resolve',{id:(await items(buyer,'file',file))[0]!.id})).status).toBe('unavailable');
});
test("meeting invitation/response and cancelled record links use canonical UUID access",async()=>{
 const start=new Date(Math.ceil(Date.now()/60000)*60000+86400000).toISOString(),end=new Date(Date.parse(start)+1800000).toISOString();
 const request=await asUser<{status:string;id:string}>(buyer,"select public.meeting_action('invite_founder',null,null,$1,$2) result",[{title:'Inbox meeting',starts_at:start,ends_at:end,confirmed:true},crypto.randomUUID()]);expect(request.status).toBe('saved');
 const notice=(await items(admin,'meeting',request.id))[0]!;expect(notice.founder_only).toBe(true);
 expect((await inboxCall(other,'resolve',{id:notice.id})).status).toBe('unavailable');expect((await inboxCall(admin,'resolve',{id:notice.id},true)).target?.section).toBe('meetings');
 await asUser(buyer,"select public.meeting_action('cancel',$1,1,$2,$3) result",[request.id,{reason:'Local cancellation'},crypto.randomUUID()]);
 expect((await inboxCall(admin,'resolve',{id:notice.id},true)).target?.summary).toBe('cancelled');
});
test("design history actions bridge to the right recipient without body or snapshot",async()=>{
 const request=await asUser<{status:string;id:string}>(buyer,"select public.design_action('request',null,$1,$2,false) result",[{mode:'existing',project:projectA,title:'Local inbox design',brief:'A sufficiently detailed local synthetic design brief',deadline:'2027-02-01'},crypto.randomUUID()]);expect(request.status).toBe('saved');
 expect((await items(admin,'design',request.id)).length).toBe(1);
 for(const action of ['scope','quote','draft','deliver','revision']){
 const h=(await db.query<{id:string}>("insert into northfield_private.design_history(request_id,actor_id,action,scope_version,draft_version,body,snapshot) values($1,$2,$3,1,1,'PRIVATE HISTORY BODY','{\"private\":true}') returning id",[request.id,admin,action])).rows[0]!.id;
 await db.query("select northfield_private.enqueue_design_notification($1,$2,$3,$4,true)",[request.id,h,action,admin]);
 }
 expect((await items(buyer,'design',request.id)).map(x=>x.title)).toEqual(['Design scope','Design quote','Design draft','Design deliver','Design revision']);
 expect(JSON.stringify(await inboxCall(buyer))).not.toContain('PRIVATE HISTORY BODY');
});
test("invoice/payment/refund and template events remain buyer scoped when mail fails",async()=>{
 const inv=(await db.query<{id:string}>("insert into northfield_private.billing_invoices(kind,buyer_id,lines,amount_paise,merchant) values('market',$1,'[{\"slug\":\"cafe-collection\",\"title\":\"Local pack\"}]',29900,'{}') returning id",[buyer])).rows[0]!.id;
 expect((await items(buyer,'invoice',inv)).length).toBe(1);expect((await items(member,'invoice',inv)).length).toBe(0);
 for(const kind of ['payment_submitted','payment_approved','payment_rejected','template_purchase']){
 // Fixture event is emitted through the canonical event/outbox producer boundary.
 const e=(await db.query<{id:string}>("insert into northfield_private.notification_events(event_key,kind,record_id,project_title,revision,invoice_id) values(gen_random_uuid()::text,$1,gen_random_uuid(),'NO PRIVATE BANK DETAILS',1,$2) returning id",[kind,inv])).rows[0]!.id;
 await db.query("insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email,state) values($1,$2,$3,'failed')",[e,kind==='payment_submitted'?admin:buyer,kind==='payment_submitted'?'founder@example.com':'buyer@example.com']);
 }
 expect((await items(buyer,'invoice',inv)).map(x=>x.title)).toEqual(['invoice issued','payment approved','payment rejected','template purchase']);
 await db.query("insert into northfield_private.billing_refunds(invoice_id,merchant_vpa,bank_reference,amount_paise,slugs,reason,refunded_at,actor_id) values($1,'fixture@bank','PRIVATEBANKREF',100,'[]','PRIVATE REASON',current_date,$2)",[inv,admin]);
 expect((await items(buyer,'invoice',inv)).at(-1)?.title).toBe('Refund recorded');expect((await inboxCall(member,'resolve',{id:(await items(buyer,'invoice',inv))[0]!.id})).status).toBe('unavailable');
 expect(JSON.stringify(await inboxCall(buyer))).not.toMatch(/PRIVATEBANKREF|PRIVATE REASON/);
});
test("care activation/renewal and reminder/grace/expiry target only current owners",async()=>{
 const sub=(await db.query<{id:string}>("insert into northfield_private.subscriptions(organization_id,plan_id,plan_name,interval_months,amount_paise,policy_version,terms) values($1,'starter','Starter',1,49900,'care-v1','Local terms') returning id",[orgA])).rows[0]!.id;
 for(let n=0;n<2;n++)await db.query("insert into northfield_private.subscription_history(subscription_id,actor_id,action) values($1,$2,'payment_activated')",[sub,admin]);
 for(const kind of ['subscription_reminder','subscription_grace','subscription_expired']){
 const e=(await db.query<{id:string}>("insert into northfield_private.notification_events(event_key,kind,record_id,project_title,revision,subscription_id) values(gen_random_uuid()::text,$1,$2,'Care event',1,$2) returning id",[kind,sub])).rows[0]!.id;
 await db.query("insert into northfield_private.notification_outbox(event_id,recipient_id,recipient_email) values($1,$2,'buyer@example.com')",[e,buyer]);
 }
 expect((await items(buyer,'subscription',sub)).length).toBe(5);expect((await items(member,'subscription',sub)).length).toBe(0);
});
test("rollback leaves no inbox or email event; scope changes deny cached targets",async()=>{
 const before=(await items(buyer,'project',projectA)).length;
 await expect(db.transaction(async tx=>{await tx.query("insert into public.space_updates(organization_id,project_id,body,published,revision) values($1,$2,'Rollback',true,1)",[orgA,projectA]);throw new Error('rollback');})).rejects.toThrow('rollback');expect((await items(buyer,'project',projectA)).length).toBe(before);
 const notice=(await items(buyer,'project',projectA))[0]!;await db.query('update public.space_projects set published=false where id=$1',[projectA]);expect((await inboxCall(buyer,'resolve',{id:notice.id})).status).toBe('unavailable');await db.query('update public.space_projects set published=true where id=$1',[projectA]);
 const read=(await inboxCall(buyer,'read',{id:notice.id}));expect(read.status).toBe('saved');expect((await inboxCall(other,'read',{id:notice.id})).status).toBe('unavailable');
 const timestamp=(await db.query<{read_at:Date}>('select read_at from northfield_private.notification_inbox where id=$1',[notice.id])).rows[0]!.read_at;await inboxCall(buyer,'read',{id:notice.id});expect((await db.query<{read_at:Date}>('select read_at from northfield_private.notification_inbox where id=$1',[notice.id])).rows[0]!.read_at).toEqual(timestamp);
});
test("bounded keyset pages pass 100 items, escape search, exclude new arrivals and scope mark-all",async()=>{
 await db.query("insert into public.space_updates(organization_id,project_id,body,published,revision) select $1,$2,'Paged update '||n,true,1 from generate_series(1,121) n",[orgA,projectA]);
 const first=await inboxCall(buyer,'list',{limit:20,category:'project'});expect(first.rows).toHaveLength(20);expect(first.total).toBeGreaterThan(120);
 await updateProject();let page=first;const seen=new Set<string>();for(;;){for(const row of page.rows!) {expect(seen.has(row.id)).toBe(false);seen.add(row.id);}if(!page.next)break;page=await inboxCall(buyer,'list',{limit:20,category:'project',anchor:first.anchor,before:page.next});}
 expect(seen.size).toBe(first.total);expect((await inboxCall(buyer,'list',{q:'%_'})).rows).toEqual([]);
 const otherUnread=(await inboxCall(other,'count')).unread;expect((await inboxCall(buyer,'read_all',{anchor:first.anchor})).status).toBe('saved');expect((await inboxCall(buyer,'read_all',{anchor:first.anchor})).status).toBe('saved');expect((await inboxCall(buyer,'count')).unread).toBe(1);expect((await inboxCall(other,'count')).unread).toBe(otherUnread);
 expect((await inboxCall(buyer,'list',{limit:51})).status).toBe('invalid');expect((await inboxCall(buyer,'list',{read:'unread'})).rows).toHaveLength(1);
});

test("owner metadata checks narrow grants, capture coverage and unchanged service boundary",async()=>{
 const result=(await db.query<{northfield_notification_inbox_check:object}>(validation)).rows[0]!.northfield_notification_inbox_check;
 expect(result).toMatchObject({inbox_rls:true,recipient_unique:true,inbox_indexes:4,capture_triggers:7,direct_private_access:0,direct_sequence_access:0,private_execution:0,anonymous_inbox:false,authenticated_inbox:true,service_direct_inbox:false,anonymous_mail_service:false,authenticated_mail_service:false,service_mail_service:true,local_adapter:true,duplicate_recipients:0,invalid_read_times:0,orphan_recipients:0,function:{security_definer:true,configuration:['search_path=""']}});
});

test("guarded local adapter supports inbox while revoked roles and invalid mutations stay denied",async()=>{
 const result=await db.transaction(async tx=>{await tx.exec('set local role service_role');return (await tx.query<{result:Result}>("select public.service_local_founder($1,'notification_inbox',$2) result",[admin,{p_action:'count'}])).rows[0]!.result;});expect(result.status).toBe('ok');
 expect((await inboxCall(buyer,'read_all',{})).status).toBe('invalid');expect((await inboxCall(buyer,'read_all',{anchor:null})).status).toBe('invalid');expect((await inboxCall(buyer,'read',{id:crypto.randomUUID(),recipient:other})).status).toBe('invalid');expect((await inboxCall(buyer,'list',{category:'secrets'})).status).toBe('invalid');
 await db.query('delete from public.founder_admins where user_id=$1',[admin]);expect((await inboxCall(admin,'list',{},true)).status).toBe('denied');await db.query('insert into public.founder_admins(user_id) values($1)',[admin]);
});
