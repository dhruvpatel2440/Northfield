import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { documentPage, systemDocument } from "./documents-contract";
import { DocumentRenderingError, renderSystemDocument } from "./document-pdf.server";

const query=z.strictObject({invoice:z.uuid(),document:z.uuid().optional(),founder:z.literal("1").optional(),beforeAt:z.iso.datetime({offset:true}).optional(),beforeId:z.uuid().optional()}).refine(q=>!!q.beforeAt===!!q.beforeId && !(q.document&&q.beforeAt));
export async function handleDocuments(request:Request){
 const fallback={"Cache-Control":"private, no-store",Vary:"Cookie","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
 try {
  const context=authContext(request),user=await identity(context);Object.entries(fallback).forEach(([k,v])=>context.headers.set(k,v));
  const reply=(body:object,status=200)=>Response.json(body,{status,headers:context.headers});
  if(!user)return reply({message:"Please sign in again."},401);
  if(request.method!=="GET")return reply({message:"Use GET to download a document."},405);
  const entries=[...new URL(request.url).searchParams];if(entries.some(([k],i)=>entries.findIndex(([n])=>n===k)!==i))throw new SyntaxError();
  const args=query.parse(Object.fromEntries(entries));
  if(args.founder&&(!user.founder||(!user.mfa&&!user.localMfaBypass)))return reply({message:"Founder access and authenticator verification are required."},403);
  const client=args.founder?founderClient(request,user,context.client):context.client;
  const {data,error}=await client.rpc("billing_documents",{p_invoice:args.invoice,p_document:args.document??null,p_founder:!!args.founder,p_before_at:args.beforeAt??null,p_before_id:args.beforeId??null});
  if(error)throw error;
  const result=z.object({status:z.string()}).passthrough().parse(data);
  if(result.status==="denied")return reply({message:"Document access denied."},403);
  if(result.status==="unavailable")return reply({message:"This document is unavailable for this account."},404);
  if(result.status!=="ok")return reply({message:"Check document details."},400);
  if(!args.document)return reply(documentPage.parse(result));
  const source=systemDocument.parse(result["document"]);if(source.id!==args.document||source.invoice.id!==args.invoice)throw new Error("Invalid source");
  const pdf=await renderSystemDocument(source);
  context.headers.set("Content-Type","application/pdf");context.headers.set("Content-Disposition",`attachment; filename="${pdf.filename}"`);context.headers.set("Content-Length",String(pdf.bytes.length));context.headers.set("ETag",`"${pdf.sha256}"`);
  return new Response(new Uint8Array(pdf.bytes),{headers:context.headers});
 }catch(error){return Response.json({message:error instanceof DocumentRenderingError?error.message:"Documents are temporarily unavailable. Please retry."},{status:error instanceof z.ZodError||error instanceof SyntaxError?400:503,headers:fallback});}
}
