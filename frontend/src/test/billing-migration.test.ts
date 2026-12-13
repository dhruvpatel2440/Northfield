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
const db = new PGlite();
const admin = crypto.randomUUID(), buyer = crypto.randomUUID(), other = crypto.randomUUID(), member = crypto.randomUUID();
let paid: string, org: string, project: string;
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
  for (const migration of [intake, identity, space, founder, billing, indexes, localFounder, management, reviews, projectFiles, notifications, notificationFairness]) await db.exec(migration);
  await db.query("insert into auth.users values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())", [admin, buyer, other, member]);
  await db.query("insert into public.founder_admins(user_id) values($1)", [admin]);
}, 120000);
afterAll(() => db.close());
test("catalog exposes no private links and seeded packs cannot accept payment before readiness review", async () => {
  expect((await action(buyer, "checkout", { slugs: ["cafe-collection"] })).status).toBe("unavailable");
  const catalog = await db.query("select public.billing_catalog() as result");
  expect(JSON.stringify(catalog.rows)).not.toContain("delivery_url");
  expect((await action(buyer, "configure_product", {})).status).toBe("denied");
  expect((await action(admin, "configure_product", {}, null, null, crypto.randomUUID(), "aal1")).status).toBe("denied");
  for (const slug of ["cafe-collection", "wedding-edit"]) {
    const result = await action(admin, "configure_product", { slug, price_paise: slug === "cafe-collection" ? 29900 : 39900, published: true, sale_enabled: true, license_version: "test-v1", terms: "Fictional test license and refund terms only", rights_note: "Synthetic test assets, not for public sale", rights_confirmed: true, delivery_url: "https://www.canva.com/design/TEST123/view" });
    expect(result.status).toBe("saved");
  }
});
test("checkout uses authoritative prices, deduplicates carts and freezes snapshots", async () => {
  const key = crypto.randomUUID();
  const first = await action(buyer, "checkout", { slugs: ["cafe-collection"], amount_paise: 1 }, null, null, key);
  expect(first.status).toBe("saved"); paid = first.id;
  expect(await action(buyer, "checkout", { slugs: ["cafe-collection"], amount_paise: 1 }, null, null, key)).toEqual(first);
  expect((await action(buyer, "checkout", { slugs: ["wedding-edit"] }, null, null, key)).status).toBe("conflict");
  expect((await action(buyer, "checkout", { slugs: ["cafe-collection"] })).id).toBe(paid);
  expect((await db.query("select amount_paise from northfield_private.billing_invoices where id=$1", [paid])).rows[0]).toEqual({ amount_paise: 29900 });
  await db.query("update northfield_private.billing_products set price_paise=35000 where slug='cafe-collection'");
  expect((await db.query("select amount_paise from northfield_private.billing_invoices where id=$1", [paid])).rows[0]).toEqual({ amount_paise: 29900 });
});
test("another buyer cannot read, submit evidence, verify payments or retrieve private delivery", async () => {
  expect((await action(other, "submit", { reference: "BANK123456", confirmed: true }, paid)).status).toBe("missing");
  expect(await asUser(other, "select public.billing_read(false,null,$1) as result", [paid])).toEqual({ status: "missing" });
  expect((await action(buyer, "verify", credit("CREDIT123"), paid)).status).toBe("denied");
  expect(await asUser(buyer, "select public.billing_asset('cafe-collection') as result")).toEqual({ status: "missing" });
});
test("references unlock nothing; wrong observed amount/recipient fail; duplicate verifiers fulfill once", async () => {
  expect((await action(buyer, "submit", { reference: "BANK123456", confirmed: true }, paid)).status).toBe("saved");
  expect(await asUser(buyer, "select public.billing_asset('cafe-collection') as result")).toEqual({ status: "missing" });
  expect((await action(admin, "verify", credit("CREDIT123", 1), paid)).status).toBe("mismatch");
  expect((await action(admin, "verify", { ...credit("CREDIT123"), recipient_vpa: "wrong@bank" }, paid)).status).toBe("mismatch");
  const results = await Promise.all([action(admin, "verify", credit("CREDIT123"), paid), action(admin, "verify", credit("CREDIT123"), paid)]);
  expect(results.map(r => r.status)).toEqual(["saved", "saved"]);
  expect((await db.query("select count(*)::int as count from northfield_private.billing_fulfillments where invoice_id=$1", [paid])).rows[0]).toEqual({ count: 1 });
  expect(await asUser(buyer, "select public.billing_asset('cafe-collection') as result")).toMatchObject({ status: "ok" });
});
test("reused bank credits fail, rejection reserves no credit, and failed fulfillment rolls back", async () => {
  const next = (await action(other, "checkout", { slugs: ["cafe-collection"] })).id;
  await action(other, "submit", { reference: "BANK123456", confirmed: true }, next);
  expect((await action(admin, "verify", credit("CREDIT123", 35000), next)).status).toBe("credit_used");
  await action(admin, "reject", { reason: "No matching merchant bank credit" }, next);
  await action(other, "submit", { reference: "BANK999999", confirmed: true }, next);
  await db.query("delete from northfield_private.billing_assets where slug='cafe-collection'");
  await expect(action(admin, "verify", credit("CREDIT999", 35000), next)).rejects.toThrow();
  expect((await db.query("select count(*)::int as count from northfield_private.billing_credits where credit_id='CREDIT999'")).rows[0]).toEqual({ count: 0 });
  expect((await db.query("select status from northfield_private.billing_invoices where id=$1", [next])).rows[0]).toEqual({ status: "submitted" });
  await db.exec("insert into northfield_private.billing_assets values('cafe-collection','https://www.canva.com/design/TEST123/view')");
});
test("expired invoices require deliberate late-credit reconciliation", async () => {
  const next = (await action(other, "checkout", { slugs: ["wedding-edit"] })).id;
  await action(other, "submit", { reference: "BANK888888", confirmed: true }, next);
  await db.query("update northfield_private.billing_invoices set expires_at=now()-interval '1 day' where id=$1", [next]);
  expect((await action(other, "submit", { reference: "BANK888888", confirmed: true }, next)).status).toBe("late");
  expect((await action(admin, "verify", credit("LATE1234", 39900), next)).status).toBe("late");
  expect((await action(admin, "verify", { ...credit("LATE1234", 39900), late_confirmed: true }, next)).status).toBe("saved");
});
test("refunds require exact pack allocation, cap amounts and preserve alternate entitlement sources", async () => {
  const alternate = crypto.randomUUID();
  await db.query("insert into northfield_private.billing_invoices(id,kind,buyer_id,lines,amount_paise,merchant,status) select $1,kind,buyer_id,lines,amount_paise,merchant,'verified' from northfield_private.billing_invoices where id=$2", [alternate, paid]);
  await db.query("insert into northfield_private.billing_entitlement_sources values($1,'cafe-collection',$2,null)", [buyer, alternate]);
  const refund = { bank_reference: "REFUND123", amount_paise: 100, refunded_at: "2026-01-02", bank_confirmed: true, reason: "Refund independently executed and reconciled", slugs: ["cafe-collection"] };
  expect((await action(admin, "refund", refund, paid)).status).toBe("mismatch");
  expect((await action(admin, "refund", { ...refund, amount_paise: 29900 }, paid)).status).toBe("saved");
  expect((await action(admin, "refund", { ...refund, amount_paise: 29900, bank_reference: "REFUND234" }, paid)).status).toBe("invalid");
  expect(await asUser(buyer, "select public.billing_asset('cafe-collection') as result")).toMatchObject({ status: "ok" });
});
test("only an organisation owner accepts a current project quote and receives its canonical invoice", async () => {
  org = crypto.randomUUID(); project = crypto.randomUUID();
  await db.query("insert into public.organizations(id,name) values($1,'Billing test org')", [org]);
  await db.query("insert into public.memberships values($1,$2,'owner'),($3,$2,'member')", [buyer, org, member]);
  await db.query("insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Quoted website',true)", [project, org]);
  const quote = await action(admin, "offer_quote", { project_id: project, revision: 1, description: "Agreed website milestone", amount_paise: 500000, terms: "Fixed scope, manual UPI, support and refund policy v1" }, null, org);
  expect(quote.status).toBe("saved");
  expect((await action(member, "accept_quote", { quote_id: quote.id, confirmed: true }, null, org)).status).toBe("denied");
  const accepted = await action(buyer, "accept_quote", { quote_id: quote.id, confirmed: true }, null, org);
  expect(accepted.status).toBe("saved");
  expect((await action(buyer, "accept_quote", { quote_id: quote.id, confirmed: true }, null, org)).id).toBe(accepted.id);
  expect(await asUser(member, "select public.billing_read(false,$1,$2) as result", [org, accepted.id])).toEqual({ status: "missing" });
  expect((await db.query("select amount_paise from northfield_private.billing_invoices where id=$1", [accepted.id])).rows[0]).toEqual({ amount_paise: 500000 });
});
test("partial pack refunds revoke only allocated sources; full refunds remove all covered access", async () => {
  const checkout = await action(member, "checkout", { slugs: ["cafe-collection", "wedding-edit"] });
  await action(member, "submit", { reference: "PARTIAL123", confirmed: true }, checkout.id);
  await action(admin, "verify", credit("PARTIAL456", 74900), checkout.id);
  const refund = { bank_reference: "PARTIALREFUND1", amount_paise: 35000, refunded_at: "2026-01-02", bank_confirmed: true, reason: "Refund independently executed and reconciled", slugs: ["cafe-collection"] };
  expect((await action(admin, "refund", refund, checkout.id)).status).toBe("saved");
  expect(await asUser(member, "select public.billing_asset('cafe-collection') as result")).toEqual({ status: "missing" });
  expect(await asUser(member, "select public.billing_asset('wedding-edit') as result")).toMatchObject({ status: "ok" });
  expect((await db.query("select status from northfield_private.billing_invoices where id=$1", [checkout.id])).rows[0]).toEqual({ status: "partially_refunded" });
  expect((await action(admin, "refund", { ...refund, bank_reference: "PARTIALREFUND2", amount_paise: 39900, slugs: ["wedding-edit"] }, checkout.id)).status).toBe("saved");
  expect(await asUser(member, "select public.billing_asset('wedding-edit') as result")).toEqual({ status: "missing" });
});
test("invoice/library reads preserve purchased terms and never disclose private asset URLs", async () => {
  await db.exec("update northfield_private.billing_products set license_version='new-v2',terms='Different future terms',published=false where slug='cafe-collection'");
  const read = await asUser<{ invoices: { id: string; amount_paise: number }[]; library: { slug: string; license_version: string }[] }>(buyer, "select public.billing_read(false,null,null) as result");
  expect(read.invoices.some(i => i.id === paid && i.amount_paise === 29900)).toBe(true);
  expect(read.library.find(p => p.slug === "cafe-collection")?.license_version).toBe("test-v1");
  expect(JSON.stringify(read)).not.toContain("TEST123");
  const staff = await asUser<{ status: string; products: unknown[] }>(admin, "select public.billing_read(true,null,null) as result");
  expect(staff.status).toBe("ok"); expect(staff.products.length).toBe(6);
  for (const name of ["billing_read(boolean,uuid,uuid)", "billing_action(text,uuid,uuid,jsonb,uuid)", "billing_asset(text)"]) {
    expect((await db.query("select has_function_privilege('anon',$1,'execute') as access", ["public." + name])).rows[0]).toEqual({ access: false });
  }
});
test("local founder adapter is service-only and does not relax browser MFA", async () => {
  for (const role of ["anon", "authenticated"]) expect((await db.query("select has_function_privilege($1,'public.service_local_founder(uuid,text,jsonb)','execute') as access", [role])).rows[0]).toEqual({ access: false });
  expect(await asUser(admin, "select public.founder_workspace(null) as result", [], "aal1")).toEqual({ status: "denied" });
  await db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal','aal1',true),set_config('northfield.local_founder','on',true)", [admin]);
    await tx.exec("set local role authenticated");
    expect((await tx.query("select public.founder_workspace(null) as result")).rows[0]).toEqual({ result: { status: "denied" } });
  });
  await db.transaction(async tx => {
    await tx.exec("set local role service_role");
    const denied = await tx.query("select public.service_local_founder($1,'founder_workspace','{}') as result", [buyer]);
    expect(denied.rows[0]).toEqual({ result: { status: "denied" } });
    const allowed = await tx.query<{ result: { status: string } }>("select public.service_local_founder($1,'founder_workspace','{}') as result", [admin]);
    expect(allowed.rows[0]?.result.status).toBe("ok");
    const billing = await tx.query<{ result: { status: string } }>("select public.service_local_founder($1,'billing_read','{\"p_founder\":true}') as result", [admin]);
    expect(billing.rows[0]?.result.status).toBe("ok");
    expect((await tx.query("select current_setting('northfield.local_founder',true) as mode")).rows[0]).toEqual({ mode: "" });
  });
});


