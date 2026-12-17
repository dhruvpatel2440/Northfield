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

import validation from "../../../manual-sql/30-independent-design-validation.sql?raw";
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

    gates,

    products,

    payments,

    planCatalog,

    ordersLibrary,
    independentDesign,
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
  revision: number;
  project_id: string;
  invoice_id: string | null;
};
const org = crypto.randomUUID(),
  otherOrg = crypto.randomUUID(),
  shared = crypto.randomUUID();
const brief =
  "\n  Objective: café launch, 漢字 and 🙂 creative.\n" +
  "Audience, brand copy, dimensions and references.\n".repeat(1000) +
  "  End of pasted brief.\n ";
const request = {
  mode: "standalone",
  title: "Independent local design",
  brief,
  deadline: "2027-01-20",
};
const call = (
  actor: string,
  action: string,
  body: object = {},
  founder = false,
  organization: string | null = null,
  key: string = crypto.randomUUID(),
  aal = "aal2",
) =>
  asUser<Result>(
    actor,
    "select public.design_action($1,$2,$3,$4,$5) result",
    [action, organization, body, key, founder],
    aal,
  );
const workspace = (
  actor: string,
  founder = false,
  organization: string | null = null,
) =>
  asUser<{
    status: string;
    organization: string;
    projects: { id: string }[];
    rows: { id: string; brief: string; request_mode: string }[];
  }>(actor, "select public.design_workspace($1,$2) result", [
    organization,
    founder,
  ]);
const scopeBody = {
  scope: "Synthetic versioned artwork, editable source and final exports.",
  terms:
    "Synthetic rights, one included revision and separate bank reconciliation.",
  amount_paise: 0,
  revisions: 1,
  deadline: "2027-01-25",
};
let standalone: Result, existing: Result;

test("standalone creation infers primary scope, preserves long text and commits exactly one project/request/history/event", async () => {
  await db.query(
    "insert into public.organizations(id,name) values($1,'Synthetic design A'),($2,'Synthetic design B')",
    [org, otherOrg],
  );
  await db.query(
    "insert into public.memberships values($1,$4,'owner'),($2,$5,'owner'),($3,$4,'member')",
    [buyer, other, member, org, otherOrg],
  );
  await db.query(
    "insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$4),($2,$5),($3,$4)",
    [buyer, other, member, org, otherOrg],
  );
  expect((await workspace(buyer)).projects).toHaveLength(0);
  const key = crypto.randomUUID();
  standalone = await call(buyer, "request", request, false, null, key);
  expect(standalone.status).toBe("saved");
  expect(await call(buyer, "request", request, false, null, key)).toEqual(
    standalone,
  );
  expect(
    (
      await call(
        buyer,
        "request",
        { ...request, title: "Changed input" },
        false,
        null,
        key,
      )
    ).status,
  ).toBe("conflict");
  const rows = await db.query(
    "select p.project_kind,p.organization_id,p.published,d.brief from public.space_projects p join northfield_private.design_requests d on d.project_id=p.id where d.id=$1",
    [standalone.id],
  );
  expect(rows.rows[0]).toMatchObject({
    project_kind: "design",
    organization_id: org,
    published: true,
    brief,
  });
  expect(
    (
      await db.query(
        "select count(*)::int n from northfield_private.design_requests where project_id=$1",
        [standalone.project_id],
      )
    ).rows[0],
  ).toEqual({ n: 1 });
  expect(
    (
      await db.query<{n:number}>(
        "select count(*)::int n from northfield_private.design_history where request_id=$1",
        [standalone.id],
      )
    ).rows[0],
  ).toEqual({ n: 1 });
  const data = await workspace(buyer);
  expect(data.organization).toBe(org);
  expect(data.projects).toHaveLength(0);
  expect(data.rows[0]).toMatchObject({
    id: standalone.id,
    brief,
    request_mode: "standalone",
  });
  expect((await workspace(other)).rows).toHaveLength(0);
  expect((await workspace(buyer, false, otherOrg)).status).toBe("denied");
  expect((await call(buyer, "request", request, false, otherOrg)).status).toBe(
    "denied",
  );
  expect(
    (await call(admin, "request", request, true, org, undefined, "aal1"))
      .status,
  ).toBe("denied");
});

