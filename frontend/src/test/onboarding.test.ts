// @vitest-environment node
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import migration from "../../supabase/migrations/20261216060000_identity_onboarding.sql?raw";
import { profileSchema } from "../lib/profile-contract";
import { safeAuthDestination } from "../lib/auth-destination";

const db = new PGlite();
const user = crypto.randomUUID();
async function resolve() {
  return (await db.query<{ result: { status: string; organization: string } }>("select public.account_workspace() result")).rows[0]!.result;
}
beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema northfield_private;
    create table auth.users(id uuid primary key,email_confirmed_at timestamptz,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql as 'select nullif(current_setting(''test.actor'',true),'''')::uuid';
    create table public.organizations(id uuid primary key default gen_random_uuid(),name text);
    create table public.memberships(user_id uuid,organization_id uuid,role text,primary key(user_id,organization_id));
    create table public.founder_admins(user_id uuid);
  `);
  await db.exec(migration);
}, 30000);
afterAll(() => db.close());
it("validates and normalizes mandatory business and contact details", () => {
  const valid = { full_name: " Client ", business_name: " Studio ", phone: "+91 (98765) 43210" };
  expect(profileSchema.parse(valid)).toMatchObject({ full_name: "Client", business_name: "Studio", phone: "+919876543210" });
  for (const value of [{ ...valid, business_name: " " }, { ...valid, phone: "" }, { ...valid, phone: "abc1234567" }, { ...valid, business_name: "x".repeat(101) }]) {
    expect(profileSchema.safeParse(value).success).toBe(false);
  }
});
it("allows only intended public action destinations", () => {
  for (const value of ["https://evil.test", "//evil.test", "/start?token=private", "/console", "/\\evil.test"]) expect(safeAuthDestination(value)).toBeNull();
  expect(safeAuthDestination("/book")).toBe("/book");
  expect(safeAuthDestination("/cart")).toBe("/cart");
});
it("denies guests and unverified users then provisions one workspace across retries", async () => {
  expect((await resolve()).status).toBe("denied");
  await db.query("insert into auth.users values($1,null,$2)", [user, { full_name: "Client", business_name: "Other tenant name", phone: "+919876543210" }]);
  await db.query("select set_config('test.actor',$1,false)", [user]);
  expect((await resolve()).status).toBe("denied");
  await db.query("update auth.users set email_confirmed_at=now() where id=$1", [user]);
  const results = await Promise.all([resolve(), resolve(), resolve()]);
  expect(new Set(results.map(result => result.organization)).size).toBe(1);
  expect((await db.query("select count(*)::int n from public.organizations")).rows[0]).toEqual({ n: 1 });
  expect((await db.query("select role from public.memberships where user_id=$1", [user])).rows[0]).toEqual({ role: "owner" });
});
it("reuses a member role and leaves ambiguous memberships for operator assignment", async () => {
  const member = crypto.randomUUID(), a = crypto.randomUUID(), b = crypto.randomUUID();
  await db.query("insert into auth.users values($1,now(),'{}')", [member]);
  await db.query("insert into public.organizations values($1,'Existing'),($2,'Another')", [a,b]);
  await db.query("insert into public.memberships values($1,$2,'member')", [member,a]);
  await db.query("select set_config('test.actor',$1,false)", [member]);
  expect((await resolve()).organization).toBe(a);
  expect((await db.query("select role from public.memberships where user_id=$1", [member])).rows[0]).toEqual({ role: "member" });
  await db.query("delete from northfield_private.account_workspaces where user_id=$1", [member]);
  await db.query("insert into public.memberships values($1,$2,'member')", [member,b]);
  expect((await resolve()).status).toBe("assignment_required");
});
it("consumes recovery grants once and denies anonymous execution", async () => {
  const nonce = crypto.randomUUID();
  expect((await db.query("select public.consume_recovery($1) used", [nonce])).rows[0]).toEqual({ used: true });
  expect((await db.query("select public.consume_recovery($1) used", [nonce])).rows[0]).toEqual({ used: false });
  expect((await db.query("select has_function_privilege('anon','public.account_workspace()','execute') allowed")).rows[0]).toEqual({ allowed: false });
});