const manage = (name: string, body: object, organization: string | null = null, record: string | null = null, revision: number | null = null, key = crypto.randomUUID(), actor = admin, aal = "aal2") => asUser<{ status: string; id: string; organization: string }>(actor, "select public.founder_action($1,$2,$3,$4,$5::jsonb,$6) as result", [name, organization, record, revision, JSON.stringify(body), key], aal);
const visibleProjects = (actor: string) => asUser<{ id: string; title: string }[]>(actor, "select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title)),'[]') as result from public.space_projects");

test("client onboarding connects an existing verified account, is idempotent, and exposes shared projects only", async () => {
  const body = { name: "Fictional Buyer", email: "BUYER@example.com", company: "Fictional Agency", phone: "+91 9000000000", role: "owner" };
  const key = crypto.randomUUID();
  const created = await manage("create_client", body, null, null, null, key);
  expect(created.status).toBe("saved");
  expect(await manage("create_client", body, null, null, null, key)).toEqual(created);
  expect((await manage("create_client", body)).status).toBe("conflict");
  const draft = await manage("create_project", { title: "Private planning", scope: "Internal", due_date: "", published: false }, created.organization);
  const shared = await manage("create_project", { title: "Shared website", scope: "Approved scope", due_date: "2027-01-30", published: true }, created.organization);
  expect(shared.status).toBe("saved");
  expect((await visibleProjects(buyer)).some(p => p.id === shared.id)).toBe(true);
  expect((await visibleProjects(buyer)).some(p => p.id === draft.id)).toBe(false);
  expect((await visibleProjects(other)).some(p => p.id === shared.id)).toBe(false);
  const staff = await asUser<{ clients: { email: string; connected: boolean }[] }>(admin, "select public.founder_workspace($1) as result", [created.organization]);
  expect(staff.clients).toMatchObject([{ email: "buyer@example.com", connected: true }]);
  expect((await manage("save_client", { name: "Updated Contact", phone: "", company: "Updated company" }, created.organization, created.id)).status).toBe("saved");
  expect((await manage("save_client", { name: "Wrong tenant", phone: "", company: "" }, org, created.id)).status).toBe("missing");
  expect((await manage("remove_client", {}, created.organization, created.id)).status).toBe("saved");
  expect((await visibleProjects(buyer)).some(p => p.id === shared.id)).toBe(false);
  expect((await db.query("select count(*)::int as count from public.space_projects where organization_id=$1", [created.organization])).rows[0]).toEqual({ count: 2 });
});

