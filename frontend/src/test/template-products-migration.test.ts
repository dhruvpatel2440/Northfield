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
import validation from "../../../manual-sql/22-template-products-validation.sql?raw";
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




const slug="synthetic-new-template";
const content={title:"Synthetic new template",description:"An independent dynamic product for local tests.",category:"New category",collection_slug:"new-collection",price_paise:12300,thumbnail:"/media/kit/design.webp",previews:[],motif:"type",count:12,dimensions:"A4",canva:"Free",license_version:"test-v1",terms:"Local buyer licence and support terms",rights_note:"Local reviewed synthetic assets",rights_confirmed:false,media_public_confirmed:true,delivery_url:"https://www.canva.com/design/SYNTHETIC/view"};
type Result={status:string;revision:number;id:string};
const action=(actor:string,kind:string,body:object,key=crypto.randomUUID(),aal="aal2")=>asUser<Result>(actor,"select public.billing_action($1,null,null,$2,$3) result",[kind,body,key],aal);
let revision=1;
test("denies client, anonymous and AAL1 founder product mutations",async()=>{
 expect(await action(buyer,"create_product",{slug,content})).toMatchObject({status:"denied"});
 expect(await action(admin,"create_product",{slug,content},undefined,"aal1")).toMatchObject({status:"denied"});
 expect((await db.query("select has_function_privilege('anon','public.billing_action(text,uuid,uuid,jsonb,uuid)','execute') allowed")).rows[0]).toEqual({allowed:false});
});
test("creates one private draft, rejects collisions and stale edits, and validates media and delivery",async()=>{
 const key=crypto.randomUUID();const first=await action(admin,"create_product",{slug,content},key);
 expect(first).toMatchObject({status:"saved",revision:1});
 expect(await action(admin,"create_product",{slug,content},key)).toEqual(first);
 expect(await action(admin,"create_product",{slug,content})).toMatchObject({status:"duplicate"});
 expect(await action(admin,"save_product",{slug,revision:10,content})).toMatchObject({status:"stale"});
 for(const patch of [{thumbnail:"https://private.test/storage/v1/object/sign/secret.webp?token=secret"},{delivery_url:"https://canva.com.evil.test/design/SECRET"},{thumbnail:"/media/kit/design.webp",media_public_confirmed:false}]) {
  expect((await action(admin,"save_product",{slug,revision:1,content:{...content,...patch}})).status).not.toBe("saved");
 }
 const catalog=(await db.query<{result:{slug:string}[]}>("select public.billing_catalog() result")).rows[0]!.result;
 expect(catalog.some(product=>product.slug===slug)).toBe(false);
});
test("publishes dynamic presentation and requires rights before enabling sale",async()=>{
 expect(await action(admin,"publish_product",{slug,revision,confirmed:true})).toMatchObject({status:"saved"});revision++;
 expect(await action(admin,"enable_product_sale",{slug,revision,confirmed:true})).toMatchObject({status:"rights"});
 const saved=await action(admin,"save_product",{slug,revision,content:{...content,rights_confirmed:true}});expect(saved.status).toBe("saved");revision=saved.revision;
 const enabled=await action(admin,"enable_product_sale",{slug,revision,confirmed:true});expect(enabled.status).toBe("saved");revision=enabled.revision;
 const entry=(await db.query<{result:Record<string,unknown>[]}>("select public.billing_catalog() result")).rows[0]!.result.find(row=>row["slug"]===slug)!;
 expect(entry).toMatchObject({title:content.title,description:content.description,collection_slug:"new-collection",price_paise:12300,sale_enabled:true});
 for(const privateField of ["delivery_url","rights_note","rights_confirmed","revision","archived_at"])expect(entry).not.toHaveProperty(privateField);
});
test("preserves old invoice/licence snapshots and paid entitlement after price change and archival",async()=>{
 await db.exec("update northfield_private.billing_merchant set enabled=true where singleton=true");
 const checkout=await action(buyer,"checkout",{slugs:[slug],expected_prices:{[slug]:12300}});expect(checkout.status).toBe("saved");
 expect(await asUser(buyer,"select public.billing_asset($1) result",[slug])).toMatchObject({status:"missing"});
 // Synthetic local entitlement isolates archival behavior without fabricating live bank credit.
 await db.query("insert into northfield_private.billing_entitlement_sources(invoice_id,buyer_id,slug) values($1,$2,$3)",[checkout.id,buyer,slug]);
 const saved=await action(admin,"save_product",{slug,revision,content:{...content,rights_confirmed:true,price_paise:19900,terms:"Updated terms for future buyers only"}});expect(saved.status).toBe("saved");revision=saved.revision;
 expect((await db.query("select amount_paise,lines->0->>'terms' terms from northfield_private.billing_invoices where id=$1",[checkout.id])).rows[0]).toEqual({amount_paise:12300,terms:content.terms});
 expect(await action(admin,"archive_product",{slug,revision,confirmed:true})).toMatchObject({status:"saved"});
 expect((await db.query<{result:{slug:string}[]}>("select public.billing_catalog() result")).rows[0]!.result.some(row=>row.slug===slug)).toBe(false);
 expect(await asUser(buyer,"select public.billing_asset($1) result",[slug])).toMatchObject({status:"ok",url:content.delivery_url});
 expect(await asUser(other,"select public.billing_asset($1) result",[slug])).toMatchObject({status:"missing"});
});
test("lists all product states with bounded pagination and deletes only unreferenced drafts",async()=>{
 const list=await action(admin,"list_products",{q:"Synthetic",status:"archived",offset:0,limit:1});
 expect(list).toMatchObject({status:"ok",total:1});
 const draft="synthetic-disposable-draft";
 expect(await action(admin,"create_product",{slug:draft,content})).toMatchObject({status:"saved"});
 expect(await action(admin,"delete_product",{slug:draft,revision:1,confirmed:true})).toMatchObject({status:"saved"});
 expect(await action(admin,"delete_product",{slug,revision:revision+1,confirmed:true})).toMatchObject({status:"referenced"});
 expect(await action(admin,"configure_product",{slug})).toMatchObject({status:"unsupported"});
});

test("owner validation reports private controls and public preview storage",async()=>{
 const result=(await db.query<{northfield_template_products_check:Record<string,unknown>}>(validation)).rows[0]!.northfield_template_products_check;
 expect(result).toMatchObject({product_columns:17,product_operations_rls:true,direct_product_write:false,direct_asset_read:false,direct_operation_write:false,anonymous_product_mutation:false,authenticated_product_mutation:true,anonymous_catalog:true,preserved_mutation_execution:false,public_projection_private_fields:0,public_projection_hidden_products:0,incomplete_published_products:0,invalid_sale_gate_products:0,public_preview_bucket:true,preview_file_limit:5242880,restrictive_preview_policy:1});
});
