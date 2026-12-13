// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, test } from "vitest";
import intake from "../../supabase/migrations/20261212000100_public_intake.sql?raw";
import identity from "../../supabase/migrations/20261212000200_identity.sql?raw";
import space from "../../supabase/migrations/20261213000100_client_space.sql?raw";
import founder from "../../supabase/migrations/20261213000200_founder_operations.sql?raw";

const db = new PGlite();
const admin = crypto.randomUUID(), client = crypto.randomUUID(), outsider = crypto.randomUUID(), unverified = crypto.randomUUID();
let org: string, otherOrg: string, project: string;
const call = "select public.founder_action($1,$2,$3,$4,$5::jsonb,$6) as result";
async function action(name: string, body: object, options: { org?: string; record?: string; revision?: number; key?: string; actor?: string; aal?: string } = {}) {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal',$2,true)", [options.actor ?? admin, options.aal ?? "aal2"]);
    await tx.exec("set local role authenticated");
    return (await tx.query<{ result: { status: string; id: string; organization: string } }>(call, [name, options.org ?? null, options.record ?? null, options.revision ?? null, JSON.stringify(body), options.key ?? crypto.randomUUID()])).rows[0]!.result;
  });
}
beforeAll(async () => {
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
    create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
    create function auth.jwt() returns jsonb language sql stable as 'select jsonb_build_object(''aal'',current_setting(''request.jwt.claim.aal'',true))';
    grant usage on schema auth to authenticated; grant execute on function auth.uid(),auth.jwt() to authenticated;`);
  for (const migration of [intake, identity, space, founder]) await db.exec(migration);
  await db.query("insert into auth.users values ($1,'founder@example.com',now()),($2,'client@example.com',now()),($3,'outsider@example.com',now()),($4,'unverified@example.com',null)", [admin, client, outsider, unverified]);
  await db.query("insert into public.founder_admins(user_id) values($1)", [admin]);
}, 30000);
afterAll(() => db.close());
test("founder assignment and MFA are required independently at the database boundary", async () => {
  expect((await action("create_organization", { name: "Blocked" }, { actor: client })).status).toBe("denied");
  expect((await action("create_organization", { name: "Blocked" }, { aal: "aal1" })).status).toBe("denied");
  const grants = await db.query("select has_function_privilege('anon','public.founder_workspace(uuid)','execute') as read,has_function_privilege('anon','public.founder_action(text,uuid,uuid,integer,jsonb,uuid)','execute') as write");
  expect(grants.rows[0]).toEqual({ read: false, write: false });
});
test("organisation retries create one workspace and audit event; changed retry conflicts", async () => {
  const key = crypto.randomUUID();
  const first = await action("create_organization", { name: "Fictional Client" }, { key });
  org = first.organization;
  expect(first.status).toBe("saved");
  expect(await action("create_organization", { name: "Fictional Client" }, { key })).toEqual(first);
  expect((await action("create_organization", { name: "Changed" }, { key })).status).toBe("conflict");
  expect((await db.query("select count(*)::int as count from northfield_private.founder_audit where request_key=$1", [key])).rows[0]).toEqual({ count: 1 });
  otherOrg = (await action("create_organization", { name: "Other Client" })).organization;
});
test("only verified existing clients gain membership, without founder access or silent role replacement", async () => {
  expect((await action("add_client", { email: "unverified@example.com", role: "owner" }, { org })).status).toBe("unverified");
  expect((await action("add_client", { email: "client@example.com", role: "owner" }, { org })).status).toBe("saved");
  expect((await action("add_client", { email: "client@example.com", role: "member" }, { org })).status).toBe("conflict");
  expect((await db.query("select count(*)::int as count from public.founder_admins where user_id=$1", [client])).rows[0]).toEqual({ count: 0 });
});
test("drafts stay private, publishing exposes only shared updates and stale revisions are rejected", async () => {
  project = (await action("create_project", { title: "Client website", scope: "Agreed scope", due_date: "" }, { org })).id;
  async function visible(table: string, actor: string) {
    return db.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
      await tx.exec("set local role authenticated");
      return (await tx.query(`select count(*)::int as count from public.${table}`)).rows[0];
    });
  }
  expect(await visible("space_projects", client)).toEqual({ count: 0 });
  expect((await action("save_project", { title: "Client website", scope: "Agreed scope", due_date: "", status: "review", published: true }, { org, record: project, revision: 1 })).status).toBe("saved");
  expect(await visible("space_projects", client)).toEqual({ count: 1 });
  expect(await visible("space_projects", outsider)).toEqual({ count: 0 });
  expect((await action("publish_update", { body: "Stale", published: true }, { org, record: project, revision: 1 })).status).toBe("stale");
  await action("publish_update", { body: "Internal note", published: false }, { org, record: project, revision: 2 });
  await action("publish_update", { body: "Ready to review", published: true }, { org, record: project, revision: 2 });
  expect(await visible("space_updates", client)).toEqual({ count: 1 });
  expect((await action("add_milestone", { title: "Wrong org", due_date: "" }, { org: otherOrg, record: project, revision: 2 })).status).toBe("missing");
});
test("milestones and support replies persist once, and cross-organisation requests fail", async () => {
  const milestone = await action("add_milestone", { title: "Launch", due_date: "" }, { org, record: project, revision: 2 });
  expect((await action("set_milestone", { completed: true }, { org, record: milestone.id })).status).toBe("saved");
  const ticket = crypto.randomUUID();
  await db.query("insert into public.space_tickets(id,organization_id,actor_id,title,body) values($1,$2,$3,'Help with launch','Please review the launch date')", [ticket, org, client]);
  const key = crypto.randomUUID(), body = { body: "We are reviewing this.", status: "in_progress" };
  expect((await action("reply_ticket", body, { org: otherOrg, record: ticket })).status).toBe("missing");
  const first = await action("reply_ticket", body, { org, record: ticket, key });
  expect(await action("reply_ticket", body, { org, record: ticket, key })).toEqual(first);
  expect((await db.query("select count(*)::int as count from public.space_ticket_comments where ticket_id=$1", [ticket])).rows[0]).toEqual({ count: 1 });
  expect((await db.query("select status from public.space_tickets where id=$1", [ticket])).rows[0]).toEqual({ status: "in_progress" });
});
test("removing founder access blocks old idempotent retries and reads", async () => {
  const key = crypto.randomUUID();
  await action("create_organization", { name: "Revoked retry" }, { key });
  await db.query("delete from public.founder_admins where user_id=$1", [admin]);
  expect((await action("create_organization", { name: "Revoked retry" }, { key })).status).toBe("denied");
  await db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal','aal2',true)", [admin]);
    await tx.exec("set local role authenticated");
    expect((await tx.query("select public.founder_workspace(null) as result")).rows[0]).toEqual({ result: { status: "denied" } });
  });
});