test("pending clients receive access only after the exact email is verified; cancelled access stays cancelled", async () => {
  const pending = await manage("create_client", { name: "Pending Client", email: "pending@example.com", company: "", phone: "", role: "member" });
  const user = crypto.randomUUID();
  await db.query("insert into auth.users values($1,'pending@example.com',null)", [user]);
  expect((await db.query("select count(*)::int as count from public.memberships where user_id=$1", [user])).rows[0]).toEqual({ count: 0 });
  const shared = await manage("create_project", { title: "Pending launch", scope: "", due_date: "", published: true }, pending.organization);
  expect((await visibleProjects(user)).some(p => p.id === shared.id)).toBe(false);
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [user]);
  expect((await visibleProjects(user)).some(p => p.id === shared.id)).toBe(true);
  expect((await db.query("select role from public.memberships where user_id=$1", [user])).rows[0]).toEqual({ role: "member" });
  expect((await db.query("select count(*)::int as count from public.founder_admins where user_id=$1", [user])).rows[0]).toEqual({ count: 0 });
  await manage("remove_client", {}, pending.organization, pending.id);
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [user]);
  expect((await visibleProjects(user)).some(p => p.id === shared.id)).toBe(false);
  const cancelled = await manage("create_client", { name: "Cancelled Client", email: "cancelled@example.com", company: "", phone: "", role: "owner" });
  await manage("remove_client", {}, cancelled.organization, cancelled.id);
  await db.query("insert into auth.users values($1,'cancelled@example.com',now())", [crypto.randomUUID()]);
  expect((await db.query("select count(*)::int as count from public.memberships where organization_id=$1", [cancelled.organization])).rows[0]).toEqual({ count: 0 });
});

