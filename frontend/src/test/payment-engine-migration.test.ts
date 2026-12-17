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
import validation from "../../../manual-sql/24-shared-payment-validation.sql?raw";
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

type Result = { status: string; id: string; path: string; ready: boolean; files: { id: string; path: string }[]; total: number; invoices: { id: string }[] };
const call = (actor: string, action: string, body: object, invoice: string | null = null, key: string = crypto.randomUUID(), aal = "aal2") => asUser<Result>(actor, "select public.billing_action($1,$2,null,$3,$4) result", [action, invoice, body, key], aal);
const contact = { full_name: "Synthetic Buyer", business_name: "Synthetic studio", phone: "+919999999999", city: "Surat" };
const credit = (credit_id: string, amount_paise = 29900) => ({ credit_id, amount_paise, currency: "INR", recipient_vpa: "dhruvkhirsariya590@oksbi", credited_at: "2026-01-01", bank_confirmed: true, late_confirmed: false, reason: "Synthetic local independent bank match" });
const checkout = (actor: string, slug = "cafe-collection", extra: object = {}, key?: string) => call(actor, "checkout", { slugs: [slug], expected_prices: { [slug]: slug === "wedding-edit" ? 39900 : 29900 }, billing: contact, ...extra }, null, key);
let invoice: string, proof: string;
const reserve = (actor: string, invoiceId: string) => call(actor, "proof_reserve", { name: "private.png", size: 8, mime: "image/png", sha256: "a".repeat(64) }, invoiceId);

