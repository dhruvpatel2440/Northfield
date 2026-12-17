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
import documents from "../../supabase/migrations/20261217120000_system_documents.sql?raw";
import validation from "../../../manual-sql/38-system-documents-validation.sql?raw";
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
    documents,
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

afterAll(async () => {
 if(process.env['NORTHFIELD_PDF_SAMPLES']==='1'){
  const {renderSystemDocument}=await import('../lib/document-pdf.server');const {mkdir,writeFile}=await import('node:fs/promises');await mkdir('output/pdf/module-12',{recursive:true});
  const sources=(await db.query<{id:string;invoice_id:string;kind:string}>('select id,invoice_id,kind from northfield_private.system_document_sources')).rows;
  const seen=new Set<string>();const checks=[];
  for(const row of sources){if(seen.has(row.kind))continue;seen.add(row.kind);const selected=await docs(admin,row.invoice_id,row.id,true);const pdf=await renderSystemDocument(selected.document,true);await writeFile('output/pdf/module-12/synthetic-'+row.kind+'.pdf',pdf.bytes);checks.push({kind:row.kind,sha256:pdf.sha256,pages:pdf.pages,source:selected.document});}
  await writeFile('output/pdf/module-12/authoritative-sample-checks.json',JSON.stringify(checks,null,2));
 }
 await db.close();
});

type Result={status:string;id:string;invoice:string;rows:Array<{id:string;kind:string}>;document:import('../lib/documents-contract').SystemDocument};
const act=(actor:string,action:string,id:string|null,body:object={})=>asUser<Result>(actor,"select public.billing_action($1,$2,null,$3,$4) result",[action,id,body,crypto.randomUUID()]);
const docs=(actor:string,invoice:string,id:string|null=null,founder=false,aal='aal2')=>asUser<Result>(actor,"select public.billing_documents($1,$2,$3) result",[invoice,id,founder],aal);
const terms='SYNTHETIC TEST license: one buyer, no redistribution.';
const contact={full_name:'SYNTHETIC TEST Élodie Иванова ધ્રુવ',business_name:'Synthetic test studio',phone:'+919999999999',city:'Surat'};
const credit=(id:string,amount=29900)=>({credit_id:id,amount_paise:amount,currency:'INR',recipient_vpa:'dhruvkhirsariya590@oksbi',credited_at:'2026-12-17',bank_confirmed:true,late_confirmed:false,reason:'Synthetic local independently checked bank credit'});
let invoice:string,careInvoice:string,careOrg:string,original:Result['document'],receipt:Result['document'];

test('full chain captures original invoice only; unverified, guessed and non-MFA sources are denied',async()=>{
 await db.query("update northfield_private.billing_products set sale_enabled=true,rights_confirmed=true,license_version='test-v1',terms=$1,rights_note='Synthetic local rights' where slug='cafe-collection'",[terms]);
 await db.exec("insert into northfield_private.billing_assets(slug,delivery_url) values('cafe-collection','https://www.canva.com/design/LOCAL/view')");
 const checkout=await act(buyer,'checkout',null,{slugs:['cafe-collection'],expected_prices:{'cafe-collection':29900},expected_licenses:{'cafe-collection':{license_version:'test-v1',terms}},billing:contact});expect(checkout.status).toBe('saved');invoice=checkout.id;
 const list=await docs(buyer,invoice);expect(list.status).toBe('ok');expect(list.rows.map(r=>r.kind)).toEqual(['invoice']);
 original=(await docs(buyer,invoice,list.rows[0]!.id)).document;
 expect(original.paid_paise).toBe(0);expect(original.invoice.billing.full_name).toBe(contact.full_name);expect(original.source_mode).toBe('captured');
 expect((await db.query("select id from northfield_private.system_documents where invoice_id=$1",[invoice])).rows).toHaveLength(1);
 expect((await docs(other,invoice)).status).toBe('unavailable');expect((await docs(admin,invoice,null,true,'aal1')).status).toBe('denied');expect((await docs(admin,invoice,null,true)).status).toBe('ok');expect((await docs(buyer,invoice,crypto.randomUUID())).status).toBe('unavailable');
 await act(buyer,'submit',invoice,{reference:'SYNTHETICUTR001',confirmed:true});expect((await docs(buyer,invoice)).rows.map(r=>r.kind)).toEqual(['invoice']);
});