test("client management rejects non-founders and production aal1; contact data has no browser grants", async () => {
  const body = { name: "Blocked Client", email: "blocked@example.com", company: "", phone: "", role: "owner" };
  expect((await manage("create_client", body, null, null, null, crypto.randomUUID(), buyer)).status).toBe("denied");
  expect((await manage("create_client", body, null, null, null, crypto.randomUUID(), admin, "aal1")).status).toBe("denied");
  expect((await manage("create_client", { ...body, role: "founder" })).status).toBe("invalid");
  for (const role of ["anon", "authenticated"]) expect((await db.query("select has_table_privilege($1,'northfield_private.founder_clients','select') as access", [role])).rows[0]).toEqual({ access: false });
});

const clientReview = (actor: string, action: string, organization: string, record: string, revision: number, body: object = {}, key = crypto.randomUUID()) => asUser<{ status: string; id: string }>(actor, "select public.space_action($1,$2,$3,$4,$5::jsonb,$6) as result", [organization, action, record, revision, JSON.stringify(body), key]);

test("review workflow keeps attributed feedback, owner-only approvals, shared updates and exact revision history connected", async () => {
  const created = await manage("create_project", { title: "Review workflow", scope: "Review scope", preview_url: "https://example.com/preview/v1", due_date: "", published: true }, org);
  expect(created.status).toBe("saved");
  const details = { title: "Review workflow", scope: "Review scope", preview_url: "https://example.com/preview/v1", due_date: "", published: true, status: "review" };
  expect((await manage("save_project", details, org, created.id, 1)).status).toBe("saved");
  expect((await clientReview(other, "feedback", org, created.id, 2, { body: "Outsider" })).status).toBe("denied");
  expect((await clientReview(member, "approve", org, created.id, 2)).status).toBe("denied");
  const feedbackKey = crypto.randomUUID();
  const feedback = await clientReview(member, "feedback", org, created.id, 2, { body: "Please refine the header spacing." }, feedbackKey);
  expect(feedback.status).toBe("saved");
  expect(await clientReview(member, "feedback", org, created.id, 2, { body: "Please refine the header spacing." }, feedbackKey)).toEqual(feedback);
  const approval = await clientReview(buyer, "approve", org, created.id, 2);
  expect(approval.status).toBe("saved");
  expect((await clientReview(buyer, "approve", org, created.id, 2)).id).toBe(approval.id);
  const staff = await asUser<{ feedback: { project_id: string; body: string; revision: number; actor_email: string }[]; approvals: { project_id: string; revision: number; actor_email: string }[] }>(admin, "select public.founder_workspace($1) as result", [org]);
  expect(staff.feedback.filter(f => f.project_id === created.id)).toMatchObject([{ body: "Please refine the header spacing.", revision: 2, actor_email: "member@example.com" }]);
  expect(staff.approvals.filter(a => a.project_id === created.id)).toMatchObject([{ revision: 2, actor_email: "buyer@example.com" }]);
  await manage("publish_update", { body: "Internal estimate only", published: false }, org, created.id, 2);
  await manage("publish_update", { body: "Spacing adjusted; thank you for reviewing.", published: true }, org, created.id, 2);
  const clientUpdates = await asUser<{ body: string; revision: number }[]>(buyer, "select jsonb_agg(jsonb_build_object('body',body,'revision',revision)) as result from public.space_updates where project_id=$1", [created.id]);
  expect(clientUpdates).toEqual([{ body: "Spacing adjusted; thank you for reviewing.", revision: 2 }]);
  expect((await db.query("select revision from public.space_projects where id=$1", [created.id])).rows[0]).toEqual({ revision: 2 });
  expect((await db.query("select count(*)::int as count from public.space_approvals where project_id=$1", [created.id])).rows[0]).toEqual({ count: 1 });
  expect((await manage("save_project", { ...details, preview_url: "https://example.com/preview/v2" }, org, created.id, 2)).status).toBe("saved");
  expect((await clientReview(buyer, "approve", org, created.id, 2)).status).toBe("stale");
  expect((await clientReview(member, "feedback", org, created.id, 2, { body: "Old tab" })).status).toBe("stale");
  expect((await manage("publish_update", { body: "Old tab", published: true }, org, created.id, 2)).status).toBe("stale");
  expect((await db.query("select count(*)::int as count from public.space_approvals where project_id=$1 and revision=3", [created.id])).rows[0]).toEqual({ count: 0 });
  expect((await db.query("select revision from public.space_approvals where project_id=$1", [created.id])).rows[0]).toEqual({ revision: 2 });
  const unrelated = await manage("create_organization", { name: "Unrelated review org" });
  const scoped = await asUser<{ feedback: unknown[]; approvals: unknown[] }>(admin, "select public.founder_workspace($1) as result", [unrelated.organization]);
  expect(scoped.feedback).toEqual([]); expect(scoped.approvals).toEqual([]);
});