test("freezes server-priced checkout and contact without trusting browser email or amount", async () => {
  await db.query("update auth.users set raw_user_meta_data=$1 where id=$2", [contact, buyer]);
  await db.exec("update northfield_private.billing_products set sale_enabled=true,rights_confirmed=true,license_version='local-v1',terms='Local accepted terms',rights_note='Synthetic local assets' where slug in ('cafe-collection','wedding-edit'); insert into northfield_private.billing_assets(slug,delivery_url) values('cafe-collection','https://www.canva.com/design/LOCAL/view'),('wedding-edit','https://www.canva.com/design/WEDDING/view')");
  expect((await checkout(buyer, undefined, { billing: { ...contact, email: "attacker@example.invalid" } })).status).toBe("invalid");
  const key = crypto.randomUUID(); const first = await checkout(buyer, undefined, { amount_paise: 100 }, key); invoice = first.id;
  expect(await checkout(buyer, undefined, { amount_paise: 100 }, key)).toEqual(first);
  expect((await checkout(buyer, undefined, { amount_paise: 100, billing: { ...contact, full_name: "Changed" } }, key)).status).toBe("conflict");
  // A confirmed checkout from before Module 05 can still retry without rewriting its invoice.
  await db.query("update northfield_private.billing_operations set checkout_billing=null where actor_id=$1 and request_key=$2", [buyer, key]);
  expect(await checkout(buyer, undefined, { amount_paise: 100 }, key)).toEqual(first);
  expect((await db.query("select amount_paise,billing_snapshot->>'email' email,billing_snapshot->>'business_name' business from northfield_private.billing_invoices where id=$1", [invoice])).rows[0]).toEqual({ amount_paise: 29900, email: "buyer@example.com", business: contact.business_name });
  await expect(db.query("update northfield_private.billing_invoices set billing_snapshot='{}' where id=$1", [invoice])).rejects.toThrow("immutable");
});
test("scopes private screenshot reservations and completion to the invoice and actual stored image", async () => {
  expect((await reserve(other, invoice)).status).toBe("missing");
  expect((await call(admin, "list_payments", {}, null, undefined, "aal1")).status).toBe("denied");
  const reserved = await reserve(buyer, invoice); proof = reserved.id;
  expect(reserved.status).toBe("ok");
  expect((await call(buyer, "proof_complete", { proof }, invoice)).status).toBe("upload_pending");
  await db.query("insert into storage.objects(bucket_id,name,metadata) values('northfield-payment-proofs',$1,$2)", [reserved.path, { size: 8, mimetype: "image/png" }]);
  expect((await call(buyer, "proof_complete", { proof }, invoice)).status).toBe("ok");
  expect((await call(other, "proof_read", { proof }, invoice)).status).toBe("missing");
  expect((await call(admin, "proof_read", { proof }, invoice, undefined, "aal1")).status).toBe("missing");
  expect((await call(admin, "proof_read", { proof }, invoice)).status).toBe("ok");
  const wrong = await checkout(other);
  expect((await call(other, "submit", { proof, confirmed: true }, wrong.id)).status).toBe("missing");
});
test("screenshot-only stays pending and a reference must be obtained before verification", async () => {
  const key = crypto.randomUUID();
  expect((await call(buyer, "submit", { proof, confirmed: true }, invoice, key)).status).toBe("saved");
  expect((await call(buyer, "submit", { proof, confirmed: true }, invoice, key)).status).toBe("saved");
  expect(await asUser(buyer, "select public.billing_asset('cafe-collection') result")).toMatchObject({ status: "missing" });
  expect((await call(admin, "verify", credit("LOCALCREDIT"), invoice)).status).toBe("reference_required");
  expect((await call(buyer, "proof_discard", { proof }, invoice)).status).toBe("conflict");
  expect((await call(buyer, "submit", { reference: "LOCALREFERENCE", confirmed: true }, invoice)).status).toBe("saved");
  const otherInvoice = (await checkout(other)).id;
  expect((await call(other, "submit", { reference: "LOCALREFERENCE", confirmed: true }, otherInvoice)).status).toBe("reference_used");
  expect((await call(admin, "verify", credit("LOCALCREDIT", 1), invoice)).status).toBe("mismatch");
});
test("fulfillment failure rolls back, repeat verification fulfills once, refunds preserve allocation", async () => {
  await db.exec("delete from northfield_private.billing_assets where slug='cafe-collection'");
  await expect(call(admin, "verify", credit("LOCALCREDIT"), invoice)).rejects.toThrow("Delivery asset unavailable");
  expect((await db.query("select count(*)::int count from northfield_private.billing_credits where invoice_id=$1", [invoice])).rows[0]).toEqual({ count: 0 });
  await db.exec("insert into northfield_private.billing_assets values('cafe-collection','https://www.canva.com/design/LOCAL/view')");
  const results = await Promise.all([call(admin, "verify", credit("LOCALCREDIT"), invoice), call(admin, "verify", credit("LOCALCREDIT"), invoice)]);
  expect(results.map(result => result.status)).toEqual(["saved", "saved"]);
  expect((await db.query("select count(*)::int count from northfield_private.billing_entitlement_sources where invoice_id=$1", [invoice])).rows[0]).toEqual({ count: 1 });
  const otherInvoice = (await checkout(other)).id;
  await call(other, "submit", { reference: "LOCALOTHER", confirmed: true }, otherInvoice);
  expect((await call(admin, "verify", credit("LOCALCREDIT"), otherInvoice)).status).toBe("credit_used");
  expect((await call(admin, "refund", { bank_reference: "LOCALREFUND", amount_paise: 29900, refunded_at: "2026-01-02", bank_confirmed: true, reason: "Synthetic local refund match", slugs: ["cafe-collection"] }, invoice)).status).toBe("saved");
  expect(await asUser(buyer, "select public.billing_asset('cafe-collection') result")).toMatchObject({ status: "missing" });
});
test("expired screenshot review requires actual reference and the explicit late exception", async () => {
  const late = (await checkout(buyer, "wedding-edit")).id;
  const reserved = await reserve(buyer, late);
  await db.query("insert into storage.objects(bucket_id,name,metadata) values('northfield-payment-proofs',$1,$2)", [reserved.path, { size: 8, mimetype: "image/png" }]);
  await call(buyer, "proof_complete", { proof: reserved.id }, late);
  await call(buyer, "submit", { proof: reserved.id, confirmed: true }, late);
  await db.query("update northfield_private.billing_invoices set status='expired',expires_at=now()-interval '1 minute' where id=$1", [late]);
  expect((await call(buyer, "submit", { reference: "LATEREFERENCE", confirmed: true }, late)).status).toBe("late");
  expect((await call(buyer, "record_reference", { reference: "LATEREFERENCE", reason: "Actual local reference obtained" }, late)).status).toBe("denied");
  expect((await call(admin, "record_reference", { reference: "LATEREFERENCE", reason: "Actual local reference obtained" }, late)).status).toBe("saved");
  expect((await call(admin, "verify", credit("LATECREDIT", 39900), late)).status).toBe("late");
  expect((await call(admin, "verify", { ...credit("LATECREDIT", 39900), late_confirmed: true }, late)).status).toBe("saved");
});
test("founder queue is filtered and bounded; cleanup never marks linked evidence", async () => {
  const queue = await call(admin, "list_payments", { q: "Synthetic studio", status: "refunded", kind: "market", limit: 1, offset: 0 });
  expect(queue.status).toBe("ok"); expect(queue.total).toBe(1); expect(queue.invoices.map(row => row.id)).toEqual([invoice]);
  expect((await call(buyer, "list_payments", {})).status).toBe("denied");
  await db.query("update northfield_private.billing_proofs set created_at=now()-interval '2 days' where invoice_id=$1", [invoice]);
  expect((await call(buyer, "proof_cleanup", {}, invoice)).files).toEqual([]);
  const candidate = (await checkout(other)).id, unused = await reserve(other, candidate);
  await db.query("update northfield_private.billing_proofs set created_at=now()-interval '2 days' where id=$1", [unused.id]);
  expect((await call(other, "proof_cleanup", {}, candidate)).files).toEqual([{ id: unused.id, path: unused.path }]);
  expect((await call(other, "proof_complete", { proof: unused.id }, candidate)).status).toBe("late");
  const result = (await db.query("select has_table_privilege('authenticated','northfield_private.billing_proofs','SELECT') direct, (select public from storage.buckets where id='northfield-payment-proofs') public")).rows[0];
  expect(result).toEqual({ direct: false, public: false });
});

