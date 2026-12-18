// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
const mocks=vi.hoisted(()=>({rpc:vi.fn(),send:vi.fn(),claims:vi.fn(),session:vi.fn()}));
vi.mock("@supabase/supabase-js",()=>({createClient:()=>({rpc:mocks.rpc})}));
vi.mock("../../supabase/functions/_shared/northfield-email",()=>({sendOtpEmail:mocks.send}));
import { issueFounderEmailCode, verifyFounderEmailCode } from "../lib/founder-email.server";
const user={id:"11111111-1111-4111-8111-111111111111",email:"founder@example.invalid",founder:true};
const session="22222222-2222-4222-8222-222222222222";
const client={auth:{getSession:mocks.session,getClaims:mocks.claims}} as unknown as SupabaseClient;
const request=(cookie?:string)=>new Request("https://northfield.test/api/auth/mfa",{headers:cookie?{cookie}:{}});
beforeEach(()=>{
 vi.clearAllMocks();vi.stubEnv("SUPABASE_URL","https://local.supabase.co");vi.stubEnv("SUPABASE_SECRET_KEY","test-service-key");vi.stubEnv("NORTHFIELD_OTP_SECRET","x".repeat(48));vi.stubEnv("BREVO_API_KEY","test-mail-key");vi.stubEnv("BREVO_SENDER_EMAIL","studio@example.invalid");
 mocks.session.mockResolvedValue({data:{session:{access_token:"verified-test-token"}},error:null});mocks.claims.mockResolvedValue({data:{claims:{sub:user.id,session_id:session,amr:[{method:"password",timestamp:Math.floor(Date.now()/1000)}]}},error:null});
 mocks.rpc.mockImplementation(async (_name:string,args:{p_action:string})=>({data:{status:args.p_action==="issue"?"issued":args.p_action==="delivered"?"ready":args.p_action==="cancel"?"cancelled":"verified"},error:null}));mocks.send.mockResolvedValue("accepted");
});
afterEach(()=>vi.unstubAllEnvs());
async function issue(){const headers=new Headers();const result=await issueFounderEmailCode(client,request(),headers,user);return {result,cookie:headers.get('set-cookie')!.split(';')[0]!,headers,code:mocks.send.mock.calls[0]![0].code as string};}
it("sends only to the registered founder, stores keyed hashes, and returns a session-bound HttpOnly cookie",async()=>{
 const sent=await issue();expect(sent.result).toMatchObject({sent:true,emailHint:"f***@example.invalid"});
 expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({email:user.email,purpose:"founder",code:expect.stringMatching(/^\d{8}$/)}));
 expect(sent.headers.get('set-cookie')).toMatch(/HttpOnly/i);expect(sent.headers.get('set-cookie')).toMatch(/Secure/);expect(sent.headers.get('set-cookie')).toMatch(/SameSite=Strict/i);expect(sent.cookie).not.toContain(sent.code);
 expect(mocks.rpc.mock.calls[0]![1]).toMatchObject({p_user:user.id,p_session:session,p_code_hash:expect.stringMatching(/^[a-f0-9]{64}$/),p_nonce_hash:expect.stringMatching(/^[a-f0-9]{64}$/)});
 expect(JSON.stringify(sent.result)).not.toMatch(/qr|setupKey|code_hash|nonce/);
});
it("requires a verified password JWT and founder role before sending",async()=>{
 await expect(issueFounderEmailCode(client,request(),new Headers(),{...user,founder:false})).rejects.toMatchObject({status:403});
 mocks.claims.mockResolvedValue({error:new Error("invalid"),data:null});await expect(issue()).rejects.toMatchObject({status:401});expect(mocks.send).not.toHaveBeenCalled();expect(mocks.rpc).not.toHaveBeenCalled();
});
it("rejects another account JWT and non-password sessions",async()=>{
 mocks.claims.mockResolvedValueOnce({data:{claims:{sub:session,session_id:session,amr:[{method:"password",timestamp:1}]}},error:null});await expect(issue()).rejects.toMatchObject({status:401});
 mocks.claims.mockResolvedValueOnce({data:{claims:{sub:user.id,session_id:session,amr:[{method:"otp",timestamp:1}]}},error:null});await expect(issue()).rejects.toMatchObject({status:403});expect(mocks.send).not.toHaveBeenCalled();
});
it("cancels unconfirmed delivery and never sets a usable challenge cookie",async()=>{
 mocks.send.mockRejectedValueOnce(new Error("delivery failed"));const headers=new Headers();await expect(issueFounderEmailCode(client,request(),headers,user)).rejects.toMatchObject({status:503});expect(headers.has("set-cookie")).toBe(false);expect(mocks.rpc).toHaveBeenLastCalledWith("founder_email_service",expect.objectContaining({p_action:"cancel"}));
});
it("enforces database send cooldown and never sends a code on a denied request",async()=>{
 mocks.rpc.mockResolvedValueOnce({data:{status:"rate_limited"},error:null});await expect(issue()).rejects.toMatchObject({status:429});expect(mocks.send).not.toHaveBeenCalled();
});
it("verifies the browser-bound challenge, clears its cookie and rejects tampering or another session",async()=>{
 const sent=await issue();const headers=new Headers();await verifyFounderEmailCode(client,request(sent.cookie),headers,user,sent.code);expect(headers.get('set-cookie')).toContain('Max-Age=0');
 await expect(verifyFounderEmailCode(client,request(sent.cookie+'00'),new Headers(),user,sent.code)).rejects.toMatchObject({status:400});
 mocks.claims.mockResolvedValueOnce({data:{claims:{sub:user.id,session_id:user.id,amr:[{method:"password",timestamp:1}]}},error:null});await expect(verifyFounderEmailCode(client,request(sent.cookie),new Headers(),user,sent.code)).rejects.toMatchObject({status:400});
});
it("does not grant verification for wrong, expired or replayed codes",async()=>{
 const sent=await issue();mocks.rpc.mockResolvedValueOnce({data:{status:"invalid"},error:null});const headers=new Headers();await expect(verifyFounderEmailCode(client,request(sent.cookie),headers,user,"00000000")).rejects.toMatchObject({status:400});expect(headers.has('set-cookie')).toBe(false);
});
