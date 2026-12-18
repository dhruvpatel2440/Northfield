import canvaSql from "../../supabase/migrations/20261217130000_canva_portfolio.sql?raw";
import { canvaPortfolio } from "../lib/canva-portfolio";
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
    studio,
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

type Result = { status: string; revision: number };
const action = (
  actor: string,
  kind: string,
  revision: number,
  body: object,
  key = crypto.randomUUID(),
  aal = "aal2",
) =>
  asUser<Result>(
    actor,
    "select public.studio_action($1,$2,$3,$4) result",
    [kind, revision, body, key],
    aal,
  );
let sample: Record<string, unknown>;
test("portfolio public projection excludes draft work and private rights; mutation requires founder MFA and reviewed rights", async () => {
  const catalog = await db.query<{ result: Record<string, unknown>[] }>(
    "select public.studio_catalog() result",
  );
  sample = {
    ...catalog.rows[0]!.result[0]!,
    slug: "synthetic-private-case",
    title: "Synthetic new case study",
  };
  expect(sample).toBeTruthy();
  const draft = { content: sample, published: false, rights_note: "" };
  expect((await action(buyer, "portfolio", 0, draft)).status).toBe("denied");
  expect(
    (await action(admin, "portfolio", 0, draft, undefined, "aal1")).status,
  ).toBe("denied");
  expect(
    (await action(admin, "portfolio", 0, { ...draft, published: true })).status,
  ).toBe("invalid");
  expect(
    (
      await action(admin, "portfolio", 0, {
        ...draft,
        content: { ...sample, hidden_secret: "must not enter public JSON" },
      })
    ).status,
  ).toBe("invalid");
  const key = crypto.randomUUID();
  expect(await action(admin, "portfolio", 0, draft, key)).toEqual({
    status: "saved",
    revision: 1,
  });
  expect(await action(admin, "portfolio", 0, draft, key)).toEqual({
    status: "saved",
    revision: 1,
  });
  expect(
    (
      await action(
        admin,
        "portfolio",
        0,
        { ...draft, rights_note: "changed" },
        key,
      )
    ).status,
  ).toBe("conflict");
  const after = await db.query<{ result: { slug: string }[] }>(
    "select public.studio_catalog() result",
  );
  expect(after.rows[0]!.result.some((row) => row.slug === sample["slug"])).toBe(
    false,
  );
  const published = {
    ...draft,
    published: true,
    rights_note:
      "Synthetic test permission recorded solely inside local PGlite.",
  };
  expect((await action(admin, "portfolio", 1, published)).status).toBe("saved");
  const publicRows = await db.query<{
    result: { slug: string; rights_note?: string }[];
  }>("select public.studio_catalog() result");
  expect(
    publicRows.rows[0]!.result.find((row) => row.slug === sample["slug"]),
  ).not.toHaveProperty("rights_note");
  expect((await action(admin, "portfolio", 1, draft)).status).toBe("stale");
  expect((await action(admin, "portfolio", 2, draft)).status).toBe("saved");
});
test("intake settings pause new briefs server-side while preserving successful retries and independent bookings", async () => {
  const payload = {
    name: "Synthetic prospect",
    email: "prospect@example.com",
    business: "Synthetic café",
    details: "A fictional brief for testing intake configuration",
    service: "web",
    budget: "Discuss",
    phone: "0000000000",
    date: "2027-01-05",
    slot: "10:00",
  };
  const key = crypto.randomUUID();
  const store = (requestKey: string, kind = "brief") =>
    db.query<{ result: { status: string } }>(
      "select public.northfield_submit_intake($1,$2,$3,$4,null) result",
      [requestKey, kind, payload, "synthetic-contact-" + requestKey],
    );
  expect((await store(key)).rows[0]!.result.status).toBe("accepted");
  expect(
    (
      await action(admin, "settings", 1, {
        accepting_briefs: false,
        reason: "At delivery capacity for this week",
      })
    ).status,
  ).toBe("saved");
  expect((await store(crypto.randomUUID())).rows[0]!.result.status).toBe(
    "paused",
  );
  expect((await store(key)).rows[0]!.result.status).toBe("accepted");
  expect(
    (await store(crypto.randomUUID(), "booking")).rows[0]!.result.status,
  ).toBe("accepted");
  expect(
    (
      await action(admin, "settings", 1, {
        accepting_briefs: true,
        reason: "Old revision should not overwrite current policy",
      })
    ).status,
  ).toBe("stale");
});
test("aggregate analytics remain scoped and explicitly shared; private permission evidence never enters client projection", async () => {
  const org = crypto.randomUUID(),
    site = crypto.randomUUID();
  await db.query(
    "insert into public.organizations(id,name) values($1,'Synthetic metrics org')",
    [org],
  );
  await db.query(
    "insert into public.memberships(user_id,organization_id,role) values($1,$2,'owner')",
    [buyer, org],
  );
  await db.query(
    "insert into public.space_websites(id,organization_id,title,published) values($1,$2,'Synthetic measured website',true)",
    [site, org],
  );
  const body = {
    website: site,
    organization: org,
    source: "Authorised synthetic export",
    permission: "Private evidence reference kept solely for this local test",
    starts_on: "2026-01-01",
    ends_on: "2026-01-31",
    visitors: 42,
    pageviews: 81,
    published: false,
  };
  expect(
    (
      await action(admin, "analytics", 0, {
        ...body,
        organization: crypto.randomUUID(),
      })
    ).status,
  ).toBe("missing");
  expect(
    (await action(admin, "analytics", 0, { ...body, visitors: -1 })).status,
  ).toBe("invalid");
  expect((await action(admin, "analytics", 0, body)).status).toBe("saved");
  type Metrics = {
    status: string;
    rows: { measurement: { visitors: number; permission?: string } | null }[];
  };
  expect(
    await asUser(other, "select public.site_metrics($1) result", [org]),
  ).toEqual({ status: "denied" });
  let shared = await asUser<Metrics>(
    buyer,
    "select public.site_metrics($1) result",
    [org],
  );
  expect(shared.rows[0]!.measurement).toBeNull();
  expect(
    (await action(admin, "analytics", 1, { ...body, published: true })).status,
  ).toBe("saved");
  shared = await asUser<Metrics>(
    buyer,
    "select public.site_metrics($1) result",
    [org],
  );
  expect(shared.rows[0]!.measurement).toMatchObject({ visitors: 42 });
  expect(shared.rows[0]!.measurement).not.toHaveProperty("permission");
  await db.query(
    "update public.space_websites set published=false where id=$1",
    [site],
  );
  expect(
    (
      await asUser<Metrics>(buyer, "select public.site_metrics($1) result", [
        org,
      ])
    ).rows,
  ).toHaveLength(0);
  await expect(
    asUser(
      buyer,
      "select count(*) result from northfield_private.site_measurements",
    ),
  ).rejects.toThrow();
});
test("reporting uses real authoritative records and excludes demo data and secrets", async () => {
  expect(
    await asUser(buyer, "select public.studio_workspace() result"),
  ).toEqual({ status: "denied" });
  const workspace = await asUser<{
    status: string;
    reporting: {
      mrr_paise: number;
      verified_cash_30d_paise: number;
      refunds_30d_paise: number;
    };
  }>(admin, "select public.studio_workspace() result");
  expect(workspace.status).toBe("ok");
  expect(workspace.reporting).toMatchObject({
    mrr_paise: 0,
    verified_cash_30d_paise: 0,
    refunds_30d_paise: 0,
  });
});

test("replaces unchanged portfolio seeds without overwriting edited work", async () => {
  await db.exec("update northfield_private.studio_portfolio set revision=2 where slug='form-studio-inquiry-site'");
  await db.exec(canvaSql);
  await db.exec(canvaSql);
  const result = await db.query<{ result: Array<{ slug: string }> }>("select public.studio_catalog() result");
  const published = result.rows[0]!.result;
  for (const portfolio of canvaPortfolio) expect(published.filter((row) => row.slug === portfolio.slug)).toEqual([portfolio]);
  expect(published.some((row) => row.slug === "form-studio-inquiry-site")).toBe(true);
  expect(published.some((row) => row.slug === "rowan-supply-retail-catalogue")).toBe(false);
});