test("unsafe preview links and private draft review attempts are rejected at the database boundary", async () => {
  for (const preview_url of ["javascript:alert(1)", "http://example.com", "https://user:secret@example.com/"]) expect((await manage("create_project", { title: "Unsafe preview", scope: "", due_date: "", preview_url }, org)).status).toBe("invalid");
  const draft = await manage("create_project", { title: "Private review", scope: "", due_date: "", preview_url: "https://example.com/private", published: false }, org);
  await manage("save_project", { title: "Private review", scope: "", due_date: "", published: false, status: "review" }, org, draft.id, 1);
  expect((await clientReview(buyer, "approve", org, draft.id, 2)).status).toBe("denied");
  expect((await clientReview(buyer, "feedback", org, draft.id, 2, { body: "Not shared" })).status).toBe("denied");
});


const fileRpc = (actor: string, action: string, project: string, file: string | null = null, body: object = {}, key: string | null = null, founder = false, aal = "aal2") => asUser<{ status: string; id: string; path: string; ready: boolean; files: { id: string; published: boolean; kind: string }[] }>(actor,"select public.project_files($1,$2,$3,$4::jsonb,$5,$6) as result",[action,project,file,JSON.stringify(body),key,founder],aal);
const asset = { name: "brand-logo.png", mime: "image/png", size: 100, sha256: "a".repeat(64), kind: "asset" };
async function finishFile(actor: string, project: string, file: { id: string; path: string }, body = asset, founder = false) {
  await db.query("insert into storage.objects values('northfield-project-files',$1,$2::jsonb)",[file.path,JSON.stringify({size:body.size,mimetype:body.mime})]);
  return fileRpc(actor,"complete",project,file.id,{},null,founder);
}

test("private storage denies browser access even with an unrelated broad policy", async () => {
  expect((await db.query("select public,file_size_limit from storage.buckets where id='northfield-project-files'")).rows[0]).toEqual({public:false,file_size_limit:20971520});
  expect((await db.query("select has_table_privilege('authenticated','northfield_private.project_files','select') as access")).rows[0]).toEqual({access:false});
  expect((await db.query("select has_function_privilege('authenticated','public.project_file_cleanup(uuid,boolean)','execute') as access")).rows[0]).toEqual({access:false});
  expect((await db.query("select has_function_privilege('anon','public.project_files(text,uuid,uuid,jsonb,uuid,boolean)','execute') as access")).rows[0]).toEqual({access:false});
});

