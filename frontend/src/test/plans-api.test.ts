// @vitest-environment node
import {afterEach,beforeEach,expect,test,vi} from "vitest";
const mock=vi.hoisted(()=>({identity:vi.fn(),rpc:vi.fn()}));
vi.mock("../lib/auth.server",()=>({identity:mock.identity,authContext:()=>({client:{rpc:mock.rpc},headers:new Headers({"Cache-Control":"private, no-store"})})}));
import {handleSubscriptions} from "../lib/subscriptions.server";
import {handleSpace} from "../lib/space.server";
import {publicPlans} from "../lib/plans.server";
const org="11111111-1111-4111-8111-111111111111",key="22222222-2222-4222-8222-222222222222";
const contact={full_name:"Local Buyer",business_name:"Local business",phone:"+919999999999",city:"Surat"};
const post=(body:object,founder=false)=>new Request("https://northfield.test/api/subscriptions"+(founder?"?founder=1":""),{method:"POST",headers:{origin:"https://northfield.test","Content-Type":"application/json"},body:JSON.stringify(body)});
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("NORTHFIELD_APP_ORIGIN","https://northfield.test");mock.identity.mockResolvedValue({id:org,founder:false,mfa:false});mock.rpc.mockResolvedValue({data:{status:"saved",id:org,invoice:org},error:null});});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
test("self-purchase is authenticated, scoped in RPC, typed and cannot accept browser amount or custom scope",async()=>{
 const body={action:"purchase",plan:"new-dynamic-care",plan_revision:2,interval_months:12,billing:contact,confirmed:true,requestKey:key};
 mock.identity.mockResolvedValueOnce(null);expect((await handleSubscriptions(post(body))).status).toBe(401);
 expect((await handleSubscriptions(post({...body,amount_paise:1}))).status).toBe(400);
 expect((await handleSubscriptions(post({...body,content:{amount_paise:1}}))).status).toBe(400);
 expect((await handleSubscriptions(post(body))).status).toBe(200);
 expect(mock.rpc).toHaveBeenCalledWith("subscription_action",expect.objectContaining({p_action:"purchase",p_org:null,p_body:expect.objectContaining({plan:"new-dynamic-care",interval_months:12,billing:contact})}));
});
test("founder plan reads/edits require MFA and queue bounds are validated before RPC",async()=>{
 expect((await handleSubscriptions(new Request("https://northfield.test/api/subscriptions?founder=1&plans=1"))).status).toBe(403);
 mock.identity.mockResolvedValue({id:org,founder:true,mfa:true});
 expect((await handleSubscriptions(new Request("https://northfield.test/api/subscriptions?founder=1&plans=1&offset=-1"))).status).toBe(400);
 mock.rpc.mockResolvedValueOnce({data:{status:"ok",rows:[],total:0},error:null});
 expect((await handleSubscriptions(new Request("https://northfield.test/api/subscriptions?founder=1&plans=1&offset=12&q=Care"))).status).toBe(200);
 expect(mock.rpc).toHaveBeenCalledWith("subscription_action",expect.objectContaining({p_action:"list_plans",p_body:{q:"Care",offset:12,limit:12}}));
});
test("new care requests check paid capability on server before scoped mutation; regular support stays available",async()=>{
 const request=(action="care_request")=>new Request("https://northfield.test/api/space",{method:"POST",headers:{origin:"https://northfield.test","Content-Type":"application/json"},body:JSON.stringify({action,organization:org,title:"Local care request",body:"Synthetic local request details",requestKey:key,...(action==="care_request"?{capability:"care_updates"}:{})})});
 mock.rpc.mockResolvedValueOnce({data:false,error:null});expect((await handleSpace(request())).status).toBe(403);expect(mock.rpc).toHaveBeenCalledTimes(1);
 mock.rpc.mockResolvedValueOnce({data:true,error:null});expect((await handleSpace(request())).status).toBe(200);
 expect(mock.rpc).toHaveBeenCalledWith("space_action",expect.objectContaining({p_action:"care_request",p_body:expect.objectContaining({capability:"care_updates"})}));
 expect((await handleSpace(request("ticket"))).status).toBe(200);
});
test("public pricing uses only publishable credentials and empty/error results cannot resurrect fixture plans",async()=>{
 vi.stubEnv("SUPABASE_URL","https://synthetic.supabase.co");vi.stubEnv("SUPABASE_PUBLISHABLE_KEY","synthetic-publishable");vi.stubEnv("SUPABASE_SECRET_KEY","synthetic-server-secret");
 const fetcher=vi.fn().mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json({}, {status:503}));vi.stubGlobal("fetch",fetcher);
 expect(await publicPlans()).toEqual([]);expect(JSON.stringify(fetcher.mock.calls)).not.toContain("synthetic-server-secret");await expect(publicPlans()).rejects.toThrow("Published plans are temporarily unavailable");
});