test("existing projects remain authorised/published only, with legacy mode compatibility and member request rules", async () => {
  await db.query(
    "insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Shared design project',true)",
    [shared, org],
  );
  const invalid = crypto.randomUUID();
  await db.query(
    "insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Private other project',false)",
    [invalid, otherOrg],
  );
  expect(
    (
      await call(buyer, "request", {
        ...request,
        mode: "existing",
        project: invalid,
      })
    ).status,
  ).toBe("missing");
  expect(
    (
      await call(buyer, "request", {
        ...request,
        mode: "existing",
        project: standalone.project_id,
      })
    ).status,
  ).toBe("missing");
  expect(
    (await call(buyer, "request", { ...request, project: shared })).status,
  ).toBe("invalid");
  const legacyBody = { title:request.title,brief:request.brief,deadline:request.deadline };
  existing = await call(buyer, "request", {
    ...legacyBody,
    title: "Existing local design",
    project: shared,
  });
  expect(existing.status).toBe("saved");
  expect((await workspace(buyer)).projects).toEqual([
    expect.objectContaining({ id: shared }),
  ]);
  const memberRequest = await call(member, "request", {
    ...request,
    title: "Member requested design",
  });
  expect(memberRequest.status).toBe("saved");
  expect(
    (
      await call(member, "accept", {
        id: memberRequest.id,
        revision: 1,
        confirmed: true,
      })
    ).status,
  ).toBe("denied");
  const keys = (
    await db.query<{input:{body:Record<string,unknown>}}>(
      "select input from northfield_private.design_operations where result->>'id'=$1",
      [existing.id],
    )
  ).rows[0]!.input as { body: Record<string, unknown> };
  expect(keys.body).not.toHaveProperty("mode");
});

test("invalid/oversized briefs do not create containers; write failure rolls back the project as well", async () => {
  const count = async () =>
    Number(
      (
        await db.query<{ n: number }>(
          "select count(*)::int n from public.space_projects",
        )
      ).rows[0]!.n,
    );
  const before = await count();
  for (const extra of [
    { brief: "x".repeat(100001) },
    { brief: " ".repeat(100) },
    { deadline: "2027-02-30" },
    { title: true },
    { mode: "unsupported" },
  ])
    expect(
      (await call(buyer, "request", { ...request, ...extra })).status,
    ).toBe("invalid");
  expect(await count()).toBe(before);
  await db.exec(
    "create function northfield_private.synthetic_fail_design_insert() returns trigger language plpgsql as $$begin raise exception 'Synthetic write failure';end$$;create trigger synthetic_fail_design_insert before insert on northfield_private.design_requests for each row execute function northfield_private.synthetic_fail_design_insert()",
  );
  try {
    await expect(call(member, "request", request)).rejects.toThrow(
      /Synthetic write failure/,
    );
  } finally {
    await db.exec(
      "drop trigger synthetic_fail_design_insert on northfield_private.design_requests;drop function northfield_private.synthetic_fail_design_insert()",
    );
  }
  expect(await count()).toBe(before);
});

