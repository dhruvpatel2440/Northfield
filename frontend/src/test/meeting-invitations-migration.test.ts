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

import validation from "../../../manual-sql/32-meeting-invitations-validation.sql?raw";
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

    gates,

    products,

    payments,

    planCatalog,

    ordersLibrary,
    independentDesign,
    invitations,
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

test("meeting invitation migration replays and owner metadata remains private", async () => {
  const result = (
    await db.query<{
      northfield_meeting_invitations_check: Record<string, unknown>;
    }>(validation)
  ).rows[0]!.northfield_meeting_invitations_check;
  expect(result).toMatchObject({
    invitation_columns: 10,
    private_tables_rls: 3,
    direct_private_access: 0,
    private_execution: 0,
    overlap_constraint: true,
    party_constraint: true,
    project_scope_fk: true,
    booking_capture_trigger: "O",
    schedule_lock: true,
    confirmed_overlaps: 0,
    invalid_participants: 0,
    cross_org_projects: 0,
    unaccepted_confirmations: 0,
    notification_kinds: 4,
    local_adapter: true,
  });
});

type Result = { status: string; id: string; revision: number };
type Row = {
  id: string;
  status: string;
  revision: number;
  client_id: string;
  recipient_id: string;
  response_due_id: string | null;
  invitation_state: string;
  requested_start_at: string;
  requested_end_at: string;
  starts_at: string | null;
  meet_url: string | null;
  private_notes: string | null;
  shared_notes: string;
  history: unknown[];
};
const org = crypto.randomUUID(),
  otherOrg = crypto.randomUUID(),
  project = crypto.randomUUID(),
  secondAdmin = crypto.randomUUID();
const window = (day: number) => {
  const starts_at = new Date(Math.ceil(Date.now()/60000)*60000 + day * 86400000).toISOString();
  return {
    starts_at,
    ends_at: new Date(Date.parse(starts_at) + 30 * 60000).toISOString(),
  };
};
const proposal = {
  title: "Synthetic invitation",
  agenda: "Review the original project and next steps.",
  ...window(3),
  recipient: admin,
  confirmed: true,
};
const action = (
  actor: string,
  kind: string,
  body: object = {},
  id: string | null = null,
  revision: number | null = null,
  key: string = crypto.randomUUID(),
  aal = "aal2",
) =>
  asUser<Result>(
    actor,
    "select public.meeting_action($1,$2,$3,$4,$5) result",
    [kind, id, revision, body, key],
    aal,
  );
const read = (actor: string, founder = false, aal = "aal2") =>
  asUser<{
    status: string;
    rows: Row[];
    recipients: { id: string }[];
    profile: { email: string };
  }>(actor, "select public.meeting_workspace($1) result", [founder], aal);
const row = async (id: string) =>
  (
    await db.query<Row>(
      "select * from northfield_private.meetings where id=$1",
      [id],
    )
  ).rows[0]!;
const change = async (
  actor: string,
  id: string,
  kind: string,
  body: object = {},
) => action(actor, kind, body, id, (await row(id)).revision);
const schedule = (m: Row) => ({
  title: "Synthetic confirmed call",
  starts_at: m.requested_start_at,
  ends_at: m.requested_end_at,
  meet_url: "https://meet.google.com/abc-defg-hij",
});
let first: Result;

