import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { websiteAction } from "./websites-contract";
export async function handleWebsites(request: Request) {
 try {
  const context = authContext(request), user = await identity(context);
  const reply = (body: object, status = 200) => Response.json(body, { status, headers: context.headers });
  if (!user) return reply({ message: "Please sign in again." }, 401);
  if (!user.founder || (!user.mfa && !user.localMfaBypass)) return reply({ message: "Founder verification is required." }, 403);
  const url = new URL(request.url), studio = founderClient(request,user,context.client);
  if (request.method === "GET") {
   const organization = url.searchParams.get("organization"); if (organization && !z.uuid().safeParse(organization).success) return reply({ message: "Choose a valid organisation." },400);
   const result = await studio.rpc("website_workspace",{ p_org: organization }); if (result.error) throw result.error;
   const body = z.object({ status:z.string() }).passthrough().parse(result.data); return body.status === "ok" ? reply(body) : reply({ message:"Website access denied." },403);
  }
  if (request.method !== "POST") return reply({ message:"Use GET or POST." },405);
  if (request.headers.get("origin") !== (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message:"Open Northfield directly." },403);
  if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return reply({ message:"Send JSON." },415);
  const reader=request.body?.getReader(); if (!reader) return reply({ message:"Missing website details." },400);
  let size=0; const parts:Uint8Array[]=[];
  try { for (;;) { const part=await reader.read(); if(part.done) break; size+=part.value.byteLength; if(size>16000) return reply({ message:"Website details are too long." },413); parts.push(part.value); } } finally { await reader.cancel();reader.releaseLock(); }
  const { organization,id,revision,requestKey,action: _action,...body }=websiteAction.parse(JSON.parse(await new Blob(parts as BlobPart[]).text()));
  void _action;
  const result=await studio.rpc("website_action",{ p_org:organization,p_id:id,p_revision:revision,p_body:body,p_request_key:requestKey }); if(result.error) throw result.error;
  const payload=z.object({ status:z.string() }).passthrough().parse(result.data);
  if(payload.status==="saved") return reply(payload);
  const messages:Record<string,string>={stale:"This website changed. Your draft is preserved. Refresh, then review the latest record before saving.",conflict:"This request changed. Review and submit it again.",missing:"Website or organisation unavailable.",denied:"Founder verification is required."};
  return reply({ message:messages[payload.status]??"Check the website details and secure links." },payload.status==="denied"?403:payload.status==="missing"?404:["stale","conflict"].includes(payload.status)?409:400);
 } catch(error) { const invalid=error instanceof z.ZodError||error instanceof SyntaxError;return Response.json({ message:invalid?"Check website details, dates and HTTPS links.":"Website management is unavailable. Check that its database migration has been applied, then retry." },{status:invalid?400:503,headers:{"Cache-Control":"private, no-store",Vary:"Cookie"}}); }
}