async function file(project: string, published = true, organization = org) {
  const id = crypto.randomUUID();
  await db.query(
    "insert into northfield_private.project_files(id,organization_id,project_id,actor_id,request_key,input,name,mime,size,sha256,kind,path,revision,state,published) values($1,$2,$3,$4,$5,'{}','local-draft.png','image/png',8,repeat('a',64),'deliverable',$6,1,'ready',$7)",
    [
      id,
      organization,
      project,
      admin,
      crypto.randomUUID(),
      "synthetic/" + id,
      published,
    ],
  );
  return id;
}
async function complete(current: Result, project: string, paid: boolean) {
  current = await call(
    admin,
    "quote",
    {
      id: current.id,
      revision: current.revision,
      ...scopeBody,
      amount_paise: paid ? 12300 : 0,
    },
    true,
    org,
  );
  expect(current.status).toBe("saved");
  expect(
    (
      await call(member, "accept", {
        id: current.id,
        revision: current.revision,
        confirmed: true,
      })
    ).status,
  ).toBe("denied");
  current = await call(buyer, "accept", {
    id: current.id,
    revision: current.revision,
    confirmed: true,
  });
  expect(current.status).toBe("saved");
  if (paid) {
    expect(current.invoice_id).toBeTruthy();
    expect(
      (
        await call(
          admin,
          "start",
          { id: current.id, revision: current.revision },
          true,
          org,
        )
      ).status,
    ).toBe("payment");
    expect(
      (
        await call(
          admin,
          "deliver",
          {
            id: current.id,
            revision: current.revision,
            file: crypto.randomUUID(),
            body: "Cannot deliver unpaid",
          },
          true,
          org,
        )
      ).status,
    ).toBe("transition");
    const invoice = current.invoice_id!;
    const credit = {
      credit_id: "LOCALDESIGN" + invoice.replaceAll("-", "").slice(0, 12),
      amount_paise: 12300,
      currency: "INR",
      recipient_vpa: "dhruvkhirsariya590@oksbi",
      credited_at: "2026-01-01",
      bank_confirmed: true,
      late_confirmed: false,
      reason: "Synthetic local independent bank reconciliation",
    };
    expect(
      (
        await asUser<Result>(
          buyer,
          "select public.billing_action('submit',$1,null,$2,$3) result",
          [
            invoice,
            {
              reference:
                "LOCALDESIGNUTR" + invoice.replaceAll("-", "").slice(0, 8),
              confirmed: true,
            },
            crypto.randomUUID(),
          ],
        )
      ).status,
    ).toBe("saved");
    const args = ["verify", invoice, credit, crypto.randomUUID()];
    expect(
      (
        await asUser<Result>(
          admin,
          "select public.billing_action($1,$2,null,$3,$4) result",
          args,
        )
      ).status,
    ).toBe("saved");
    expect(
      (
        await asUser<Result>(
          admin,
          "select public.billing_action($1,$2,null,$3,$4) result",
          args,
        )
      ).status,
    ).toBe("saved");
    current = await call(
      admin,
      "start",
      { id: current.id, revision: current.revision },
      true,
      org,
    );
    expect(current.status).toBe("saved");
  }
  const draft = await file(project),
    privateFile = await file(project, false);
  expect(
    (
      await call(
        admin,
        "draft",
        {
          id: current.id,
          revision: current.revision,
          file: privateFile,
          body: "Private file cannot be a review",
        },
        true,
        org,
      )
    ).status,
  ).toBe("missing");
  expect(
    (
      await call(
        admin,
        "draft",
        {
          id: current.id,
          revision: current.revision,
          file: await file(project === shared ? standalone.project_id : shared),
          body: "Wrong project file cannot be a review",
        },
        true,
        org,
      )
    ).status,
  ).toBe("missing");
  current = await call(
    admin,
    "draft",
    {
      id: current.id,
      revision: current.revision,
      file: draft,
      body: "Initial shared design draft",
    },
    true,
    org,
  );
  expect(current.status).toBe("saved");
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
  expect(
    (
      await call(other, "approve", {
        id: current.id,
        revision: current.revision,
        version: 1,
        confirmed: true,
      })
    ).status,
  ).toBe("missing");
  const feedback = {
      id: current.id,
      revision: current.revision,
      version: 1,
      body: "Please enlarge the primary heading",
    },
    key = crypto.randomUUID();
  current = await call(buyer, "revise", feedback, false, null, key);
  expect(current.status).toBe("saved");
  expect(await call(buyer, "revise", feedback, false, null, key)).toEqual(
    current,
  );
  current = await call(
    admin,
    "draft",
    {
      id: current.id,
      revision: current.revision,
      file: draft,
      body: "Heading updated in new design version",
    },
    true,
    org,
  );
  expect(current.status).toBe("saved");
  expect(
    (
      await call(buyer, "revise", {
        id: current.id,
        revision: current.revision,
        version: 2,
        body: "Another round beyond the allowance",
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
  await expect(
    db.query(
      "update northfield_private.project_files set published=false where id=$1",
      [draft],
    ),
  ).rejects.toThrow(/design version history/);
  current = await call(
    admin,
    "deliver",
    {
      id: current.id,
      revision: current.revision,
      file: draft,
      body: "Approved final artwork and agreed source",
    },
    true,
    org,
  );
  expect(current.status).toBe("saved");
  current = await call(
    admin,
    "close",
    { id: current.id, revision: current.revision },
    true,
    org,
  );
  expect(current.status).toBe("saved");
  return current;
}
test("standalone and existing requests both complete the zero-price review/revision/delivery path", async () => {
  await complete(standalone, standalone.project_id, false);
  await complete(existing, shared, false);
});
test("both paths retain paid verification gates, exact scope/versions and financial deduplication", async () => {
  for (const mode of ["existing", "standalone"]) {
    const saved = await call(buyer, "request", {
      ...request,
      mode,
      ...(mode === "existing" ? { project: shared } : {}),
    });
    expect(saved.status).toBe("saved");
    await complete(saved, saved.project_id, true);
  }
});
test("rate limits do not orphan projects; grants, notifications, local adapter and owner validation remain compatible", async () => {
  for (let index = 0; index < 5; index++)
    expect(
      (
        await call(other, "request", {
          ...request,
          title: "Rate-limited local request " + index,
        })
      ).status,
    ).toBe("saved");
  const before = (
    await db.query(
      "select count(*)::int n from public.space_projects where project_kind='design'",
    )
  ).rows[0];
  expect((await call(other, "request", request)).status).toBe("limited");
  expect(
    (
      await db.query(
        "select count(*)::int n from public.space_projects where project_kind='design'",
      )
    ).rows[0],
  ).toEqual(before);
  const data = (
    await db.query<{
      northfield_independent_design_check: Record<string, unknown>;
    }>(validation)
  ).rows[0]!.northfield_independent_design_check;
  expect(data).toMatchObject({
    project_kind_column: true,
    request_mode_column: true,
    standalone_unique_index: true,
    project_scope_fk: true,
    private_tables_rls: 3,
    direct_private_access: 0,
    anonymous_action: false,
    authenticated_action: true,
    anonymous_workspace: false,
    authenticated_workspace: true,
    preserved_boundary_execution: 0,
    cross_org_requests: 0,
    invalid_standalone_projects: 0,
    orphan_design_projects: 0,
    invalid_briefs: 0,
    file_history_trigger: "O",
    notification_kinds: 2,
    local_adapter: true,
  });
  expect(String(data["brief_constraint"])).toContain("100000");
  expect(
    (
      await db.query<{n:number}>(
        "select count(*)::int n from northfield_private.notification_events where kind in ('design_client','design_founder')",
      )
    ).rows[0]!.n,
  ).toBe(
    (
      await db.query<{n:number}>(
        "select count(*)::int n from northfield_private.design_history",
      )
    ).rows[0]!.n,
  );
  expect(
    (
      await db.query(
        "select count(*)::int n from (select event_id,recipient_id from northfield_private.notification_outbox group by event_id,recipient_id having count(*)>1) d",
      )
    ).rows[0],
  ).toEqual({ n: 0 });
  const local = await db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    return (
      await tx.query<{ result: { status: string } }>(
        "select public.service_local_founder($1,'design_workspace',$2) result",
        [admin, { p_org: org }],
      )
    ).rows[0]!.result;
  });
  expect(local.status).toBe("ok");
});