test('independent verification atomically captures receipts; original source remains immutable and excludes private records',async()=>{
 expect((await act(admin,'verify',invoice,credit('PRIVATEFULLCREDIT0001'))).status).toBe('saved');
 const list=await docs(buyer,invoice);expect(list.rows.map(r=>r.kind).sort()).toEqual(['invoice','receipt','template']);
 receipt=(await docs(buyer,invoice,list.rows.find(r=>r.kind==='receipt')!.id)).document;
 expect(receipt).toMatchObject({status:'paid',paid_paise:29900,remaining_paise:0,payment:{reference_masked:'****0001'}});
 expect((await docs(buyer,invoice,original.id)).document).toEqual(original);
 await db.exec("update northfield_private.billing_products set price_paise=59900,title='Changed catalog title',terms='Changed current terms' where slug='cafe-collection'");
 expect((await docs(buyer,invoice,receipt.id)).document).toEqual(receipt);
 expect(JSON.stringify(receipt)).not.toMatch(/PRIVATEFULLCREDIT|independently checked|delivery_url|verifier|reason|proof|vpa/);
 await expect(db.query("update northfield_private.system_documents set snapshot='{}' where id=$1",[receipt.id])).rejects.toThrow('immutable');
});

test('refund is a separate immutable source; historical buyer receipts survive revocation',async()=>{
 const result=await act(admin,'refund',invoice,{bank_reference:'PRIVATEREFUND0002',amount_paise:29900,refunded_at:'2026-12-17',bank_confirmed:true,reason:'Synthetic reconciled refund only',slugs:['cafe-collection']});expect(result.status).toBe('saved');
 const list=await docs(buyer,invoice);expect(list.rows).toHaveLength(4);const refund=(await docs(buyer,invoice,list.rows.find(r=>r.kind==='refund')!.id)).document;expect(refund).toMatchObject({status:'refund_recorded',refund_paise:29900,refund:{reference_masked:'****0002'}});expect((await docs(buyer,invoice,receipt.id)).document).toEqual(receipt);
 expect((await docs(buyer,invoice,list.rows.find(r=>r.kind==='template')!.id)).document.status).toBe('paid');
});

test('care confirmation is unavailable until fulfilled and remains bound to its own paid cycle',async()=>{
 const org=crypto.randomUUID();careOrg=org;await db.query("insert into public.organizations(id,name) values($1,'Synthetic PDF care')",[org]);await db.query("insert into public.memberships values($1,$2,'owner')",[buyer,org]);await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$2)",[buyer,org]);
 const purchased=await asUser<Result>(buyer,"select public.subscription_action('purchase',null,null,null,$1,$2) result",[{plan:'starter',plan_revision:1,interval_months:1,billing:contact,confirmed:true},crypto.randomUUID()]);expect(purchased.status).toBe('saved');
 careInvoice=purchased.invoice;expect((await docs(buyer,purchased.invoice)).rows.map(r=>r.kind)).toEqual(['invoice']);
 await act(buyer,'submit',purchased.invoice,{reference:'SYNTHETICCAREUTR',confirmed:true});expect((await act(admin,'verify',purchased.invoice,credit('PRIVATECARECREDIT003',49900))).status).toBe('saved');
 const list=await docs(buyer,purchased.invoice);const confirmation=(await docs(buyer,purchased.invoice,list.rows.find(r=>r.kind==='subscription')!.id)).document;expect(confirmation.term?.start).toBeTruthy();expect(confirmation.invoice.contract?.plan_name).toBe('Starter');
 await db.query("update northfield_private.subscriptions set period_start=now()-interval '32 days',period_end=now()-interval '1 day',status='expired' where id=$1",[purchased.id]);expect((await docs(buyer,purchased.invoice,confirmation.id)).document).toEqual(confirmation);
});

