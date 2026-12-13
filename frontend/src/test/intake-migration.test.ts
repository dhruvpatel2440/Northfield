// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, test } from "vitest";
import migration from "../../supabase/migrations/20261212000100_public_intake.sql?raw";

const db = new PGlite();
const call = "select public.northfield_submit_intake($1, $2, $3::jsonb, $4, $5) as result";
const payload = { email: "fictional@example.com", consent: true };

beforeAll(async () => {
  await db.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin");
  await db.exec(migration);
}, 30_000);
afterAll(() => db.close());

test("only the server role can execute intake and no browser role can see the private data", async () => {
  for (const role of ["anon", "authenticated"]) {
    const access = await db.query(`select
      has_schema_privilege($1, 'northfield_private', 'usage') as reads,
      has_function_privilege($1, 'public.northfield_submit_intake(uuid,text,jsonb,text,text)', 'execute') as writes`, [role]);
    expect(access.rows[0]).toEqual({ reads: false, writes: false });
  }
  await db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    const result = await tx.query<{ result: { status: string } }>(call, [crypto.randomUUID(), "booking", JSON.stringify(payload), "server-role", null]);
    expect(result.rows[0]?.result.status).toBe("accepted");
  });
});


test("identical retries share a reference and queue notifications exactly once", async () => {
  const key = crypto.randomUUID();
  const input = [key, "brief", JSON.stringify(payload), "idempotency", null];
  const first = await db.query<{ result: { id: string } }>(call, input);
  const retry = await db.query(call, input);
  const changed = await db.query(call, [key, "brief", "{}", "idempotency", null]);
  expect(retry.rows).toEqual(first.rows);
  expect(changed.rows[0]).toEqual({ result: { status: "conflict" } });
  const outbox = await db.query("select event from northfield_private.intake_outbox where request_id = $1 order by event", [first.rows[0]?.result.id]);
  expect(outbox.rows).toEqual([{ event: "founder_notification" }, { event: "visitor_receipt" }]);
});

test("the sixth new request in one contact window is throttled", async () => {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const result = await db.query<{ result: { status: string } }>(call, [crypto.randomUUID(), "brief", JSON.stringify(payload), "limited", null]);
    expect(result.rows[0]?.result.status).toBe(attempt > 5 ? "throttled" : "accepted");
  }
});

test("identity policies isolate organisations and keep founder assignment privileged", async () => {
  const identityMigration = await import("../../supabase/migrations/20261212000200_identity.sql?raw");
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      'select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as
      'select jsonb_build_object(''aal'', current_setting(''request.jwt.claim.aal'', true))';
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid(), auth.jwt() to authenticated;
  `);
  await db.exec(identityMigration.default);
  const userA = crypto.randomUUID(), userB = crypto.randomUUID(), orgA = crypto.randomUUID(), orgB = crypto.randomUUID();
  await db.query("insert into auth.users values ($1), ($2)", [userA, userB]);
  await db.query("insert into public.organizations(id,name) values ($1,'Studio A'), ($2,'Studio B')", [orgA, orgB]);
  await db.query("insert into public.memberships values ($1,$2,'owner'), ($3,$4,'member')", [userA, orgA, userB, orgB]);
  await db.query("insert into public.founder_admins(user_id) values ($1)", [userA]);
  await db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [userB]);
    await tx.exec("set local role authenticated");
    expect((await tx.query("select id from public.organizations")).rows).toEqual([{ id: orgB }]);
    expect((await tx.query("select user_id from public.founder_admins")).rows).toEqual([]);
    expect((await tx.query("select * from public.founder_intake()")).rows).toEqual([]);
    expect((await tx.query("select has_table_privilege('authenticated','public.memberships','INSERT') as allowed")).rows).toEqual([{ allowed: false }]);
  });
  await db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [userA]);
    await tx.exec("set local role authenticated");
    expect((await tx.query("select * from public.founder_intake()")).rows).toEqual([]);
    await tx.exec("select set_config('request.jwt.claim.aal','aal2',true)");
    expect((await tx.query("select * from public.founder_intake()")).rows.length).toBeGreaterThan(0);
  });
});

test("client delivery enforces publication, tenant scope, owner approvals, revision checks and idempotency", async () => {
  const migration = await import("../../supabase/migrations/20261213000100_client_space.sql?raw");
  await db.exec(migration.default);
  const owner = crypto.randomUUID(), member = crypto.randomUUID(), outsider = crypto.randomUUID();
  const org = crypto.randomUUID(), otherOrg = crypto.randomUUID(), project = crypto.randomUUID(), hidden = crypto.randomUUID();
  await db.query("insert into auth.users values ($1),($2),($3)", [owner, member, outsider]);
  await db.query("insert into public.organizations(id,name) values ($1,'Delivery QA'),($2,'Other QA')", [org, otherOrg]);
  await db.query("insert into public.memberships values ($1,$4,'owner'),($2,$4,'member'),($3,$5,'owner')", [owner, member, outsider, org, otherOrg]);
  await db.query("insert into public.space_projects(id,organization_id,title,status,published) values ($1,$3,'Published','review',true),($2,$3,'Private','planning',false)", [project, hidden, org]);
  await db.query("insert into public.space_updates(organization_id,project_id,body,published) values ($1,$2,'Internal note',false),($1,$2,'Shared update',true)", [org, project]);
  const invoke = async (actor: string, action: string, record: string | null, version: number | null, body: object, key = crypto.randomUUID()) => db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    await tx.exec("set local role authenticated");
    const result = await tx.query<{ result: { status: string; id: string } }>("select public.space_action($1,$2,$3,$4,$5::jsonb,$6) as result", [org, action, record, version, JSON.stringify(body), key]);
    return result.rows[0]!.result;
  });
  await db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [member]);
    await tx.exec("set local role authenticated");
    expect((await tx.query("select id from public.space_projects")).rows).toEqual([{ id: project }]);
    expect((await tx.query("select body from public.space_updates")).rows).toEqual([{ body: "Shared update" }]);
    expect((await tx.query("select has_table_privilege('authenticated','public.space_projects','UPDATE') as allowed")).rows).toEqual([{ allowed: false }]);
  });
  expect((await invoke(outsider, "feedback", project, 1, { body: "Outside tenant" })).status).toBe("denied");
  expect((await invoke(member, "approve", project, 1, {})).status).toBe("denied");
  expect((await invoke(owner, "approve", project, 2, {})).status).toBe("stale");
  expect((await invoke(owner, "approve", project, 1, {})).status).toBe("saved");
  expect((await invoke(owner, "approve", project, 1, {})).status).toBe("saved");
  expect((await db.query("select count(*)::int as count from public.space_approvals")).rows).toEqual([{ count: 1 }]);
  const key = crypto.randomUUID(), body = { title: "Support QA", body: "Please help with this fictional website." };
  const first = await invoke(member, "ticket", null, null, body, key);
  expect(await invoke(member, "ticket", null, null, body, key)).toEqual(first);
  expect((await invoke(member, "ticket", null, null, { ...body, title: "Changed" }, key)).status).toBe("conflict");
  expect((await invoke(outsider, "comment", first.id, null, { body: "Cross tenant" })).status).toBe("denied");
  await db.query("update public.space_projects set revision=2 where id=$1", [project]);
  expect((await invoke(owner, "feedback", project, 1, { body: "Stale screen" })).status).toBe("stale");
  await db.query("delete from public.memberships where user_id=$1", [member]);
  expect((await invoke(member, "ticket", null, null, body, key)).status).toBe("denied");
});
