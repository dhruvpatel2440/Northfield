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

import validation from "../../../manual-sql/28-template-orders-validation.sql?raw";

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

    gates,

    products,

    payments,

    planCatalog,

    ordersLibrary,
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

type Result = {
  status: string;
  id: string;
  total: number;
  invoices: { id: string; lines: { title: string; terms: string }[] }[];
  library: {
    slug: string;
    title: string;
    purchased_at: string;
    asset_available: boolean;
  }[];
  attempts: unknown[];
  proofs: unknown[];
  refunds: unknown[];
};

const slug = "cafe-collection";

const contact = {
  full_name: "Local buyer",
  business_name: "Local business",
  phone: "+919999999999",
  city: "Surat",
};

const terms = "Synthetic local license: one purchaser, no redistribution.";

const body = {
  slugs: [slug],
  expected_prices: { [slug]: 29900 },
  expected_licenses: { [slug]: { license_version: "test-v1", terms } },
  billing: contact,
};

const act = (
  actor: string,
  action: string,
  body: object = {},
  id: string | null = null,
  key: string = crypto.randomUUID(),
) =>
  asUser<Result>(
    actor,
    "select public.billing_action($1,$2,null,$3,$4) result",
    [action, id, body, key],
  );

const read = (actor: string, view = "list_orders", extra: object = {}) =>
  act(actor, view, { offset: 0, limit: 12, ...extra });

const credit = (reference: string, amount = 29900) => ({
  credit_id: reference,
  amount_paise: amount,
  currency: "INR",
  recipient_vpa: "dhruvkhirsariya590@oksbi",
  credited_at: "2026-01-01",
  bank_confirmed: true,
  late_confirmed: false,
  reason: "Independent synthetic local bank check",
});

let invoice: string;
let proof: string;
let key: string;

test("checkout reviews availability, unique quantity, authoritative price and license before writing", async () => {
  await db.query(
    "update northfield_private.billing_products set sale_enabled=true,rights_confirmed=true,license_version='test-v1',terms=$1,rights_note='Synthetic cleared rights only' where slug=$2",
    [terms, slug],
  );

  await db.query(
    "insert into northfield_private.billing_assets(slug,delivery_url) values($1,'https://www.canva.com/design/LOCAL/view')",
    [slug],
  );

  expect(
    (
      await act(buyer, "checkout", {
        ...body,
        expected_licenses: { [slug]: { license_version: "stale", terms } },
      })
    ).status,
  ).toBe("license_changed");

  expect(
    (
      await act(buyer, "checkout", {
        ...body,
        expected_prices: { [slug]: 100 },
      })
    ).status,
  ).toBe("price_changed");

  expect(
    (await act(buyer, "checkout", { ...body, slugs: [slug, slug] })).status,
  ).toBe("invalid");

  expect(
    (await act(buyer, "checkout", { ...body, slugs: Array(13).fill(slug) }))
      .status,
  ).toBe("invalid");

  expect(
    (await act(buyer, "checkout", { ...body, slugs: ["missing-pack"] })).status,
  ).toBe("unavailable");

  const org = crypto.randomUUID();
  await db.query(
    "insert into public.organizations(id,name) values($1,'Shared local org')",
    [org],
  );
  await db.query(
    "insert into public.memberships values($1,$3,'owner'),($2,$3,'owner')",
    [buyer, other, org],
  );
  await db.query(
    "insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$3),($2,$3)",
    [buyer, other, org],
  );

  key = crypto.randomUUID();
  const result = await act(buyer, "checkout", body, null, key);
  expect(result.status).toBe("saved");
  invoice = result.id;

  expect((await act(buyer, "checkout", body, null, key)).id).toBe(invoice);
  expect((await act(buyer, "checkout", body)).id).toBe(invoice);

  expect((await read(buyer)).total).toBe(1);
  expect((await read(other)).total).toBe(0);
  expect((await read(buyer, "list_library")).total).toBe(0);

  expect(
    (
      await asUser<Result>(
        other,
        "select public.billing_read(false,null,$1) result",
        [invoice],
      )
    ).status,
  ).toBe("denied");

  expect(
    (
      await asUser<Result>(other, "select public.billing_asset($1) result", [
        slug,
      ])
    ).status,
  ).toBe("missing");

  expect(
    (
      await act(
        other,
        "submit",
        { reference: "LOCALOTHER1", confirmed: true },
        invoice,
      )
    ).status,
  ).toBe("missing");
});

