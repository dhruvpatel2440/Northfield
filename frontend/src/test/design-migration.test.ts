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
    design,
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
  invoice_id: string | null;
};
const org = crypto.randomUUID(),
  project = crypto.randomUUID();
async function call(
  actor: string,
  action: string,
  body: object,
  founder = false,
  key = crypto.randomUUID(),
  organization = org,
  aal = "aal2",
) {
  return asUser<Result>(
    actor,
    "select public.design_action($1,$2,$3,$4,$5) result",
    [action, organization, body, key, founder],
    aal,
  );
}
const scope = {
  scope: "Three café posters, 1080x1080, original copy and image layout.",
  terms:
    "Original artwork rights transfer on delivery; PNG and editable ZIP included. Cancellation is reconciled separately.",
  amount_paise: 0,
  revisions: 1,
  deadline: "2027-01-10",
};
let current: Result;
test("design requests require verified membership, published project, founder MFA and owner scope acceptance", async () => {
  await db.query(
    "insert into public.organizations(id,name) values($1,'Synthetic design org')",
    [org],
  );
  await db.query(
    "insert into public.memberships(organization_id,user_id,role) values($1,$2,'owner'),($1,$3,'member')",
    [org, buyer, member],
  );
  await db.query(
    "insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Synthetic café',true)",
    [project, org],
  );
  const brief = {
    project,
    title: "Café launch",
    brief: "Design a launch campaign for a synthetic café; three social posts.",
    deadline: "2027-01-01",
  };
  expect((await call(other, "request", brief)).status).toBe("denied");
  const key = crypto.randomUUID();
  current = await call(buyer, "request", brief, false, key);
  expect(current.status).toBe("saved");
  expect(await call(buyer, "request", brief, false, key)).toEqual(current);
  expect(
    (await call(buyer, "request", { ...brief, title: "Changed" }, false, key))
      .status,
  ).toBe("conflict");
  expect(
    (
      await call(
        admin,
        "quote",
        { id: current.id, revision: current.revision, ...scope },
        true,
        undefined,
        org,
        "aal1",
      )
    ).status,
  ).toBe("denied");
  current = await call(
    admin,
    "quote",
    { id: current.id, revision: current.revision, ...scope },
    true,
  );
  expect(current.status).toBe("saved");
  expect(
    await asUser(
      member,
      "select public.design_action('quote',$1,$2,$3,null) result",
      [
        org,
        { id: current.id, revision: current.revision, ...scope },
        crypto.randomUUID(),
      ],
    ),
  ).toEqual({ status: "denied" });
  expect(
    (
      await call(member, "accept", {
        id: current.id,
        revision: current.revision,
        confirmed: true,
      })
    ).status,
  ).toBe("denied");
  expect(
    (
      await call(
        admin,
        "accept",
        { id: current.id, revision: current.revision, confirmed: true },
        true,
      )
    ).status,
  ).toBe("denied");
  current = await call(buyer, "accept", {
    id: current.id,
    revision: current.revision,
    confirmed: true,
  });
  expect(current.status).toBe("saved");
  expect(current.invoice_id).toBeNull();
  const state = await db.query<{ status: string }>(
    "select status from northfield_private.design_requests where id=$1",
    [current.id],
  );
  expect(state.rows[0]!.status).toBe("in_progress");
});
let file: string;
test("shared design drafts are bound to immutable files and approvals reject stale versions and tenants", async () => {
  file = crypto.randomUUID();
  await db.query(
    `insert into northfield_private.project_files(id,organization_id,project_id,actor_id,request_key,input,name,mime,size,sha256,kind,path,revision,state,published)
    values($1,$2,$3,$4,$5,'{}','draft.png','image/png',100,repeat('a',64),'deliverable',$6,1,'ready',true)`,
    [file, org, project, admin, crypto.randomUUID(), "synthetic/" + file],
  );
  current = await call(
    admin,
    "draft",
    {
      id: current.id,
      revision: current.revision,
      file,
      body: "First draft for owner review",
    },
    true,
  );
  expect(current.status).toBe("saved");
  expect(
    (
      await call(other, "approve", {
        id: current.id,
        revision: current.revision,
        version: 1,
        confirmed: true,
      })
    ).status,
  ).toBe("denied");
  expect(
    (
      await call(buyer, "approve", {
        id: current.id,
        revision: current.revision,
        version: 99,
        confirmed: true,
      })
    ).status,
  ).toBe("stale");
  await expect(
    db.query(
      "update northfield_private.project_files set published=false where id=$1",
      [file],
    ),
  ).rejects.toThrow(/design version history/);
  const key = crypto.randomUUID(),
    previous = current.revision;
  current = await call(
    buyer,
    "revise",
    {
      id: current.id,
      revision: previous,
      version: 1,
      body: "Please increase the heading size",
    },
    false,
    key,
  );
  expect(current.status).toBe("saved");
  expect(
    await call(
      buyer,
      "revise",
      {
        id: current.id,
        revision: previous,
        version: 1,
        body: "Please increase the heading size",
      },
      false,
      key,
    ),
  ).toEqual(current);
  current = await call(
    admin,
    "draft",
    {
      id: current.id,
      revision: current.revision,
      file,
      body: "Updated heading for second review",
    },
    true,
  );
  expect(
    (
      await call(buyer, "revise", {
        id: current.id,
        revision: current.revision,
        version: 2,
        body: "One more round after the allowance",
      })
    ).status,
  ).toBe("allowance");
  current = await call(buyer, "approve", {
    id: current.id,
    revision: current.revision,
    version: 2,
    confirmed: true,
  });
  expect(current.status).toBe("saved");
  current = await call(
    admin,
    "deliver",
    {
      id: current.id,
      revision: current.revision,
      file,
      body: "Approved final artwork and source files",
    },
    true,
  );
  expect(current.status).toBe("saved");
  current = await call(
    admin,
    "close",
    { id: current.id, revision: current.revision },
    true,
  );
  expect(current.status).toBe("saved");
  expect(
    (
      await call(
        admin,
        "quote",
        { id: current.id, revision: current.revision, ...scope },
        true,
      )
    ).status,
  ).toBe("transition");
});
test("paid scope acceptance creates one authoritative invoice and work waits for actual reconciliation", async () => {
  let paid = await call(buyer, "request", {
    project,
    title: "Paid campaign",
    brief: "A new campaign with a separately quoted payment requirement.",
    deadline: "2027-02-01",
  });
  paid = await call(
    admin,
    "quote",
    { id: paid.id, revision: paid.revision, ...scope, amount_paise: 9900 },
    true,
  );
  const key = crypto.randomUUID(),
    revision = paid.revision;
  const accepted = await call(
    buyer,
    "accept",
    { id: paid.id, revision, confirmed: true },
    false,
    key,
  );
  expect(accepted.status).toBe("saved");
  expect(accepted.invoice_id).toBeTruthy();
  expect(
    await call(
      buyer,
      "accept",
      { id: paid.id, revision, confirmed: true },
      false,
      key,
    ),
  ).toEqual(accepted);
  expect(
    (
      await call(
        admin,
        "start",
        { id: paid.id, revision: accepted.revision },
        true,
      )
    ).status,
  ).toBe("payment");
  const invoices = await db.query<{ amount_paise: number }>(
    "select amount_paise from northfield_private.billing_invoices where id=$1",
    [accepted.invoice_id],
  );
  expect(invoices.rows).toEqual([{ amount_paise: 9900 }]);
  const count = await db.query<{ count: number }>(
    "select count(*)::int count from northfield_private.billing_quotes where project_id=$1",
    [project],
  );
  expect(count.rows[0]!.count).toBe(1);
  const billingAction = (actor: string, kind: string, body: object) => asUser<{ status: string }>(actor, "select public.billing_action($1,$2,$3,$4,$5) result", [kind, accepted.invoice_id, org, body, crypto.randomUUID()]);
  expect((await billingAction(buyer, "submit", { reference: "SYNTHETICDESIGN123", confirmed: true })).status).toBe("saved");
  expect((await call(admin, "start", { id: paid.id, revision: accepted.revision }, true)).status).toBe("payment");
  const merchant = await db.query<{ vpa: string }>("select vpa from northfield_private.billing_merchant where singleton=true");
  expect((await billingAction(admin, "verify", { credit_id: "SYNTHETICDESIGNCREDIT123", amount_paise: 9900, currency: "INR", recipient_vpa: merchant.rows[0]!.vpa, credited_at: new Date().toISOString().slice(0,10), bank_confirmed: true, late_confirmed: false, reason: "Synthetic independent credit in local PGlite only" })).status).toBe("saved");
  expect((await call(admin, "start", { id: paid.id, revision: accepted.revision }, true)).status).toBe("saved");
  // A failed acceptance rolls back its quote and all effects, rather than leaving an orphan invoice.
  await db.exec(
    "update northfield_private.billing_merchant set enabled=false where singleton=true",
  );
  let failed = await call(buyer, "request", {
    project,
    title: "Unavailable billing",
    brief: "A paid request when the merchant configuration is disabled.",
    deadline: "2027-02-01",
  });
  failed = await call(
    admin,
    "quote",
    { id: failed.id, revision: failed.revision, ...scope, amount_paise: 5000 },
    true,
  );
  expect(
    (
      await call(buyer, "accept", {
        id: failed.id,
        revision: failed.revision,
        confirmed: true,
      })
    ).status,
  ).toBe("payment");
  expect(
    (
      await db.query<{ count: number }>(
        "select count(*)::int count from northfield_private.billing_quotes where project_id=$1",
        [project],
      )
    ).rows[0]!.count,
  ).toBe(1);
});
test("private records, scoped workspaces and transactional notification recipients retain isolation", async () => {
  expect(
    await asUser(other, "select public.design_workspace($1,false) result", [
      org,
    ]),
  ).toEqual({ status: "denied" });
  await expect(
    asUser(
      buyer,
      "select count(*) result from northfield_private.design_requests",
    ),
  ).rejects.toThrow();
  const workspace = await asUser<{
    status: string;
    rows: { history: { file_id: string }[] }[];
  }>(buyer, "select public.design_workspace($1,false) result", [org]);
  expect(workspace.status).toBe("ok");
  expect(workspace.rows).toHaveLength(3);
  const outbox = await db.query<{ email: string; kind: string }>(
    "select o.recipient_email email,e.kind from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id where e.kind like 'design_%'",
  );
  expect(outbox.rows.length).toBeGreaterThan(0);
  expect(
    outbox.rows.every((row) =>
      row.kind === "design_founder"
        ? row.email === "founder@example.com"
        : ["buyer@example.com", "member@example.com"].includes(row.email),
    ),
  ).toBe(true);
  await db.query(
    "delete from public.memberships where user_id=$1 and organization_id=$2",
    [member, org],
  );
  const eligible = await db.query<{ ok: boolean }>(
    "select northfield_private.notification_eligible(o.id) ok from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id where o.recipient_id=$1 and e.kind='design_client'",
    [member],
  );
  expect(eligible.rows.every((row) => !row.ok)).toBe(true);
  expect(
    await asUser(
      admin,
      "select public.design_workspace($1,true) result",
      [org],
      "aal1",
    ),
  ).toEqual({ status: "denied" });
});
