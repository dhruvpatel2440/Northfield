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
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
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
  ])
    await db.exec(migration);
  await db.query(
    "insert into auth.users values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())",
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
  revision: number;
  organization: string;
  project: string;
};
const update = {
  stage: "contacted",
  notes: "Private follow-up",
  follow_up_date: "2026-12-20",
  reason: "Contacted about their project",
};
const conversion = {
  organization: null,
  client_name: "Test Client",
  company: "Test Business",
  project_title: "Website project",
  scope: "Reviewed scope",
  due_date: "2027-02-01",
  milestone: "Discovery workshop",
  reason: "Accepted proposal TEST-001",
  access_confirmed: true,
};
const act = (
  id: string,
  revision: number,
  body: object = update,
  action = "update",
  key = crypto.randomUUID(),
  actor: string = admin,
  aal = "aal2",
) =>
  asUser<Result>(
    actor,
    "select public.lead_action($1,$2,$3,$4::jsonb,$5)result",
    [action, id, revision, JSON.stringify(body), key],
    aal,
  );
async function brief(email = "buyer@example.com", kind = "brief") {
  const id = crypto.randomUUID();
  await db.query(
    "insert into northfield_private.intake_requests(id,request_key,kind,payload)values($1,$2,$3,$4::jsonb)",
    [
      id,
      crypto.randomUUID(),
      kind,
      JSON.stringify({
        name: "Test Client",
        email,
        business: "Test Business",
        service: "web",
        details: "A fictional website project",
        budget: "To discuss",
        phone: "",
        date: "2027-01-15",
        slot: "11:00",
      }),
    ],
  );
  return id;
}
async function accepted(email = "buyer@example.com") {
  const id = await brief(email);
  for (const [revision, stage] of [
    [1, "contacted"],
    [2, "qualified"],
    [3, "accepted"],
  ] as const)
    expect((await act(id, revision, { ...update, stage })).status).toBe(
      "saved",
    );
  return id;
}
let id: string, converted: Result;
test("only briefs become private leads; founders need MFA and clients cannot read or write them", async () => {
  id = await brief();
  const booking = await brief("other@example.com", "booking");
  expect(
    (
      await db.query(
        "select count(*)::int count from northfield_private.leads where id=$1",
        [booking],
      )
    ).rows[0],
  ).toEqual({ count: 0 });
  for (const [actor, aal] of [
    [buyer, "aal2"],
    [admin, "aal1"],
  ] as const) {
    expect(
      (await act(id, 1, update, "update", crypto.randomUUID(), actor, aal))
        .status,
    ).toBe("denied");
    expect(
      await asUser(actor!, "select public.lead_workspace()result", [], aal),
    ).toEqual({ status: "denied" });
  }
  expect(
    (
      await db.query(
        "select has_table_privilege('authenticated','northfield_private.leads','select') direct,has_function_privilege('anon','public.lead_action(text,uuid,integer,jsonb,uuid)','execute') anon",
      )
    ).rows[0],
  ).toEqual({ direct: false, anon: false });
});
test("stages cannot skip review; updates are version checked and retries do not duplicate history", async () => {
  expect((await act(id, 1, { ...update, stage: "qualified" })).status).toBe(
    "transition",
  );
  expect((await act(id, 1, { ...update, reason: "" })).status).toBe("invalid");
  expect(
    (await act(id, 1, { ...update, follow_up_date: "2027-02-30" })).status,
  ).toBe("invalid");
  const key = crypto.randomUUID(),
    first = await act(id, 1, update, "update", key);
  expect(first.status).toBe("saved");
  expect(await act(id, 1, update, "update", key)).toEqual(first);
  expect(
    (await act(id, 1, { ...update, notes: "Changed" }, "update", key)).status,
  ).toBe("conflict");
  expect((await act(id, 1)).status).toBe("stale");
  expect((await act(id, 2, { ...update, stage: "qualified" })).status).toBe(
    "saved",
  );
  expect((await act(id, 3, { ...update, stage: "accepted" })).status).toBe(
    "saved",
  );
  const row = (
    await db.query<{
      qualified_at: string;
      accepted_at: string;
      first_paid_at: null;
    }>(
      "select qualified_at,accepted_at,first_paid_at from northfield_private.leads where id=$1",
      [id],
    )
  ).rows[0]!;
  expect(row.qualified_at).toBeTruthy();
  expect(row.accepted_at).toBeTruthy();
  expect(row.first_paid_at).toBeNull();
  expect(
    (
      await db.query(
        "select count(*)::int count from northfield_private.lead_history where lead_id=$1",
        [id],
      )
    ).rows[0],
  ).toEqual({ count: 3 });
});
test("reviewed conversion atomically creates one client, private project and milestone without email", async () => {
  expect(
    (await act(id, 4, { ...conversion, access_confirmed: false }, "convert"))
      .status,
  ).toBe("invalid");
  const key = crypto.randomUUID();
  converted = await act(id, 4, conversion, "convert", key);
  expect(converted.status).toBe("saved");
  expect(await act(id, 4, conversion, "convert", key)).toEqual(converted);
  expect((await act(id, 5, conversion, "convert")).status).toBe("transition");
  expect(
    (
      await db.query(
        "select published,organization_id from public.space_projects where id=$1",
        [converted.project],
      )
    ).rows[0],
  ).toEqual({ published: false, organization_id: converted.organization });
  expect(
    (
      await db.query(
        "select role from public.memberships where organization_id=$1 and user_id=$2",
        [converted.organization, buyer],
      )
    ).rows[0],
  ).toEqual({ role: "owner" });
  expect(
    (
      await db.query(
        "select count(*)::int count from public.space_milestones where project_id=$1",
        [converted.project],
      )
    ).rows[0],
  ).toEqual({ count: 1 });
  expect(
    (
      await db.query(
        "select count(*)::int count from northfield_private.notification_events where project_id=$1",
        [converted.project],
      )
    ).rows[0],
  ).toEqual({ count: 0 });
});
test("conversion failures roll back all side effects; existing client roles stay unchanged", async () => {
  const next = await accepted("other@example.com"),
    before = (
      await db.query<{ count: number }>(
        "select count(*)::int count from public.organizations",
      )
    ).rows[0]!.count;
  expect(
    (await act(next, 4, { ...conversion, milestone: "x" }, "convert")).status,
  ).toBe("conflict");
  expect(
    (await db.query("select count(*)::int count from public.organizations"))
      .rows[0],
  ).toEqual({ count: before });
  expect(
    (
      await db.query(
        "select stage,revision from northfield_private.leads where id=$1",
        [next],
      )
    ).rows[0],
  ).toEqual({ stage: "accepted", revision: 4 });
  // The email already belongs to the first converted client's organisation.
  const repeat = await accepted();
  expect((await act(repeat, 4, conversion, "convert")).status).toBe("conflict");
  await db.query(
    "update public.memberships set role='member' where organization_id=$1 and user_id=$2",
    [converted.organization, buyer],
  );
  expect(
    (
      await act(
        repeat,
        4,
        { ...conversion, organization: converted.organization },
        "convert",
      )
    ).status,
  ).toBe("saved");
  expect(
    (
      await db.query(
        "select role from public.memberships where organization_id=$1 and user_id=$2",
        [converted.organization, buyer],
      )
    ).rows[0],
  ).toEqual({ role: "member" });
  await db.query(
    "update public.memberships set role='owner' where organization_id=$1 and user_id=$2",
    [converted.organization, buyer],
  );
});
test("first payment is recorded only after independent project credit verification, once", async () => {
  const billingAction = (
    actor: string,
    action: string,
    body: object,
    invoice: string | null = null,
  ) =>
    asUser<Result>(
      actor,
      "select public.billing_action($1,$2,$3,$4::jsonb,$5)result",
      [
        action,
        invoice,
        converted.organization,
        JSON.stringify(body),
        crypto.randomUUID(),
      ],
    );
  await db.query(
    "update public.space_projects set published=true where id=$1",
    [converted.project],
  );
  const revision = (
    await db.query<{ revision: number }>(
      "select revision from public.space_projects where id=$1",
      [converted.project],
    )
  ).rows[0]!.revision;
  const quote = await billingAction(admin, "offer_quote", {
    project_id: converted.project,
    revision,
    description: "Synthetic quoted work",
    terms: "Fictional local test quote, no real payment",
    amount_paise: 49900,
  });
  expect(quote.status).toBe("saved");
  const invoice = await billingAction(buyer, "accept_quote", {
    quote_id: quote.id,
    confirmed: true,
  });
  expect(invoice.status).toBe("saved");
  expect(
    (
      await billingAction(
        buyer,
        "submit",
        { reference: "TESTBANK123", confirmed: true },
        invoice.id,
      )
    ).status,
  ).toBe("saved");
  expect(
    (
      await db.query<{ first_paid_at: string | null }>(
        "select first_paid_at from northfield_private.leads where id=$1",
        [id],
      )
    ).rows[0],
  ).toEqual({ first_paid_at: null });
  const merchant = (
    await db.query<{ vpa: string }>(
      "select merchant->>'vpa' vpa from northfield_private.billing_invoices where id=$1",
      [invoice.id],
    )
  ).rows[0]!.vpa;
  const credit = {
    credit_id: "LOCALTESTCREDIT123",
    amount_paise: 49900,
    currency: "INR",
    recipient_vpa: merchant,
    credited_at: "2026-01-01",
    reason: "Independently reconciled synthetic credit",
    bank_confirmed: true,
  };
  expect(
    (
      await billingAction(
        admin,
        "verify",
        { ...credit, amount_paise: 1 },
        invoice.id,
      )
    ).status,
  ).toBe("mismatch");
  expect(
    (await billingAction(admin, "verify", credit, invoice.id)).status,
  ).toBe("saved");
  expect(
    (await billingAction(admin, "verify", credit, invoice.id)).status,
  ).toBe("saved");
  expect(
    (
      await db.query<{ first_paid_at: string | null }>(
        "select first_paid_at from northfield_private.leads where id=$1",
        [id],
      )
    ).rows[0]!.first_paid_at,
  ).toBeTruthy();
  expect(
    (
      await db.query(
        "select count(*)::int count from northfield_private.lead_history where lead_id=$1 and action='first_payment_verified'",
        [id],
      )
    ).rows[0],
  ).toEqual({ count: 1 });
});
test("local broker exposes CRM only to a verified assigned founder", async () => {
  for (const actor of [admin, buyer]) {
    const result = await db.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (
        await tx.query<{ result: { status: string } }>(
          "select public.service_local_founder($1,'lead_workspace','{}')result",
          [actor],
        )
      ).rows[0]!.result;
    });
    expect(result.status).toBe(actor === admin ? "ok" : "denied");
  }
});

import validation from "../../../manual-sql/08-lead-management-validation.sql?raw";
test("owner read-only validation SQL returns safe metadata and complete brief capture", async () => {
  const result = await db.exec(validation);
  const output = result.find((part) => part.rows.length)?.rows[0] as {
    northfield_leads_check: {
      briefs_without_metadata: number;
      nonbrief_leads: number;
      local_adapter_enabled: boolean;
      tables: unknown[];
    };
  };
  expect(output.northfield_leads_check).toMatchObject({
    briefs_without_metadata: 0,
    nonbrief_leads: 0,
    local_adapter_enabled: true,
  });
  expect(output.northfield_leads_check.tables).toHaveLength(3);
});