test("proof remains unverified; rejected evidence is resumable and never unlocks a pack", async () => {
  const reserved=await act(buyer,"proof_reserve",{name:"local.png",size:8,mime:"image/png",sha256:"a".repeat(64)},invoice) as Result & {path:string};
  expect(reserved.status).toBe("ok");proof=reserved.id;
  await db.query("insert into storage.objects(bucket_id,name,metadata) values('northfield-payment-proofs',$1,$2)",[reserved.path,{size:8,mimetype:"image/png"}]);
  expect((await act(buyer,"proof_complete",{proof},invoice)).status).toBe("ok");
  expect((await act(other,"proof_read",{proof},invoice)).status).toBe("missing");
  expect(
    (
      await act(
        buyer,
        "submit",
      { reference: "LOCALUTR001", proof, confirmed: true },
        invoice,
      )
    ).status,
  ).toBe("saved");

  expect((await read(buyer)).attempts).toHaveLength(1);
  expect((await read(other)).attempts).toHaveLength(0);
  expect((await read(buyer)).proofs).toHaveLength(1);
  expect((await read(other)).proofs).toHaveLength(0);

  expect((await read(buyer, "list_library")).total).toBe(0);

  expect(
    (
      await act(
        admin,
        "reject",
        { reason: "Synthetic evidence does not match the bank credit" },
        invoice,
      )
    ).status,
  ).toBe("saved");

  expect((await read(buyer, "list_library")).total).toBe(0);

  expect(
    (
      await act(
        buyer,
        "submit",
        { reference: "LOCALUTR002", confirmed: true },
        invoice,
      )
    ).status,
  ).toBe("saved");
});

test("verification fulfills once, immutable order snapshots survive catalog changes and archive", async () => {
  const verification = crypto.randomUUID();
  expect(
    (
      await act(
        admin,
        "verify",
        credit("LOCALCREDIT001"),
        invoice,
        verification,
      )
    ).status,
  ).toBe("saved");

  expect(
    (
      await act(
        admin,
        "verify",
        credit("LOCALCREDIT001"),
        invoice,
        verification,
      )
    ).status,
  ).toBe("saved");

  expect(
    (
      await db.query(
        "select count(*)::int n from northfield_private.billing_entitlement_sources where invoice_id=$1",
        [invoice],
      )
    ).rows[0],
  ).toEqual({ n: 1 });

  let library = await read(buyer, "list_library");
  expect(library.total).toBe(1);
  expect(library.library[0]).toMatchObject({
    slug,
    title: "Café Collection",
    asset_available: true,
  });
  expect(library.library[0]!.purchased_at).toBeTruthy();

  expect(JSON.stringify(library)).not.toContain("canva.com");
  expect((await read(other, "list_library")).total).toBe(0);

  await db.query(
    "update northfield_private.billing_products set title='Edited name',price_paise=59900,terms='Changed current license',published=false,sale_enabled=false,archived_at=now() where slug=$1",
    [slug],
  );

  library = await read(buyer, "list_library");
  expect(library.library[0]!.title).toBe("Café Collection");

  const delivery = await asUser<{ status: string; url: string }>(
    buyer,
    "select public.billing_asset($1) result",
    [slug],
  );
  expect(delivery).toEqual({
    status: "ok",
    url: "https://www.canva.com/design/LOCAL/view",
  });

  expect((await read(buyer)).invoices[0]!.lines[0]!.terms).toBe(terms);

  expect((await act(buyer, "checkout", body, null, key)).id).toBe(invoice);

  expect(
    (
      await act(
        buyer,
        "checkout",
        {
          ...body,
          expected_licenses: { [slug]: { license_version: "new", terms } },
        },
        null,
        key,
      )
    ).status,
  ).toBe("conflict");
});

