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
const credit = (id: string, amount = 29900) => ({ credit_id: id, amount_paise: amount, currency: "INR", recipient_vpa: "dhruvkhirsariya590@oksbi", credited_at: "2026-01-01", bank_confirmed: true, late_confirmed: false, reason: "Matched independent merchant bank statement" });
beforeAll(async () => {
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(bucket_id text,name text,metadata jsonb); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select on storage.objects to authenticated; create policy fixture_broad_storage on storage.objects for select to authenticated using(true);
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as 'select jsonb_build_object(''aal'',current_setting(''request.jwt.claim.aal'',true))';
    grant usage on schema auth to authenticated; grant execute on function auth.uid(),auth.jwt() to authenticated;`);
  for (const migration of [intake, identity, space, founder, billing, indexes, localFounder, management, reviews, projectFiles, notifications, notificationFairness, meetings, billingNotifications]) await db.exec(migration);
  await db.query("insert into auth.users values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())", [admin, buyer, other, member]);
  await db.query("insert into public.founder_admins(user_id) values($1)", [admin]);
}, 120000);
afterAll(() => db.close());

const rows = async (invoice: string) => (await db.query<{kind:string;recipient_email:string;record_id:string;details:Record<string,unknown>;eligible:boolean}>("select e.kind,o.recipient_email,e.record_id,e.details,northfield_private.notification_eligible(o.id) eligible from northfield_private.notification_events e join northfield_private.notification_outbox o on o.event_id=e.id where e.invoice_id=$1 order by e.created_at,e.kind",[invoice])).rows;
async function ready(slug = "cafe-collection") { expect((await action(admin,"configure_product",{slug,price_paise:29900,published:true,sale_enabled:true,license_version:"test-v1",terms:"Synthetic licence terms for testing",rights_note:"Synthetic assets only",rights_confirmed:true,delivery_url:"https://www.canva.com/design/TEST123/view"})).status).toBe("saved"); }
test("checkout queues one authoritative invoice; submission alerts only founder and unlocks nothing", async () => {
 await ready(); const key=crypto.randomUUID(), invoice=await action(buyer,"checkout",{slugs:["cafe-collection"]},null,null,key);
 expect(invoice.status).toBe("saved"); expect(await action(buyer,"checkout",{slugs:["cafe-collection"]},null,null,key)).toEqual(invoice);
 let mail=await rows(invoice.id); expect(mail).toHaveLength(1); expect(mail[0]).toMatchObject({kind:"invoice_issued",recipient_email:"buyer@example.com",eligible:true}); expect(mail[0]!.details["amount_paise"]).toBe(29900);
 expect(JSON.stringify(mail)).not.toContain("TEST123"); expect(JSON.stringify(mail)).not.toContain("merchant");
 await action(buyer,"submit",{reference:"TEST123456",confirmed:true},invoice.id); await action(buyer,"submit",{reference:"TEST123456",confirmed:true},invoice.id);
 mail=await rows(invoice.id); expect(mail.filter(row=>row.kind==='payment_submitted')).toHaveLength(1);expect(mail.find(row=>row.kind==='payment_submitted')?.recipient_email).toBe("founder@example.com");expect(mail.some(row=>row.kind==='template_purchase')).toBe(false);
 expect((await asUser<{status:string}>(buyer,"select public.billing_asset('cafe-collection') result")).status).toBe("missing");
 expect((await action(buyer,"verify",credit("TESTCREDIT1"),invoice.id)).status).toBe("denied"); expect((await action(admin,"verify",credit("TESTCREDIT1"),invoice.id,null,crypto.randomUUID(),"aal1")).status).toBe("denied");
 const verifyKey=crypto.randomUUID(); const approved=await action(admin,"verify",credit("TESTCREDIT1"),invoice.id,null,verifyKey);expect(approved.status).toBe("saved");expect(await action(admin,"verify",credit("TESTCREDIT1"),invoice.id,null,verifyKey)).toEqual(approved);
 mail=await rows(invoice.id);expect(mail.filter(row=>row.kind==='payment_approved')).toHaveLength(1);expect(mail.filter(row=>row.kind==='template_purchase')).toHaveLength(1);expect(mail.find(row=>row.kind==='invoice_issued')!.eligible).toBe(false);expect(mail.find(row=>row.kind==='payment_submitted')!.eligible).toBe(false);expect(mail.find(row=>row.kind==='template_purchase')!.eligible).toBe(true);
 expect((await db.query("select status from northfield_private.billing_outbox where invoice_id=$1",[invoice.id])).rows[0]).toEqual({status:"forwarded"});
 await action(admin,"refund",{bank_reference:"TESTREFUND1",amount_paise:29900,refunded_at:"2026-01-01",bank_confirmed:true,reason:"Synthetic refund confirmed",slugs:["cafe-collection"]},invoice.id);
 mail=await rows(invoice.id); expect(mail.find(row=>row.kind==='template_purchase')!.eligible).toBe(false); expect(mail.find(row=>row.kind==='payment_approved')!.eligible).toBe(false);
});
test("rejected attempts and resubmissions get separate deduped events; stale rejection mail is suppressed", async () => {
 await ready("wedding-edit"); const invoice=await action(buyer,"checkout",{slugs:["wedding-edit"]}); await action(buyer,"submit",{reference:"REJECT123",confirmed:true},invoice.id);await action(admin,"reject",{reason:"Could not match the reference"},invoice.id);
 expect((await rows(invoice.id)).find(row=>row.kind==='payment_rejected')).toMatchObject({eligible:true,recipient_email:"buyer@example.com"});
 await action(buyer,"submit",{reference:"RETRY1234",confirmed:true},invoice.id);
 const mail=await rows(invoice.id); expect(mail.filter(row=>row.kind==='payment_submitted')).toHaveLength(2); expect(mail.filter(row=>row.kind==='payment_submitted'&&row.eligible)).toHaveLength(1); expect(mail.find(row=>row.kind==='payment_rejected')!.eligible).toBe(false);
});
test("project invoices notify current owners only; secure emailed deep links work without org selection", async () => {
 const org=crypto.randomUUID(),project=crypto.randomUUID();
 await db.query("insert into public.organizations(id,name) values($1,'Synthetic customer')",[org]);await db.query("insert into public.memberships(user_id,organization_id,role) values($1,$3,'owner'),($2,$3,'member')",[buyer,member,org]);await db.query("insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Synthetic project',true)",[project,org]);
 const quote=await action(admin,"offer_quote",{project_id:project,revision:1,description:"Project invoice test",amount_paise:29900,terms:"Synthetic scope and licence terms only"},null,org);
 const invoice=await action(buyer,"accept_quote",{quote_id:quote.id,confirmed:true},null,org);expect(invoice.status).toBe("saved");expect(await rows(invoice.id)).toHaveLength(1);expect((await rows(invoice.id))[0]!.recipient_email).toBe("buyer@example.com");
 const read=await asUser<{status:string;invoices:{id:string}[]}>(buyer,"select public.billing_read(false,null,$1) result",[invoice.id]);expect(read.invoices[0]!.id).toBe(invoice.id);
 expect((await asUser<{status:string}>(member,"select public.billing_read(false,null,$1) result",[invoice.id])).status).toBe("missing");expect((await asUser<{status:string}>(other,"select public.billing_read(false,null,$1) result",[invoice.id])).status).toBe("missing");
 await db.query("delete from public.memberships where user_id=$1 and organization_id=$2",[buyer,org]);expect((await rows(invoice.id))[0]!.eligible).toBe(false);
 const grants=await db.query("select has_function_privilege('authenticated','northfield_private.enqueue_billing_notification(uuid,text,uuid)','execute') callable,has_table_privilege('authenticated','northfield_private.notification_events','insert') writable");expect(grants.rows[0]).toEqual({callable:false,writable:false});
});
test("service claims validated billing details without private financial evidence or delivery URLs", async () => {
 await db.exec("update northfield_private.notification_outbox set state='cancelled'");
 const invoice=await action(other,"checkout",{slugs:["cafe-collection"]});expect(invoice.status).toBe("saved");
 const claimed=await db.transaction(async tx=>{await tx.exec("set local role service_role");return (await tx.query<{result:{rows:{kind:string;billing:Record<string,unknown>}[]}}>("select public.notification_service('claim',$1::jsonb) result",[JSON.stringify({allowed:["other@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100})])).rows[0]!.result;});
 expect(claimed.rows).toHaveLength(1);expect(claimed.rows[0]!.billing).toMatchObject({invoice_id:invoice.id,amount_paise:29900,currency:"INR",items:["Café Collection"]});expect(JSON.stringify(claimed)).not.toContain("TEST123");expect(JSON.stringify(claimed)).not.toContain("recipient_vpa");
});

test("failed fulfillment rolls back approval, credit, access and notification together", async () => {
 const invoice=await action(member,"checkout",{slugs:["cafe-collection"]}); await action(member,"submit",{reference:"FAILURE123",confirmed:true},invoice.id);
 await db.query("delete from northfield_private.billing_assets where slug='cafe-collection'");
 await expect(action(admin,"verify",credit("ROLLBACK123"),invoice.id)).rejects.toThrow();
 expect((await rows(invoice.id)).some(r=>['payment_approved','template_purchase'].includes(r.kind))).toBe(false);
 const state=await db.query("select status,(select count(*)::int from northfield_private.billing_credits where invoice_id=$1) credits,(select count(*)::int from northfield_private.billing_entitlement_sources where invoice_id=$1) entitlements from northfield_private.billing_invoices where id=$1",[invoice.id]);expect(state.rows[0]).toEqual({status:'submitted',credits:0,entitlements:0});
});