test("existing project quote acceptance and subscription fulfillment retain their shared atomic payment flow", async () => {
  const org = crypto.randomUUID(), project = crypto.randomUUID();
  await db.query("insert into public.organizations(id,name) values($1,'Synthetic payment workspace')", [org]);
  await db.query("insert into public.memberships values($1,$3,'owner'),($2,$3,'member')", [buyer, member, org]);
  await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$3),($2,$3)", [buyer, member, org]);
  await db.query("insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Synthetic quoted project',true)", [project, org]);
  const quote = await asUser<Result>(admin, "select public.billing_action('offer_quote',null,$1,$2,$3) result", [org, { project_id: project, revision: 1, description: "Current project milestone", amount_paise: 500000, terms: "Existing fixed scope and support terms" }, crypto.randomUUID()]);
  expect(quote.status).toBe("saved");
  expect(await asUser(member, "select public.billing_action('accept_quote',null,$1,$2,$3) result", [org, { quote_id: quote.id, confirmed: true }, crypto.randomUUID()])).toMatchObject({ status: "denied" });
  const accepted = await asUser<Result>(buyer, "select public.billing_action('accept_quote',null,$1,$2,$3) result", [org, { quote_id: quote.id, confirmed: true }, crypto.randomUUID()]);
  expect(accepted.status).toBe("saved");
  expect((await db.query("select amount_paise,billing_snapshot->>'email' email from northfield_private.billing_invoices where id=$1", [accepted.id])).rows[0]).toEqual({ amount_paise: 500000, email: "buyer@example.com" });
  expect((await call(member, "submit", { reference: "PROJECTMEMBER", confirmed: true }, accepted.id)).status).toBe("missing");
  await call(buyer, "submit", { reference: "PROJECTREFERENCE", confirmed: true }, accepted.id);
  expect((await call(admin, "verify", credit("PROJECTCREDIT", 500000), accepted.id)).status).toBe("saved");
  const offered = await asUser<Result>(admin, "select public.subscription_action('create',null,$1,null,$2,$3) result", [org, { plan: "starter", interval_months: 1, confirmed: true }, crypto.randomUUID()]);
  expect(offered.status).toBe("saved");
  const care = await asUser<{ status: string; invoice: string }>(buyer, "select public.subscription_action('accept',$1,null,1,$2,$3) result", [offered.id, { confirmed: true }, crypto.randomUUID()]);
  expect(care.status).toBe("saved");
  expect((await db.query("select status from northfield_private.subscriptions where id=$1", [offered.id])).rows[0]).toEqual({ status: "pending" });
  await call(buyer, "submit", { reference: "CAREREFERENCE", confirmed: true }, care.invoice);
  const results = await Promise.all([call(admin, "verify", credit("CARECREDIT", 49900), care.invoice), call(admin, "verify", credit("CARECREDIT", 49900), care.invoice)]);
  expect(results.map(result => result.status)).toEqual(["saved", "saved"]);
  expect((await db.query("select status from northfield_private.subscriptions where id=$1", [offered.id])).rows[0]).toEqual({ status: "active" });
  expect((await db.query("select count(*)::int count from northfield_private.subscription_cycles where invoice_id=$1 and fulfilled", [care.invoice])).rows[0]).toEqual({ count: 1 });
});
test("owner validation and existing guarded service-local adapter cover the new boundary", async () => {
  const check = (await db.query<{ northfield_shared_payment_check: Record<string, unknown> }>(validation)).rows[0]!.northfield_shared_payment_check;
  expect(check).toMatchObject({ invoice_snapshot_column: true, operation_context_column: true, proof_table_rls: true, direct_proof_read: false, direct_proof_write: false, anonymous_billing_action: false, authenticated_billing_action: true, anonymous_billing_read: false, preserved_boundary_execution: 0, snapshot_trigger: "O", proof_invoice_fk: true, evidence_constraint: true, proof_bucket_private: true, proof_file_limit: 5242880, restrictive_proof_policy: 1, cross_invoice_evidence: 0, invalid_evidence: 0, linked_deleted_proofs: 0 });
  const local = await db.transaction(async tx => { await tx.exec("set local role service_role"); return (await tx.query<{ result: Result }>("select public.service_local_founder($1,'billing_action',$2) result", [admin, { p_action: "list_payments", p_body: { limit: 1 } }])).rows[0]!.result; });
  expect(local.status).toBe("ok"); expect(local.invoices).toHaveLength(1);
});