test("member assets require a real object before completion and respect tenant, publication and immutable retry boundaries", async () => {
  const key=crypto.randomUUID();
  const reserved=await fileRpc(member,"reserve",project,null,asset,key);
  expect(reserved.status).toBe("ok");
  expect((await fileRpc(member,"complete",project,reserved.id)).status).toBe("pending");
  expect((await finishFile(member,project,reserved)).status).toBe("saved");
  expect((await fileRpc(member,"reserve",project,null,asset,key)).ready).toBe(true);
  expect((await fileRpc(member,"reserve",project,null,{...asset,sha256:"b".repeat(64)},key)).status).toBe("conflict");
  expect((await fileRpc(buyer,"download",project,reserved.id)).status).toBe("ok");
  expect((await fileRpc(other,"download",project,reserved.id)).status).toBe("denied");
  expect((await fileRpc(member,"reserve",project,null,{...asset,kind:"deliverable"},crypto.randomUUID())).status).toBe("invalid");
  expect((await fileRpc(member,"list",project,null,{},null,true)).status).toBe("denied");
  expect((await fileRpc(admin,"list",project,null,{},null,true,"aal1")).status).toBe("denied");
  expect(await asUser(member,"select count(*)::int as result from storage.objects where bucket_id='northfield-project-files'")).toBe(0);
  const removeKey=crypto.randomUUID();
  expect((await fileRpc(buyer,"remove",project,reserved.id,{},crypto.randomUUID())).status).toBe("denied");
  const removed=await fileRpc(member,"remove",project,reserved.id,{},removeKey);
  expect(removed.status).toBe("saved");
  expect(await fileRpc(member,"remove",project,reserved.id,{},removeKey)).toEqual(removed);
  expect((await fileRpc(buyer,"download",project,reserved.id)).status).toBe("missing");
});

test("deliverables stay private until shared; publication creates an unapproved review revision once", async () => {
  const body={...asset,name:"website-delivery.zip",mime:"application/zip",kind:"deliverable"};
  const file=await fileRpc(admin,"reserve",project,null,body,crypto.randomUUID(),true);
  expect(file.status).toBe("ok");
  expect((await finishFile(admin,project,file,body,true)).status).toBe("saved");
  expect((await fileRpc(buyer,"download",project,file.id)).status).toBe("missing");
  expect((await fileRpc(buyer,"publish",project,file.id,{published:true},crypto.randomUUID())).status).toBe("missing");
  const before=(await db.query<{revision:number}>("select revision from public.space_projects where id=$1",[project])).rows[0]!.revision;
  const key=crypto.randomUUID();
  expect((await fileRpc(admin,"publish",project,file.id,{published:true},key,true)).status).toBe("saved");
  expect((await fileRpc(admin,"publish",project,file.id,{published:true},key,true)).status).toBe("saved");
  expect((await db.query("select revision,status from public.space_projects where id=$1",[project])).rows[0]).toEqual({revision:before+1,status:"review"});
  expect((await fileRpc(buyer,"download",project,file.id)).status).toBe("ok");
  expect((await fileRpc(buyer,"publish",project,file.id,{published:false},crypto.randomUUID())).status).toBe("denied");
  expect((await db.query("select count(*)::int as count from public.space_approvals where project_id=$1 and revision=$2",[project,before+1])).rows[0]).toEqual({count:0});
  await fileRpc(admin,"publish",project,file.id,{published:false},crypto.randomUUID(),true);
  expect((await fileRpc(buyer,"download",project,file.id)).status).toBe("missing");
  await db.query("delete from public.memberships where user_id=$1 and organization_id=$2",[member,org]);
  expect((await fileRpc(member,"list",project)).status).toBe("denied");
});

test("file quotas include pending bytes and upload bursts are limited independently of request retries", async () => {
  const actor=crypto.randomUUID();
  await db.query("insert into auth.users values($1,'quota-founder@example.com',now())",[actor]);
  await db.query("insert into public.founder_admins(user_id) values($1)",[actor]);
  const organization=await manage("create_organization",{name:"Quota test"});
  const p=await manage("create_project",{title:"Quota project",scope:"",due_date:""},organization.organization);
  await db.query(`insert into northfield_private.project_files(organization_id,project_id,actor_id,request_key,input,name,mime,size,sha256,kind,path,revision,created_at)
   select $1,$2,$3,gen_random_uuid(),'{}','reserved.zip','application/zip',20971520,repeat('a',64),'deliverable',gen_random_uuid()::text,1,now()-interval '2 minutes' from generate_series(1,10)`,[organization.organization,p.id,actor]);
  const body={...asset,name:"small.zip",mime:"application/zip",kind:"deliverable"};
  expect((await fileRpc(actor,"reserve",p.id,null,body,crypto.randomUUID(),true)).status).toBe("quota");
  await db.query("update northfield_private.project_files set state='removed',purged=true where organization_id=$1",[organization.organization]);
  for(let i=0;i<5;i++)expect((await fileRpc(actor,"reserve",p.id,null,body,crypto.randomUUID(),true)).status).toBe("ok");
  expect((await fileRpc(actor,"reserve",p.id,null,body,crypto.randomUUID(),true)).status).toBe("limited");
});