test('current owner scope is required even for old documents; multiple refund pages do not drop records',async()=>{
 await db.query("insert into public.memberships values($1,$2,'member')",[member,careOrg]);await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$2)",[member,careOrg]);expect((await docs(member,careInvoice)).status).toBe('unavailable');expect((await docs(member,invoice)).status).toBe('unavailable');
 await db.query('delete from public.memberships where user_id=$1 and organization_id=$2',[buyer,careOrg]);expect((await docs(buyer,careInvoice)).status).toBe('unavailable');await db.query("insert into public.memberships values($1,$2,'owner')",[buyer,careOrg]);
 for(let i=0;i<23;i++)expect((await act(admin,'refund',careInvoice,{bank_reference:'SYNTHETICREFUND'+i,amount_paise:100,refunded_at:'2026-12-17',bank_confirmed:true,reason:'Synthetic local partial care refund',slugs:[]})).status).toBe('saved');
 type Page={status:string;rows:Array<{id:string;kind:string}>;next:{at:string;id:string}|null};
 let page=await asUser<Page>(buyer,'select public.billing_documents($1) result',[careInvoice]);const seen=new Set<string>();let pages=0;
 for(;;){pages++;for(const row of page.rows){expect(seen.has(row.id)).toBe(false);seen.add(row.id);}if(!page.next)break;page=await asUser<Page>(buyer,'select public.billing_documents($1,null,false,$2,$3) result',[careInvoice,page.next.at,page.next.id]);}
 expect(pages).toBe(2);expect(seen.size).toBe(26);
});

test('roles cannot read private sources or forge snapshots; legacy reads are deterministic and have no writes',async()=>{
 const legacy=(await db.query<{id:string}>("insert into northfield_private.billing_invoices(kind,buyer_id,lines,amount_paise,merchant) values('market',$1,'[]',100,'{}') returning id",[other])).rows[0]!.id;
 // Simulate a retained invoice from before installation, without changing financial truth.
 await db.exec('alter table northfield_private.system_documents disable trigger system_document_immutable');await db.query('delete from northfield_private.system_documents where invoice_id=$1',[legacy]);await db.exec('alter table northfield_private.system_documents enable trigger system_document_immutable');
 const list=await docs(other,legacy);const first=await docs(other,legacy,list.rows[0]!.id);expect(first.document.source_mode).toBe('retained_legacy');expect(first.document.invoice.due_at).toBeNull();expect(await docs(other,legacy,list.rows[0]!.id)).toEqual(first);expect((await db.query('select id from northfield_private.system_documents where invoice_id=$1',[legacy])).rows).toHaveLength(0);
 for(const role of ['anon','authenticated','service_role']){expect((await db.query<{ok:boolean}>("select has_table_privilege($1,'northfield_private.system_documents','select,insert,update,delete') ok",[role])).rows[0]!.ok).toBe(false);expect((await db.query<{ok:boolean}>("select has_function_privilege($1,'northfield_private.document_payload(uuid,text,uuid,boolean)','execute') ok",[role])).rows[0]!.ok).toBe(false);}
});

test('owner validation and guarded local adapter match; rollback captures no successful document',async()=>{
 const metadata=(await db.query<{northfield_system_documents_check:object}>(validation)).rows[0]!.northfield_system_documents_check;
 expect(metadata).toMatchObject({documents_rls:true,anonymous_documents:false,authenticated_documents:true,service_direct_documents:false,direct_private_access:0,private_execution:0,unsafe_private_configuration:0,capture_triggers:3,deferred_payment_capture:true,immutable_trigger:true,document_indexes:5,source_foreign_keys:4,duplicate_source_keys:0,invalid_snapshots:0,cross_invoice_sources:0,local_adapter:true});
 const local=await db.transaction(async tx=>{await tx.exec('set local role service_role');return(await tx.query<{result:Result}>("select public.service_local_founder($1,'billing_documents',$2) result",[admin,{p_invoice:invoice}])).rows[0]!.result;});expect(local.status).toBe('ok');
 const before=(await db.query('select id from northfield_private.system_documents')).rows.length;
 await expect(db.transaction(async tx=>{await tx.query("insert into northfield_private.billing_invoices(kind,buyer_id,lines,amount_paise,merchant) values('market',$1,'[]',100,'{}')",[buyer]);throw new Error('synthetic rollback');})).rejects.toThrow('synthetic rollback');expect((await db.query('select id from northfield_private.system_documents')).rows).toHaveLength(before);
});



