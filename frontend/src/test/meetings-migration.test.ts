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
const db = new PGlite();
const admin = crypto.randomUUID(), buyer = crypto.randomUUID(), other = crypto.randomUUID(), member = crypto.randomUUID();

async function asUser<T>(actor: string, sql: string, params: unknown[] = [], aal = "aal2") {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal',$2,true)", [actor, aal]);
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
  for (const migration of [intake, identity, space, founder, billing, indexes, localFounder, management, reviews, projectFiles, notifications, notificationFairness, meetings]) await db.exec(migration);
  await db.query("insert into auth.users values($1,'founder@example.com',now()),($2,'buyer@example.com',now()),($3,'other@example.com',now()),($4,'member@example.com',now())", [admin, buyer, other, member]);
  await db.query("insert into public.founder_admins(user_id) values($1)", [admin]);
}, 120000);
afterAll(() => db.close());

const schedule = (day = 1) => { const start = new Date(Date.now() + day * 86400000); return { title: "Synthetic call", starts_at: start.toISOString(), ends_at: new Date(+start + 1800000).toISOString(), meet_url: "https://meet.google.com/abc-defg-hij" }; };
async function book(email = "buyer@example.com") {
 const id = crypto.randomUUID();
 await db.query("insert into northfield_private.intake_requests(id,request_key,kind,payload) values($1,$2,'booking',$3::jsonb)", [id, crypto.randomUUID(), JSON.stringify({ name: "Test client", email, phone: "", date: "2027-01-05", slot: "11:00" })]);
 return (await db.query<{id:string}>("select id from northfield_private.meetings where request_id=$1",[id])).rows[0]!.id;
}
async function read(actor: string, founder = false, aal = "aal2") { return await asUser<{status:string;rows:Record<string,unknown>[]}>(actor,"select public.meeting_workspace($1) result",[founder],aal); }
async function change(actor:string,id:string,action:string,revision:number,body:object={},key=crypto.randomUUID(),aal="aal2") { return (await asUser<{status:string;revision:number}>(actor,"select public.meeting_action($1,$2,$3,$4::jsonb,$5) result",[action,id,revision,JSON.stringify(body),key],aal)); }
test("private booking, founder MFA, idempotency, conflict checks and participant-only links", async () => {
 const id=await book(), payload=schedule(), key=crypto.randomUUID();
 expect((await read(other)).rows).toHaveLength(0);
 expect((await read(buyer,true)).status).toBe("denied");
 expect((await change(admin,id,"confirm",1,payload,key,"aal1")).status).toBe("denied");
 expect((await change(buyer,id,"confirm",1,payload)).status).toBe("denied");
 const saved=await change(admin,id,"confirm",1,payload,key); expect(saved.status).toBe("saved");
 expect(await change(admin,id,"confirm",1,payload,key)).toEqual(saved);
 expect((await change(admin,id,"confirm",1,schedule(2),key)).status).toBe("conflict");
 const row=(await read(buyer)).rows[0]!; expect(row["meet_url"]).toBe(payload.meet_url); expect(row["private_notes"]).toBeNull();
 expect((await change(other,id,"request_change",2,{reason:"Another time",proposed_start_at:schedule(2).starts_at})).status).toBe("missing");
 const second=await book("other@example.com"); expect((await change(admin,second,"confirm",1,payload)).status).toBe("overlap");
 expect((await change(admin,id,"reschedule",1,schedule(2))).status).toBe("stale");
 expect((await change(admin,id,"reschedule",2,{...schedule(2),meet_url:"https://attacker.test"})).status).toBe("invalid");
 expect((await change(admin,id,"complete",2)).status).toBe("conflict");
});
test("notes stay private until explicitly published, change requests do not move meetings, stale emails cancel", async () => {
 const id=await book(), payload=schedule(3); await change(admin,id,"confirm",1,payload);
 await change(admin,id,"notes",2,{private_notes:"Secret studio note",shared_notes:"Summary draft",notes_published:false});
 let row=(await read(buyer)).rows.find(r=>r["id"]===id)!; expect(row["private_notes"]).toBeNull(); expect(row["shared_notes"]).toBe("");
 expect((await change(buyer,id,"request_change",3,{reason:"Please move it",proposed_start_at:schedule(4).starts_at})).status).toBe("saved");
 row=(await read(buyer)).rows.find(r=>r["id"]===id)!; expect(Date.parse(String(row["starts_at"]))).toBe(Date.parse(payload.starts_at));
 await change(admin,id,"reschedule",4,schedule(4));
 const eligible=await db.query<{kind:string;eligible:boolean}>("select e.kind,northfield_private.notification_eligible(o.id) eligible from northfield_private.notification_events e join northfield_private.notification_outbox o on o.event_id=e.id where e.meeting_id=$1",[id]);
 expect(eligible.rows.find(r=>r.kind==='meeting_confirmation')?.eligible).toBe(false); expect(eligible.rows.find(r=>r.kind==='meeting_rescheduled')?.eligible).toBe(true);
 await change(admin,id,"notes",5,{private_notes:"Secret studio note",shared_notes:"Agreed actions",notes_published:true});
 row=(await read(buyer)).rows.find(r=>r["id"]===id)!; expect(row["shared_notes"]).toBe("Agreed actions"); expect(row["private_notes"]).toBeNull();
 await change(admin,id,"cancel",6); row=(await read(buyer)).rows.find(r=>r["id"]===id)!; expect(row["meet_url"]).toBeNull(); expect(row["status"]).toBe("cancelled");
 const grants=await db.query("select has_function_privilege('anon','public.meeting_workspace(boolean)','execute') readable,has_table_privilege('authenticated','northfield_private.meetings','select') direct"); expect(grants.rows[0]).toEqual({readable:false,direct:false});
});

test("service claims include meeting details and local broker accepts only verified founders", async () => {
 const id=await book("prospect@example.com"); await change(admin,id,"confirm",1,schedule(7));
 const claimed=await db.transaction(async tx=>{ await tx.exec("set local role service_role"); return (await tx.query<{result:{rows:Record<string,unknown>[]}}>("select public.notification_service('claim',$1::jsonb) result",[JSON.stringify({origin:"http://127.0.0.1:4173",allowed:["prospect@example.com"],daily_limit:100})])).rows[0]!.result; });
 expect(claimed.rows).toHaveLength(1); expect(claimed.rows[0]!["kind"]).toBe("meeting_confirmation"); expect(claimed.rows[0]!["meeting"]).toMatchObject({meet_url:"https://meet.google.com/abc-defg-hij"});
 const result=await db.transaction(async tx=>{ await tx.exec("set local role service_role"); return (await tx.query<{result:{status:string}}>("select public.service_local_founder($1,'meeting_workspace','{}') result",[admin])).rows[0]!.result; }); expect(result.status).toBe("ok");
});