test("expired uploads lose access before service-only storage cleanup releases reserved capacity", async () => {
  const p=await manage("create_project",{title:"Expired upload",scope:"",due_date:""},org);
  const body={...asset,kind:"deliverable"};
  const file=await fileRpc(admin,"reserve",p.id,null,body,crypto.randomUUID(),true);
  await db.query("insert into storage.objects values('northfield-project-files',$1,$2::jsonb)",[file.path,JSON.stringify({size:body.size,mimetype:body.mime})]);
  await db.query("update northfield_private.project_files set created_at=now()-interval '16 minutes' where id=$1",[file.id]);
  await db.transaction(async tx=>{
   await tx.exec("set local role service_role");
   const cleanup=await tx.query<{result:{files:{id:string}[]}}>("select public.project_file_cleanup(null,false) as result");
   expect(cleanup.rows[0]!.result.files.some(f=>f.id===file.id)).toBe(true);
   await tx.query("select public.project_file_cleanup($1,false)",[file.id]);
  });
  expect((await db.query("select state,purged from northfield_private.project_files where id=$1",[file.id])).rows[0]).toEqual({state:"removed",purged:false});
  await db.query("delete from storage.objects where name=$1",[file.path]);
  await db.transaction(async tx=>{await tx.exec("set local role service_role");await tx.query("select public.project_file_cleanup($1,false)",[file.id]);});
  expect((await db.query("select purged from northfield_private.project_files where id=$1",[file.id])).rows[0]).toEqual({purged:true});
});

test("local development founder adapter supports files without granting browser MFA exceptions", async () => {
 await db.transaction(async tx=>{
  await tx.exec("set local role service_role");
  const result=await tx.query<{result:{status:string}}>("select public.service_local_founder($1,'project_files',$2::jsonb) as result",[admin,JSON.stringify({p_action:"list",p_project:project})]);
  expect(result.rows[0]!.result.status).toBe("ok");
 });
});

let notificationProject: string, notificationOrg: string;
const notify = (name: string, body: object = {}) => db.transaction(async tx => {
 await tx.exec("set local role service_role");
 return (await tx.query<{result:{status:string;rows:{id:string;email:string;lease:string}[]}}>("select public.notification_service($1,$2::jsonb) as result",[name,JSON.stringify(body)])).rows[0]!.result;
});
const isolateNotificationQueue = () => db.exec("update northfield_private.notification_outbox set state='cancelled'");
async function queueUpdate(text: string) { return manage("publish_update",{body:text,published:true},notificationOrg,notificationProject,3); }

test("all four project events enqueue once per verified recipient while private activity sends nothing", async () => {
 await isolateNotificationQueue();
 await db.query("delete from public.founder_admins where user_id<>$1",[admin]);
 notificationOrg=(await manage("create_organization",{name:"Notification test"})).organization;
 await manage("add_client",{email:"buyer@example.com",role:"owner"},notificationOrg);
 await manage("add_client",{email:"member@example.com",role:"member"},notificationOrg);
 notificationProject=(await manage("create_project",{title:"Notification project",scope:"",due_date:"",published:true},notificationOrg)).id;
 await manage("save_project",{title:"Notification project",scope:"",due_date:"",status:"review",published:true},notificationOrg,notificationProject,1);
 await manage("publish_update",{body:"Private estimate",published:false},notificationOrg,notificationProject,2);
 expect((await db.query("select count(*)::int as count from northfield_private.notification_events where project_id=$1",[notificationProject])).rows[0]).toEqual({count:0});
 const key=crypto.randomUUID();
 await manage("publish_update",{body:"Shared update",published:true},notificationOrg,notificationProject,2,key);
 await manage("publish_update",{body:"Shared update",published:true},notificationOrg,notificationProject,2,key);
 await clientReview(member,"feedback",notificationOrg,notificationProject,2,{body:"Feedback must stay in workspace"});
 await clientReview(buyer,"approve",notificationOrg,notificationProject,2);
 await clientReview(buyer,"approve",notificationOrg,notificationProject,2);
 const body={...asset,kind:"deliverable"};
 const file=await fileRpc(admin,"reserve",notificationProject,null,body,crypto.randomUUID(),true);
 await finishFile(admin,notificationProject,file,body,true);
 expect((await db.query("select count(*)::int as count from northfield_private.notification_events where project_id=$1",[notificationProject])).rows[0]).toEqual({count:3});
 await fileRpc(admin,"publish",notificationProject,file.id,{published:true},crypto.randomUUID(),true);
 const events=await db.query<{kind:string;count:number}>("select e.kind,count(*)::int as count from northfield_private.notification_events e join northfield_private.notification_outbox o on o.event_id=e.id where e.project_id=$1 group by e.kind order by e.kind",[notificationProject]);
 expect(events.rows).toEqual([{kind:"approval",count:1},{kind:"deliverable",count:2},{kind:"feedback",count:1},{kind:"project_update",count:2}]);
 expect(JSON.stringify((await db.query("select * from northfield_private.notification_events where project_id=$1",[notificationProject])).rows)).not.toContain("Feedback must stay");
 const before=(await db.query<{count:number}>("select count(*)::int as count from northfield_private.notification_events")).rows[0]!.count;
 await expect(db.transaction(async tx=>{
  await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[member]);await tx.exec("set local role authenticated");
  await tx.query("select public.space_action($1,'feedback',$2,3,'{\"body\":\"Rolled back\"}',$3)",[notificationOrg,notificationProject,crypto.randomUUID()]);
  throw Error("Rollback fixture");
 })).rejects.toThrow("Rollback fixture");
 expect((await db.query("select count(*)::int as count from northfield_private.notification_events")).rows[0]).toEqual({count:before});
 for(const role of ["anon","authenticated"])expect((await db.query("select has_function_privilege($1,'public.notification_service(text,jsonb)','execute') as access",[role])).rows[0]).toEqual({access:false});
});

