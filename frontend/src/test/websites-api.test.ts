// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks=vi.hoisted(()=>({identity:vi.fn(),rpc:vi.fn()}));
vi.mock("../lib/auth.server",()=>({identity:mocks.identity,authContext:()=>({client:{rpc:mocks.rpc},headers:new Headers({"Cache-Control":"private, no-store",Vary:"Cookie"})})}));
import { handleWebsites } from "../lib/websites.server";
import { safeWebsiteUrl } from "../lib/websites-contract";
const url="https://northfield.test/api/websites",organization=crypto.randomUUID();
const body={action:"save",organization,id:null,revision:null,requestKey:crypto.randomUUID(),title:"Client website",live_url:"https://example.com",preview_url:"",domain_status:"Connected",hosting_status:"Active",renewal_date:"",published:false};
const post=(value:object=body,origin="https://northfield.test")=>new Request(url,{method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(value)});
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv("NORTHFIELD_APP_ORIGIN","https://northfield.test");mocks.identity.mockResolvedValue({founder:true,mfa:true});mocks.rpc.mockResolvedValue({data:{status:"saved"},error:null});});
afterEach(()=>vi.unstubAllEnvs());
it("requires verified sign-in and founder verification before reads or writes",async()=>{
 mocks.identity.mockResolvedValue(null);expect((await handleWebsites(new Request(url))).status).toBe(401);
 for(const user of[{founder:false,mfa:true},{founder:true,mfa:false}]){mocks.identity.mockResolvedValue(user);expect((await handleWebsites(post())).status).toBe(403);}expect(mocks.rpc).not.toHaveBeenCalled();
});
it("refuses cross-origin writes, malicious links and oversized bodies",async()=>{
 expect((await handleWebsites(post(body,"https://attacker.test"))).status).toBe(403);
 expect((await handleWebsites(post({...body,live_url:"https://user:secret@example.com"}))).status).toBe(400);
 expect((await handleWebsites(post({...body,title:"x".repeat(17000)}))).status).toBe(413);expect(mocks.rpc).not.toHaveBeenCalled();
});
it("passes scoped revision and request key to the database and surfaces conflicts",async()=>{
 expect((await handleWebsites(post())).status).toBe(200);expect(mocks.rpc).toHaveBeenCalledWith("website_action",expect.objectContaining({p_org:organization,p_id:null,p_revision:null,p_request_key:body.requestKey,p_body:expect.objectContaining({published:false})}));
 mocks.rpc.mockResolvedValue({data:{status:"stale"},error:null});expect((await handleWebsites(post())).status).toBe(409);
});
it("suppresses legacy unsafe links at render time",()=>{
 for(const value of["javascript:alert(1)","http://example.com","https://user:secret@example.com","https://example.com\\evil"])expect(safeWebsiteUrl(value)).toBeUndefined();expect(safeWebsiteUrl("https://example.com/preview?q=1")).toBe("https://example.com/preview?q=1");
});
