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
const db = new PGlite();
const admin = crypto.randomUUID(), buyer = crypto.randomUUID(), other = crypto.randomUUID(), member = crypto.randomUUID();

async function asUser<T>(actor: string, sql: string, params: unknown[] = [], aal = "aal2") {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal',$2,true)", [actor, aal]);
    await tx.exec("set local role authenticated");
    return (await tx.query<{ result: T }>(sql, params)).rows[0]!.result;
  });
}
const action = (actor: string, name: string, body: object, invoice: string | null = null, organization: string | null = null, key = crypto.randomUUID(), aal = "aal2") => asUser<{ status: string; id: string }>(actor, "select public.billing_action($1,$2,$3,$4::jsonb,$5) as result", [name, invoice, organization, JSON.stringify(body), key], aal);
const credit = (id: string, amount = 49900) => ({ credit_id: id, amount_paise: amount, currency: "INR", recipient_vpa: "dhruvkhirsariya590@oksbi", credited_at: "2026-01-01", bank_confirmed: true, late_confirmed: false, reason: "Matched independent merchant bank statement" });
beforeAll(async () => {
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(bucket_id text,name text,metadata jsonb); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select on storage.objects to authenticated; create policy fixture_broad_storage on storage.objects for select to authenticated using(true);
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as 'select jsonb_build_object(''aal'',current_setting(''request.jwt.claim.aal'',true))';
    grant usage on schema auth to authenticated; grant execute on function auth.uid(),auth.jwt() to authenticated;`);
  for (const migration of [intake, identity, space, founder, billing, indexes, localFounder, management, reviews, projectFiles, notifications, notificationFairness, meetings, billingNotifications, subscriptions, schedulerSafety]) await db.exec(migration);
  await db.query("insert into auth.users values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())", [admin, buyer, other, member]);
  await db.query("insert into public.founder_admins(user_id) values($1)", [admin]);
}, 120000);
afterAll(() => db.close());


let org:string, sub:string;
const manage=(actor:string,name:string,id:string|null,revision:number|null,body:object={},key=crypto.randomUUID(),aal='aal2')=>asUser<{status:string;id:string;revision:number;invoice:string|null}>(actor,'select public.subscription_action($1,$2,$3,$4,$5::jsonb,$6) result',[name,id,name==='create'?org:null,revision,JSON.stringify(body),key],aal);
const read=(actor=buyer,founder=false)=>asUser<{status:string;rows:{id:string;status:string;period_end:string|null;revision:number;cancel_at_period_end:boolean;invoices:{invoice_id:string}[]}[]}>(actor,'select public.subscription_workspace($1,$2) result',[founder,org]);
async function tick(){return db.transaction(async tx=>{await tx.exec('set local role service_role');return(await tx.query<{result:{status:string}}>('select public.subscription_service() result')).rows[0]!.result;});}
async function current(){return(await read()).rows.find(r=>r.id===sub)!;}
async function pay(invoice:string,key=crypto.randomUUID()){await action(buyer,'submit',{reference:'TESTBANK'+key.slice(0,8),confirmed:true},invoice);return action(admin,'verify',credit('TESTCREDIT'+key.slice(0,8)),invoice,null,key);}
test('care offer uses server prices, owner consent and founder MFA; no payment means no activation',async()=>{
 org=crypto.randomUUID();await db.query("insert into public.organizations(id,name)values($1,'Care QA')",[org]);await db.query("insert into public.memberships(user_id,organization_id,role)values($1,$3,'owner'),($2,$3,'member')",[buyer,member,org]);
 expect((await manage(buyer,'create',null,null,{plan:'starter',interval_months:1,confirmed:true})).status).toBe('denied');expect((await manage(admin,'create',null,null,{plan:'starter',interval_months:1,confirmed:true},crypto.randomUUID(),'aal1')).status).toBe('denied');
 const key=crypto.randomUUID(),offer=await manage(admin,'create',null,null,{plan:'starter',interval_months:1,amount_paise:1,confirmed:true},key);expect(offer.status).toBe('saved');sub=offer.id;expect(await manage(admin,'create',null,null,{plan:'starter',interval_months:1,amount_paise:1,confirmed:true},key)).toEqual(offer);
 expect((await db.query('select amount_paise from northfield_private.subscriptions where id=$1',[sub])).rows[0]).toEqual({amount_paise:49900});expect((await read(other)).rows).toHaveLength(0);expect((await read(member)).rows).toHaveLength(0);expect((await read(buyer,true)).status).toBe('denied');
 expect((await manage(admin,'accept',sub,1,{confirmed:true})).status).toBe('denied');const accepted=await manage(buyer,'accept',sub,1,{confirmed:true});expect(accepted.status).toBe('saved');expect((await current()).status).toBe('pending');
 expect((await action(member,'submit',{reference:'UNAUTH123',confirmed:true},accepted.invoice)).status).toBe('missing');expect((await pay(accepted.invoice!)).status).toBe('saved');expect((await current()).status).toBe('active');expect(Date.parse((await current()).period_end!)).toBeGreaterThan(Date.now()+27*86400000);
});
test('calendar arithmetic preserves month ends, leap days and India wall clock',async()=>{
 const result=await db.query<{monthly:string;yearly:string}>("select northfield_private.subscription_end('2027-01-31T05:30:00Z',1,31)monthly,northfield_private.subscription_end('2027-02-28T05:30:00Z',12,29)yearly");expect(new Date(result.rows[0]!.monthly).toISOString()).toBe('2027-02-28T05:30:00.000Z');expect(new Date(result.rows[0]!.yearly).toISOString()).toBe('2028-02-29T05:30:00.000Z');
});
test('scheduler creates one invoice and reminder per window; early renewal extends exactly once',async()=>{
 expect((await manage(buyer,'renew',sub,(await current()).revision,{confirmed:true})).status).toBe('early');await db.query("update northfield_private.subscriptions set period_start=now()-interval '25 days',period_end=now()+interval '5 days',anchor_day=extract(day from now()+interval '5 days') where id=$1",[sub]);
 expect((await tick()).status).toBe('ok');expect((await tick()).status).toBe('ok');const row=await current();const due=row.period_end!,invoice=row.invoices[0]!.invoice_id;
 const reminders=await db.query("select count(*)::int count from northfield_private.notification_events where subscription_id=$1",[sub]);expect(reminders.rows[0]).toEqual({count:1});
 expect((await manage(buyer,'renew',sub,row.revision,{confirmed:true})).invoice).toBe(invoice);const key=crypto.randomUUID();expect((await pay(invoice,key)).status).toBe('saved');const end=(await current()).period_end;expect(Date.parse(end!)).toBeGreaterThan(Date.parse(due)+27*86400000);
 expect((await action(admin,'verify',credit('TESTCREDIT'+key.slice(0,8)),invoice,null,key)).status).toBe('saved');expect((await current()).period_end).toBe(end);
 expect((await db.query('select count(*)::int count from northfield_private.subscription_cycles where invoice_id=$1',[invoice])).rows[0]).toEqual({count:1});
 const eligible=await db.query<{eligible:boolean}>('select northfield_private.notification_eligible(o.id)eligible from northfield_private.notification_events e join northfield_private.notification_outbox o on o.event_id=e.id where e.subscription_id=$1',[sub]);expect(eligible.rows.every(r=>r['eligible']===false)).toBe(true);
});
test('grace and expiry are explicit; late payment starts a new period without suspending websites',async()=>{
 await db.query("update northfield_private.subscriptions set period_start=now()-interval '35 days',period_end=now()-interval '1 day' where id=$1",[sub]);expect((await tick()).status).toBe('ok');expect((await current()).status).toBe('grace');
 const graceInvoice=(await current()).invoices[0]!.invoice_id;expect((await pay(graceInvoice)).status).toBe('saved');expect((await current()).status).toBe('active');
 await db.query("update northfield_private.subscriptions set period_start=now()-interval '45 days',period_end=now()-interval '10 days' where id=$1",[sub]);await tick();expect((await current()).status).toBe('expired');let row=await current();const invoice=row.invoices[0]!.invoice_id;expect((await pay(invoice)).status).toBe('saved');row=await current();expect(row.status).toBe('active');
 const period=(await db.query<{period_start:string}>('select period_start from northfield_private.subscriptions where id=$1',[sub])).rows[0]!.period_start;expect(Math.abs(Date.parse(period)-Date.now())).toBeLessThan(10000);
});
test('cancellation prevents renewal and is revision checked; submitted evidence must be resolved',async()=>{
 let row=await current();expect((await manage(buyer,'cancel',sub,1,{confirmed:true})).status).toBe('stale');expect((await manage(member,'cancel',sub,row.revision,{confirmed:true})).status).toBe('denied');
 expect((await manage(buyer,'cancel',sub,row.revision,{confirmed:true})).status).toBe('saved');row=await current();expect(row.cancel_at_period_end).toBe(true);expect(row.status).toBe('active');expect((await manage(buyer,'renew',sub,row.revision,{confirmed:true})).status).toBe('conflict');
 await manage(buyer,'resume',sub,row.revision,{confirmed:true});await db.query("update northfield_private.subscriptions set period_start=now()-interval '25 days',period_end=now()+interval '2 days' where id=$1",[sub]);await tick();row=await current();const invoice=row.invoices[0]!.invoice_id;await action(buyer,'submit',{reference:'PENDING123',confirmed:true},invoice);expect((await manage(buyer,'cancel',sub,row.revision,{confirmed:true})).status).toBe('conflict');
 await action(admin,'reject',{reason:'Synthetic evidence rejected'},invoice);expect((await manage(buyer,'cancel',sub,row.revision,{confirmed:true})).status).toBe('saved');await db.query("update northfield_private.subscriptions set period_start=now()-interval '30 days',period_end=now()-interval '1 hour' where id=$1",[sub]);await tick();expect((await current()).status).toBe('cancelled');
 const grants=await db.query("select has_function_privilege('authenticated','public.subscription_service()','execute') job,has_table_privilege('authenticated','northfield_private.subscriptions','update') direct");expect(grants.rows[0]).toEqual({job:false,direct:false});
});

test('expired unpaid invoices can be replaced; superseded invoices cannot activate care',async()=>{
 const fresh=await manage(admin,'create',null,null,{plan:'starter',interval_months:1,confirmed:true});sub=fresh.id;const accepted=await manage(buyer,'accept',sub,1,{confirmed:true});
 await db.query("update northfield_private.billing_invoices set expires_at=now()-interval '1 day',status='expired' where id=$1",[accepted.invoice]);
 const renewed=await manage(buyer,'renew',sub,(await current()).revision,{confirmed:true});expect(renewed.status).toBe('saved');expect(renewed.invoice).not.toBe(accepted.invoice);
 const cycles=await db.query<{superseded:boolean}>('select superseded from northfield_private.subscription_cycles where invoice_id=$1',[accepted.invoice]);expect(cycles.rows[0]!.superseded).toBe(true);
 await expect(action(admin,'verify',{...credit('SUPERSEDED123'),late_confirmed:true},accepted.invoice)).rejects.toThrow();expect((await current()).status).toBe('pending');
 const credits=await db.query('select count(*)::int count from northfield_private.billing_credits where invoice_id=$1',[accepted.invoice]);expect(credits.rows[0]).toEqual({count:0});
 expect((await pay(renewed.invoice!)).status).toBe('saved');
});
test('reminder jobs include care metadata, suppress obsolete stages and preserve local founder guards',async()=>{
 await db.query("update northfield_private.subscriptions set period_start=now()-interval '25 days',period_end=now()+interval '2 days' where id=$1",[sub]);await tick();await tick();
 await db.exec("update northfield_private.notification_outbox set state='cancelled'");
 await db.query("update northfield_private.notification_outbox set state='queued' where event_id in(select id from northfield_private.notification_events where subscription_id=$1 and kind='subscription_reminder')",[sub]);
 const claim=await db.transaction(async tx=>{await tx.exec('set local role service_role');return(await tx.query<{result:{rows:{kind:string;billing:{kind:string};subscription:{stage:string}}[]}}>("select public.notification_service('claim',$1::jsonb)result",[JSON.stringify({allowed:['buyer@example.com'],origin:'http://127.0.0.1:4173',daily_limit:100})])).rows[0]!.result;});expect(claim.rows).toHaveLength(1);expect(claim.rows[0]).toMatchObject({kind:'subscription_reminder',billing:{kind:'subscription'},subscription:{stage:'due_3'}});
 const result=await db.transaction(async tx=>{await tx.exec('set local role service_role');return(await tx.query<{result:{status:string}}>("select public.service_local_founder($1,'subscription_workspace','{}')result",[admin])).rows[0]!.result;});expect(result.status).toBe('ok');
 const refundLimit=await db.query("select pg_get_constraintdef(oid) definition from pg_constraint where conrelid='northfield_private.billing_invoices'::regclass and conname='billing_invoices_check'");expect(JSON.stringify(refundLimit.rows)).toContain('refunded_paise <= amount_paise');
});