test("local allowlists, live access checks and claim leases protect notification delivery", async () => {
 await isolateNotificationQueue();await queueUpdate("Local allowlist fixture");
 const first=await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100});
 expect(first.rows).toHaveLength(1);expect(first.rows[0]!.email).toBe("buyer@example.com");
 expect((await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100})).rows).toHaveLength(0);
 expect((await db.query("select count(*)::int as count from northfield_private.notification_outbox where state='held_local'")).rows[0]).toEqual({count:1});
 await db.query("update northfield_private.notification_outbox set lease_until=now()-interval '1 second' where id=$1",[first.rows[0]!.id]);
 await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100});
 expect((await db.query("select state from northfield_private.notification_outbox where id=$1",[first.rows[0]!.id])).rows[0]).toEqual({state:"uncertain"});
 await isolateNotificationQueue();await queueUpdate("Revoked membership fixture");
 await db.query("delete from public.memberships where user_id=$1 and organization_id=$2",[buyer,notificationOrg]);
 expect((await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100})).rows).toHaveLength(0);
 expect((await db.query("select count(*)::int as count from northfield_private.notification_outbox where error_code='access_changed'")).rows[0]).toEqual({count:1});
 await manage("add_client",{email:"buyer@example.com",role:"owner"},notificationOrg);
});

test("delivery events deduplicate, do not regress, and uncertain emails cannot be blindly retried", async () => {
 await isolateNotificationQueue();await queueUpdate("Provider fixture");
 const row=(await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100})).rows[0]!;
 await notify("settle",{id:row.id,lease:row.lease,state:"accepted",provider_id:"<notification-test>"});
 expect((await notify("event",{provider_id:"<notification-test>",email:"other@example.com",state:"delivered",event_key:"wrong-recipient"})).status).toBe("missing");
 const event={provider_id:"<notification-test>",email:row.email,state:"delivered",event_key:"delivery-fixture"};
 await notify("event",event);await notify("event",event);
 await notify("event",{...event,state:"accepted",event_key:"late-request"});
 expect((await db.query("select state from northfield_private.notification_outbox where id=$1",[row.id])).rows[0]).toEqual({state:"delivered"});
 expect((await asUser<{status:string}>(admin,"select public.notification_console('retry',$1) as result",[row.id])).status).toBe("conflict");
 expect(await asUser(admin,"select public.notification_console('list',null) as result",[],"aal1")).toEqual({status:"denied"});
 expect(await asUser(buyer,"select public.notification_console('list',null) as result")).toEqual({status:"denied"});
});

test("definite failures can retry safely and a daily budget bounds claim reservations", async () => {
 await isolateNotificationQueue();await queueUpdate("Retry fixture");
 const row=(await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100})).rows[0]!;
 await notify("settle",{id:row.id,lease:row.lease,state:"failed",error_code:"brevo_http_401"});
 expect((await asUser<{status:string}>(admin,"select public.notification_console('retry',$1) as result",[row.id])).status).toBe("saved");
 const retried=(await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100})).rows[0]!;
 expect(retried.id).toBe(row.id);await notify("settle",{id:row.id,lease:retried.lease,state:"uncertain"});
 expect((await asUser<{status:string}>(admin,"select public.notification_console('retry',$1) as result",[row.id])).status).toBe("conflict");
 await isolateNotificationQueue();await db.exec("update northfield_private.notification_outbox set last_attempt_at=null");await queueUpdate("Daily budget fixture");
 expect((await notify("claim",{allowed:null,origin:"https://northfield.test",daily_limit:1,limit:3})).rows).toHaveLength(1);
 expect((await notify("claim",{allowed:null,origin:"https://northfield.test",daily_limit:1,limit:3})).rows).toHaveLength(0);
});


test("a large held local queue cannot starve notifications to approved test recipients", async () => {
 await isolateNotificationQueue();
 await db.exec("insert into auth.users select gen_random_uuid(),'held-local-'||n||'@example.com',now() from generate_series(1,100) n");
 await db.query("insert into public.memberships(user_id,organization_id,role) select id,$1,'member' from auth.users where email like 'held-local-%'",[notificationOrg]);
 await queueUpdate("Large local queue fixture");
 await db.exec("update northfield_private.notification_outbox set created_at=now()-interval '1 hour' where recipient_email like 'held-local-%'");
 const claimed=await notify("claim",{allowed:["buyer@example.com"],origin:"http://127.0.0.1:4173",daily_limit:100});
 expect(claimed.rows).toHaveLength(1);expect(claimed.rows[0]!.email).toBe("buyer@example.com");
 expect((await db.query("select count(*)::int as count from northfield_private.notification_outbox where state='held_local' and recipient_email like 'held-local-%'")).rows[0]).toEqual({count:100});
});

