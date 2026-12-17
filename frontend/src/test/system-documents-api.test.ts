// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const mock=vi.hoisted(()=>({identity:vi.fn(),rpc:vi.fn(),render:vi.fn()}));
vi.mock('../lib/auth.server',()=>({identity:mock.identity,authContext:()=>({client:{rpc:mock.rpc},headers:new Headers()})}));
vi.mock('../lib/document-pdf.server',()=>({renderSystemDocument:mock.render,DocumentRenderingError:class extends Error {}}));
import { handleDocuments } from '../lib/documents.server';
const invoice=crypto.randomUUID(),id=crypto.randomUUID();
const request=(q='?invoice='+invoice)=>new Request('http://localhost/api/documents'+q);
beforeEach(()=>{vi.clearAllMocks();mock.identity.mockResolvedValue({id:crypto.randomUUID(),founder:false,mfa:false});mock.rpc.mockResolvedValue({data:{status:'ok',rows:[],next:null},error:null});});
it('denies guests, non-MFA founders and non-GET; scopes every request through the user RPC',async()=>{
 mock.identity.mockResolvedValueOnce(null);expect((await handleDocuments(request())).status).toBe(401);expect((await handleDocuments(request('?invoice='+invoice+'&founder=1'))).status).toBe(403);expect((await handleDocuments(new Request(request(),{method:'POST'}))).status).toBe(405);expect(mock.rpc).not.toHaveBeenCalled();
 const response=await handleDocuments(request());expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toBe('private, no-store');expect(mock.rpc).toHaveBeenCalledWith('billing_documents',{p_invoice:invoice,p_document:null,p_founder:false,p_before_at:null,p_before_id:null});
});
it('rejects guessed/denied sources without rendering or revealing private SQL',async()=>{
 for(const [status,http] of [['unavailable',404],['denied',403]] as const){mock.rpc.mockResolvedValueOnce({data:{status},error:null});expect((await handleDocuments(request('?invoice='+invoice+'&document='+id))).status).toBe(http);}
 mock.rpc.mockResolvedValueOnce({data:null,error:new Error('PRIVATE RAW BANK DETAIL')});const result=await handleDocuments(request());expect(result.status).toBe(503);expect(await result.text()).not.toContain('PRIVATE');expect(mock.render).not.toHaveBeenCalled();
});
it('rejects duplicated, unpaired, malformed and client-controlled financial fields',async()=>{
 for(const q of ['?invoice='+invoice+'&invoice='+invoice,'?invoice=bad','?invoice='+invoice+'&beforeId='+id,'?invoice='+invoice+'&paid=true','?invoice='+invoice+'&organization='+id])expect((await handleDocuments(request(q))).status).toBe(400);
 expect(mock.rpc).not.toHaveBeenCalled();
});