test("client invitation atomically binds real participants and intake, with one pending recipient event and repeat-safe retries", async () => {
  await db.query(
    "insert into public.organizations(id,name) values($1,'Local meeting A'),($2,'Local meeting B')",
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
  await db.query(
    "insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Shared local project',true)",
    [project, org],
  );
  await db.query(
    "insert into auth.users(id,email,email_confirmed_at) values($1,'second-founder@example.invalid',now())",
    [secondAdmin],
  );
  await db.query("insert into public.founder_admins(user_id) values($1)", [
    secondAdmin,
  ]);
  const key = crypto.randomUUID();
  first = await action(
    buyer,
    "invite_founder",
    { ...proposal, project },
    null,
    null,
    key,
  );
  expect(first.status).toBe("saved");
  expect(
    await action(
      buyer,
      "invite_founder",
      { ...proposal, project },
      null,
      null,
      key,
    ),
  ).toEqual(first);
  expect(
    (
      await action(
        buyer,
        "invite_founder",
        { ...proposal, title: "Changed payload", project },
        null,
        null,
        key,
      )
    ).status,
  ).toBe("conflict");
  expect(await row(first.id)).toMatchObject({
    client_id: buyer,
    recipient_id: admin,
    response_due_id: admin,
    invitation_state: "pending",
    status: "requested",
    meet_url: null,
  });
  expect((await read(buyer)).rows).toHaveLength(1);
  expect((await read(other)).rows).toHaveLength(0);
  expect((await read(member)).rows).toHaveLength(0);
  expect((await read(buyer)).recipients).toHaveLength(0);
  expect(
    (
      await db.query(
        "select count(*)::int n from northfield_private.notification_events where meeting_id=$1",
        [first.id],
      )
    ).rows[0],
  ).toEqual({ n: 1 });
  expect(
    (
      await db.query(
        "select count(*)::int n from northfield_private.intake_requests where request_key=$1",
        [key],
      )
    ).rows[0],
  ).toEqual({ n: 1 });
  expect((await change(buyer, first.id, "invitation_accept")).status).toBe(
    "denied",
  );
  expect((await change(other, first.id, "invitation_accept")).status).toBe(
    "missing",
  );
  expect(
    (await change(secondAdmin, first.id, "invitation_accept")).status,
  ).toBe("denied");
  expect(
    (
      await action(
        admin,
        "invitation_accept",
        {},
        first.id,
        1,
        undefined,
        "aal1",
      )
    ).status,
  ).toBe("denied");
});
test("only exact recipient acceptance allows confirmation; stale and repeated actions preserve one schedule event", async () => {
  expect(
    (await change(admin, first.id, "confirm", schedule(await row(first.id))))
      .status,
  ).toBe("acceptance_required");
  const key = crypto.randomUUID();
  const accepted = await action(
    admin,
    "invitation_accept",
    {},
    first.id,
    1,
    key,
  );
  expect(accepted.status).toBe("saved");
  expect(
    await action(admin, "invitation_accept", {}, first.id, 1, key),
  ).toEqual(accepted);
  expect(
    (await action(admin, "invitation_accept", {}, first.id, 1)).status,
  ).toBe("stale");
  expect(
    (
      await change(admin, first.id, "confirm", {
        ...schedule(await row(first.id)),
        ...window(4),
      })
    ).status,
  ).toBe("acceptance_required");
  const m = await row(first.id),
    confirmKey = crypto.randomUUID();
  const confirmed = await action(
    admin,
    "confirm",
    schedule(m),
    first.id,
    m.revision,
    confirmKey,
  );
  expect(confirmed.status).toBe("saved");
  expect(
    await action(
      admin,
      "confirm",
      schedule(m),
      first.id,
      m.revision,
      confirmKey,
    ),
  ).toEqual(confirmed);
  expect((await read(buyer)).rows[0]!.meet_url).toBe(
    "https://meet.google.com/abc-defg-hij",
  );
  expect(
    (
      await db.query(
        "select count(*)::int n from northfield_private.notification_events where meeting_id=$1 and kind='meeting_confirmation'",
        [first.id],
      )
    ).rows[0],
  ).toEqual({ n: 1 });
});
test("new participant identity survives email changes without exposing the meeting to a reused address", async () => {
  await db.query(
    "update auth.users set email='new-buyer@example.invalid' where id=$1",
    [buyer],
  );
  await db.query(
    "update auth.users set email='buyer@example.com' where id=$1",
    [other],
  );
  expect((await read(buyer)).rows.some((m) => m.id === first.id)).toBe(true);
  expect((await read(other)).rows.some((m) => m.id === first.id)).toBe(false);
  expect(
    (
      await change(admin, first.id, "notes", {
        private_notes: "PRIVATE STUDIO ONLY",
        shared_notes: "Unpublished summary",
        notes_published: false,
      })
    ).status,
  ).toBe("saved");
  let visible = (await read(buyer)).rows.find((m) => m.id === first.id)!;
  expect(visible.private_notes).toBeNull();
  expect(visible.shared_notes).toBe("");
  expect(JSON.stringify(visible)).not.toContain("PRIVATE STUDIO ONLY");
  await change(admin, first.id, "notes", {
    private_notes: "PRIVATE STUDIO ONLY",
    shared_notes: "Published summary and action items",
    notes_published: true,
  });
  visible = (await read(buyer)).rows.find((m) => m.id === first.id)!;
  expect(visible.shared_notes).toContain("Published summary");
  expect(
    JSON.stringify(
      (
        await db.query(
          "select details from northfield_private.notification_events where meeting_id=$1",
          [first.id],
        )
      ).rows,
    ),
  ).not.toContain("PRIVATE STUDIO ONLY");
});
test("two-way proposals need fresh acceptance and never move the current confirmed time before rescheduling", async () => {
  const current = await row(first.id);
  expect(
    (
      await change(buyer, first.id, "propose", {
        ...window(5),
        reason: "Client proposes a later conversation",
      })
    ).status,
  ).toBe("saved");
  let m = await row(first.id);
  expect(m.starts_at).toEqual(current.starts_at);
  expect(m.invitation_state).toBe("pending");
  expect(
    (await change(admin, first.id, "reschedule", schedule(m))).status,
  ).toBe("acceptance_required");
  await change(admin, first.id, "invitation_decline", {
    reason: "Please retain the currently confirmed time",
  });
  m = await row(first.id);
  expect(m.status).toBe("confirmed");
  expect(m.invitation_state).toBe("accepted");
  expect(m.requested_start_at).toEqual(current.starts_at);
  await change(buyer, first.id, "request_change", {
    proposed_start_at: window(6).starts_at,
    reason: "Original request-change action remains usable",
  });
  await change(admin, first.id, "invitation_accept");
  m = await row(first.id);
  expect(m.starts_at).toEqual(current.starts_at);
  expect(
    (await change(admin, first.id, "reschedule", schedule(m))).status,
  ).toBe("saved");
  expect((await row(first.id)).starts_at).toEqual(m.requested_start_at);
});
test("founder invitation uses eligible existing client/workspace, and either participant can cancel with an audit reason", async () => {
  expect(
    (
      await action(admin, "invite_client", {
        ...proposal,
        recipient: buyer,
        organization: otherOrg,
        ...window(7),
      })
    ).status,
  ).toBe("denied");
  expect(
    (
      await action(buyer, "invite_founder", {
        ...proposal,
        recipient: other,
        ...window(7),
      })
    ).status,
  ).toBe("recipient");
  const invite = await action(admin, "invite_client", {
    ...proposal,
    recipient: buyer,
    organization: org,
    project,
    ...window(7),
  });
  expect(invite.status).toBe("saved");
  expect((await change(admin, invite.id, "invitation_accept")).status).toBe(
    "denied",
  );
  expect((await change(member, invite.id, "invitation_accept")).status).toBe(
    "missing",
  );
  await change(buyer, invite.id, "invitation_accept");
  expect(
    (await change(admin, invite.id, "confirm", schedule(await row(invite.id))))
      .status,
  ).toBe("saved");
  expect(
    (
      await change(buyer, invite.id, "cancel", {
        reason: "The client cancels this confirmed meeting",
      })
    ).status,
  ).toBe("saved");
  expect(await row(invite.id)).toMatchObject({
    status: "cancelled",
    invitation_state: "cancelled",
  });
  expect(
    (await read(buyer)).rows.find((m) => m.id === invite.id)!.meet_url,
  ).toBeNull();
  const decline = await action(admin, "invite_client", {
    ...proposal,
    recipient: buyer,
    organization: org,
    ...window(8),
  });
  expect(
    (
      await change(buyer, decline.id, "invitation_decline", {
        reason: "The proposed initial invitation is declined",
      })
    ).status,
  ).toBe("saved");
  expect(await row(decline.id)).toMatchObject({
    status: "cancelled",
    invitation_state: "declined",
  });
});
test("overlap checks and a real exclusion constraint protect competing confirmations and allow adjacent intervals", async () => {
  const time = window(9);
  const a = await action(buyer, "invite_founder", { ...proposal, ...time }),
    b = await action(other, "invite_founder", { ...proposal, ...time });
  await change(admin, a.id, "invitation_accept");
  await change(admin, b.id, "invitation_accept");
  const results = await Promise.all([
    change(admin, a.id, "confirm", schedule(await row(a.id))),
    change(admin, b.id, "confirm", schedule(await row(b.id))),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual(["overlap", "saved"]);
  const failed = results[0]!.status === "overlap" ? a : b;
  const confirmed = results[0]!.status === "saved" ? a : b;
  const next = (await row(confirmed.id)).requested_end_at;
  await expect(
    db.query(
      "update northfield_private.meetings set status='confirmed',starts_at=$1,ends_at=$2,meet_url='https://meet.google.com/abc-defg-hij' where id=$3",
      [time.starts_at, time.ends_at, failed.id],
    ),
  ).rejects.toThrow(/overlap|exclusion|conflicting key/);
  expect(
    (
      await change(admin, failed.id, "propose", {
        starts_at: next,
        ends_at: new Date(Date.parse(next) + 30 * 60000).toISOString(),
        reason: "Adjacent non-overlapping interval",
      })
    ).status,
  ).toBe("saved");
  const m = await row(failed.id);
  await change(m.client_id, failed.id, "invitation_accept");
  expect(
    (await change(admin, failed.id, "confirm", schedule(await row(failed.id))))
      .status,
  ).toBe("saved");
});
test("legacy intake, email linkage, founder actions and published notes retain their existing behavior", async () => {
  const key = crypto.randomUUID();
  await db.query(
    "insert into northfield_private.intake_requests(request_key,kind,payload) values($1,'booking',$2)",
    [
      key,
      {
        name: "Legacy synthetic booker",
        email: "new-buyer@example.invalid",
        phone: "",
        date: "2027-01-01",
        slot: "11:00",
      },
    ],
  );
  const legacy = (
    await db.query<Row>(
      "select * from northfield_private.meetings where request_id=(select id from northfield_private.intake_requests where request_key=$1)",
      [key],
    )
  ).rows[0]!;
  expect(legacy.invitation_state).toBe("legacy");
  expect((await read(buyer)).rows.some((m) => m.id === legacy.id)).toBe(true);
  expect((await change(buyer, legacy.id, "cancel")).status).toBe("denied");
  expect(
    (
      await change(buyer, legacy.id, "request_change", {
        reason: "Please choose an upcoming time",
        proposed_start_at: window(12).starts_at,
      })
    ).status,
  ).toBe("saved");
  expect(
    (
      await change(admin, legacy.id, "confirm", {
        title: "Legacy confirmed",
        ...window(12),
        meet_url: "https://meet.google.com/abc-defg-hij",
      })
    ).status,
  ).toBe("saved");
  await change(admin, legacy.id, "cancel");
  expect(
    (await read(buyer)).rows.find((m) => m.id === legacy.id)!.meet_url,
  ).toBeNull();
});
test("malformed scopes, dates, short/long intervals and forged identity fail without creating intake rows", async () => {
  const before = (
    await db.query("select count(*)::int n from northfield_private.meetings")
  ).rows[0];
  for (const extra of [
    { starts_at: new Date(Date.now() - 86400000).toISOString() },
    {
      ends_at: new Date(
        Date.parse(proposal.starts_at) + 5 * 60000,
      ).toISOString(),
    },
    {
      ends_at: new Date(
        Date.parse(proposal.starts_at) + 121 * 60000,
      ).toISOString(),
    },
    { email: "forged@example.invalid" },
    { organization: otherOrg },
    { project: crypto.randomUUID() },
  ]) {
    expect(
      (await action(buyer, "invite_founder", { ...proposal, ...extra })).status,
    ).not.toBe("saved");
  }
  expect(
    (await db.query("select count(*)::int n from northfield_private.meetings"))
      .rows[0],
  ).toEqual(before);
});
test("notification eligibility, private grants and the guarded local adapter remain valid after transitions", async () => {
  const pending = await action(member, "invite_founder", {
    ...proposal,
    ...window(20),
  });
  expect(pending.status).toBe("saved");
  const entry = (
    await db.query<{ id: string }>(
      "select o.id from northfield_private.notification_outbox o join northfield_private.notification_events e on e.id=o.event_id where e.meeting_id=$1",
      [pending.id],
    )
  ).rows[0]!;
  expect(
    (
      await db.query<{ ok: boolean }>(
        "select northfield_private.notification_eligible($1) ok",
        [entry.id],
      )
    ).rows[0]!.ok,
  ).toBe(true);
  await change(admin, pending.id, "invitation_accept");
  expect(
    (
      await db.query<{ ok: boolean }>(
        "select northfield_private.notification_eligible($1) ok",
        [entry.id],
      )
    ).rows[0]!.ok,
  ).toBe(false);
  const result = (
    await db.query<{
      northfield_meeting_invitations_check: Record<string, unknown>;
    }>(validation)
  ).rows[0]!.northfield_meeting_invitations_check;
  expect(result).toMatchObject({
    confirmed_overlaps: 0,
    invalid_participants: 0,
    cross_org_projects: 0,
    unaccepted_confirmations: 0,
    private_execution: 0,
  });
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
        "select public.service_local_founder($1,'meeting_workspace','{}') result",
        [admin],
      )
    ).rows[0]!.result;
  });
  expect(local.status).toBe("ok");
});