test("buyer paging is deterministic, bounded and authorized before count/paging", async () => {
  for (let index = 0; index < 15; index++)
    await db.query(
      "insert into northfield_private.billing_invoices(kind,buyer_id,lines,amount_paise,merchant) select 'market',$1,'[]',100,to_jsonb(m) from northfield_private.billing_merchant m",
      [buyer],
    );

  const first = await read(buyer),
    second = await read(buyer, "list_orders", { offset: 12 });
  expect(first.total).toBe(16);
  expect(first.invoices).toHaveLength(12);
  expect(second.invoices).toHaveLength(4);
  expect(
    first.invoices
      .map((i) => i.id)
      .some((id) => second.invoices.some((i) => i.id === id)),
  ).toBe(false);

  expect((await read(other)).total).toBe(0);
  expect(
    (await read(buyer, "list_orders", { q: "Café Collection" })).total,
  ).toBe(1);

  expect(
    (await read(buyer, "list_orders", { limit: 10000 })).invoices.length,
  ).toBeLessThanOrEqual(40);

  expect(
    (
      await asUser<Result>(
        buyer,
        "select public.billing_action('list_orders',null,$1,'{}',null) result",
        [crypto.randomUUID()],
      )
    ).status,
  ).toBe("denied");
});

test("a verified buyer without organisation membership can purchase personally",async()=>{
 await db.query("insert into northfield_private.billing_products(slug,title,price_paise,published,sale_enabled,license_version,terms) values('personal-local','Personal local pack',100,true,true,'test-v1',$1)",[terms]);
 await db.exec("insert into northfield_private.billing_assets(slug,delivery_url) values('personal-local','https://www.canva.com/design/PERSONAL/view')");
 const result=await act(member,"checkout",{...body,slugs:["personal-local"],expected_prices:{"personal-local":100},expected_licenses:{"personal-local":{license_version:"test-v1",terms}}});expect(result.status).toBe("saved");
 expect((await read(member)).total).toBe(1);expect((await read(member,"list_library")).total).toBe(0);
 expect((await db.query("select organization_id,buyer_id from northfield_private.billing_invoices where id=$1",[result.id])).rows[0]).toEqual({organization_id:null,buyer_id:member});
});

test("existing refund revokes only its source; history and owner validation remain intact", async () => {
  const refund = {
    bank_reference: "LOCALREFUND001",
    amount_paise: 29900,
    refunded_at: "2026-01-01",
    bank_confirmed: true,
    reason: "Synthetic full pack refund",
    slugs: [slug],
  };
  const request = crypto.randomUUID();

  expect((await act(admin, "refund", refund, invoice, request)).status).toBe(
    "saved",
  );
  expect((await act(admin, "refund", refund, invoice, request)).status).toBe(
    "saved",
  );

  expect((await read(buyer, "list_library")).total).toBe(0);
  expect((await read(buyer)).total).toBe(16);

  expect(
    (
      await asUser<Result>(buyer, "select public.billing_asset($1) result", [
        slug,
      ])
    ).status,
  ).toBe("missing");

  const result = (
    await db.query<{
      northfield_template_orders_check: Record<string, unknown>;
    }>(validation)
  ).rows[0]!.northfield_template_orders_check;

  expect(result).toMatchObject({
    checkout_review_column: true,
    anonymous_billing_action: false,
    authenticated_billing_action: true,
    anonymous_delivery: false,
    authenticated_delivery: true,
    preserved_boundary_execution: 0,
    direct_commercial_access: 0,
    buyer_read_boundary: true,
    billing_lock_boundary: true,
    invalid_active_sources: 0,
  });
});
