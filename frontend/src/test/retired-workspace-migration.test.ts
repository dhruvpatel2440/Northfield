// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, test } from "vitest";
import cleanup from "../../supabase/migrations/20261218010000_retire_workspace_pages.sql?raw";
const db = new PGlite();
const founder=crypto.randomUUID(),buyer=crypto.randomUUID(),org=crypto.randomUUID(),project=crypto.randomUUID(),site=crypto.randomUUID();
const kept=["public.space_projects","public.space_updates","northfield_private.project_files","northfield_private.notification_events","northfield_private.notification_outbox","northfield_private.notification_inbox","northfield_private.studio_history","northfield_private.billing_invoices","northfield_private.system_documents","northfield_private.design_requests"];
async function counts(){const result:Record<string,number>={};for(const table of kept)result[table]=Number((await db.query<{n:number}>(`select count(*) n from ${table}`)).rows[0]!.n);return result;}
async function call(user:string,sql:string,args:unknown[]=[],aal="aal2") { return db.transaction(async tx=>{await tx.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.aal',$2,true)",[user,aal]);await tx.exec("set local role authenticated");return (await tx.query<{result:{status:string;[key:string]:unknown}}>(sql,args)).rows[0]!.result;}); }
beforeAll(async()=>{
 await db.exec(`create role anon nologin;create role authenticated nologin;create role service_role nologin;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text,metadata jsonb);alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select on storage.objects to authenticated;create policy fixture_broad_storage on storage.objects for select to authenticated using(true);
 create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
 create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
 create function auth.jwt() returns jsonb language sql stable as 'select jsonb_build_object(''aal'',current_setting(''request.jwt.claim.aal'',true))';
 grant usage on schema auth to authenticated;grant execute on function auth.uid(),auth.jwt() to authenticated;`);
 const folder=new URL("../../supabase/migrations/",import.meta.url);
 for(const file of readdirSync(folder).filter(name=>name.endsWith('.sql')&&name!=='20261213151150_subscription_scheduler.sql'&&name<'20261218010000').sort()) await db.exec(readFileSync(new URL(file,folder),'utf8'));
 await db.query("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,'founder@example.invalid',now(),$3),($2,'buyer@example.invalid',now(),$3)",[founder,buyer,JSON.stringify({full_name:"Local retained account",business_name:"Local business",phone:"+919999999999",city:"Surat"})]);
 await db.query("insert into public.founder_admins(user_id) values($1)",[founder]);
 await db.query("insert into public.organizations(id,name) values($1,'Retained workspace')",[org]);
 await db.query("insert into public.memberships(user_id,organization_id,role) values($1,$2,'owner')",[buyer,org]);
 await db.query("insert into northfield_private.account_workspaces(user_id,organization_id) values($1,$2)",[buyer,org]);
 await db.query("insert into public.space_projects(id,organization_id,title,published) values($1,$2,'Retained project',true)",[project,org]);
 await db.query("insert into public.space_updates(organization_id,project_id,body,published) values($1,$2,'Retained shared update',true)",[org,project]);
 await db.query("insert into northfield_private.project_files(organization_id,project_id,actor_id,request_key,input,name,mime,size,sha256,kind,path,revision,state) values($1,$2,$3,gen_random_uuid(),'{}','retained.pdf','application/pdf',100,repeat('a',64),'asset','local/retained.pdf',1,'ready')",[org,project,buyer]);
 await db.query("insert into public.space_websites(id,organization_id,title) values($1,$2,'Retired website')",[site,org]);
 await db.query("insert into northfield_private.site_measurements(website_id,organization_id,source,permission,starts_on,ends_on,visitors,pageviews,actor_id) values($1,$2,'Local export','Local permission evidence','2026-01-01','2026-01-02',10,20,$3)",[site,org,founder]);
},120000);
afterAll(()=>db.close());

test("unexpected dependencies roll the complete cleanup back; successful cleanup preserves shared records",async()=>{
 const before=await counts();
 const preflight = (await db.query<{retirement_preflight:{retired_counts:{websites:number;measurements:number}}}>(readFileSync(new URL('../../../manual-sql/43-retired-pages-preflight.sql',import.meta.url),'utf8'))).rows[0]!.retirement_preflight;
 expect(preflight.retired_counts).toEqual({websites:1,measurements:1});
 await db.exec("create view public.unexpected_website_dependency as select id from public.space_websites");
 try { await expect(db.exec(cleanup)).rejects.toThrow(/cannot drop table/); } finally { await db.exec("rollback"); }
 expect((await db.query("select to_regclass('public.space_websites') as name")).rows[0]).toEqual({name:"space_websites"});
 expect((await db.query<{source:string}>("select pg_get_functiondef('public.studio_action(text,integer,jsonb,uuid)'::regprocedure) source")).rows[0]!.source).toContain("site_measurements");
 await db.exec("drop view public.unexpected_website_dependency");
 await db.exec(cleanup);
 expect(await counts()).toEqual(before);
 const validation=(await db.query<{retirement_validation:Record<string,unknown>}>(readFileSync(new URL('../../../manual-sql/45-retired-pages-validation.sql',import.meta.url),'utf8'))).rows[0]!.retirement_validation;
 for(const [name,value] of Object.entries(validation)) if(name!=="shared_counts") expect(value,name).toBe(true);
 expect((await db.query("select to_regclass('public.space_websites') websites,to_regclass('northfield_private.site_measurements') metrics,to_regprocedure('public.website_action(uuid,uuid,integer,jsonb,uuid)') website_writer,to_regprocedure('public.site_metrics(uuid)') metrics_reader,to_regprocedure('public.notification_console(text,uuid)') email_console")).rows[0]).toEqual({websites:null,metrics:null,website_writer:null,metrics_reader:null,email_console:null});
 expect(readFileSync(new URL('../../../manual-sql/44-retire-workspace-pages.sql',import.meta.url),'utf8')).toBe(cleanup);
},120000);

test("remaining studio, project file and notification RPCs work and retain MFA/tenant denial",async()=>{
 const workspace=await call(founder,'select public.studio_workspace() result');expect(workspace.status).toBe('ok');expect(workspace).not.toHaveProperty('websites');expect(workspace).not.toHaveProperty('analytics');
 expect((await call(founder,'select public.studio_workspace() result',[],'aal1')).status).toBe('denied');
 expect((await call(buyer,'select public.studio_workspace() result')).status).toBe('denied');
 expect((await call(buyer,"select public.project_files('list',$1,null,'{}',null,false) result",[project])).status).toBe('ok');
 expect((await call(buyer,"select public.notification_inbox('list','{}',false) result")).status).toBe('ok');
 expect((await call(founder,"select public.founder_activity('list','{}') result")).status).toBe('ok');
 expect((await call(founder,"select public.studio_action('analytics',0,'{}',$1) result",[crypto.randomUUID()])).status).toBe('invalid');
 const key=crypto.randomUUID();const save=()=>call(founder,"select public.studio_action('settings',1,'{\"accepting_briefs\":false,\"reason\":\"Local cleanup regression\"}',$1) result",[key]);
 expect((await save()).status).toBe('saved');expect((await save()).status).toBe('saved');
 const source=(await db.query<{source:string}>("select pg_get_functiondef('public.service_local_founder(uuid,text,jsonb)'::regprocedure) source")).rows[0]!.source;
 expect(source).not.toMatch(/website_workspace|website_action|notification_console/);expect(source).toContain('project_files');expect(source).toContain('notification_inbox');
});