test("completion requires elapsed start and emits one private-safe update; revoked founders cannot replay privileged responses", async () => {
  expect((await change(admin, first.id, "complete")).status).toBe("conflict");
  // Local clock-boundary fixture only: simulate the confirmed meeting having elapsed.
  await db.query(
    "update northfield_private.meetings set requested_start_at=now()-interval '2 hours',requested_end_at=now()-interval '90 minutes',starts_at=now()-interval '2 hours',ends_at=now()-interval '90 minutes' where id=$1",
    [first.id],
  );
  const m = await row(first.id),
    key = crypto.randomUUID();
  const completed = await action(
    admin,
    "complete",
    {},
    first.id,
    m.revision,
    key,
  );
  expect(completed.status).toBe("saved");
  expect(
    await action(admin, "complete", {}, first.id, m.revision, key),
  ).toEqual(completed);
  expect((await row(first.id)).status).toBe("complete");
  expect(
    (await read(buyer)).rows.find((m) => m.id === first.id)!.meet_url,
  ).toBeNull();
  const invite = await action(member, "invite_founder", {
    ...proposal,
    recipient: secondAdmin,
    ...window(22),
  });
  expect(invite.status).toBe("saved");
  const responseKey = crypto.randomUUID();
  expect(
    (
      await action(
        secondAdmin,
        "invitation_accept",
        {},
        invite.id,
        1,
        responseKey,
      )
    ).status,
  ).toBe("saved");
  await db.query("delete from public.founder_admins where user_id=$1", [
    secondAdmin,
  ]);
  expect(
    (
      await action(
        secondAdmin,
        "invitation_accept",
        {},
        invite.id,
        1,
        responseKey,
      )
    ).status,
  ).toBe("denied");
});
test("new invitation rate limits retain no orphan intake records", async () => {
  const count = Number(
    (
      await db.query<{ n: number }>(
        "select count(*)::int n from northfield_private.meetings where initiator_id=$1 and created_at>now()-interval '1 minute'",
        [member],
      )
    ).rows[0]!.n,
  );
  for (let index = count; index < 5; index++)
    expect(
      (
        await action(member, "invite_founder", {
          ...proposal,
          ...window(30 + index),
        })
      ).status,
    ).toBe("saved");
  const before = (
    await db.query(
      "select count(*)::int n from northfield_private.intake_requests",
    )
  ).rows[0];
  expect(
    (await action(member, "invite_founder", { ...proposal, ...window(40) }))
      .status,
  ).toBe("limited");
  expect(
    (
      await db.query(
        "select count(*)::int n from northfield_private.intake_requests",
      )
    ).rows[0],
  ).toEqual(before);
});
