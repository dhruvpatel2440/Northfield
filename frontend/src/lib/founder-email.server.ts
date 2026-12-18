import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { z } from "zod";
import { sendOtpEmail } from "../../supabase/functions/_shared/northfield-email";

const cookieName = "northfield-founder-email";
const challengeSchema = z.strictObject({ id:z.uuid(), user:z.uuid(), session:z.uuid(), nonce:z.string().regex(/^[a-f0-9]{64}$/), expires:z.number() });
type Challenge = z.infer<typeof challengeSchema>;
export class FounderEmailError extends Error { constructor(message:string, public status=503){super(message);} }
function secret(){const value=process.env["NORTHFIELD_OTP_SECRET"];if(!value||value.length<32)throw new FounderEmailError("Founder email verification is not configured.");return value;}
const digest=(value:string)=>createHmac("sha256",secret()).update(value).digest("hex");
function setCookie(request:Request,headers:Headers,value:string,maxAge:number){headers.append("Set-Cookie",serializeCookieHeader(cookieName,value,{httpOnly:true,secure:new URL(request.url).protocol==="https:",sameSite:"strict",path:"/api/auth",maxAge}));}
export function clearFounderEmailChallenge(request:Request,headers:Headers){setCookie(request,headers,"",0);}
function readChallenge(request:Request):Challenge|null {
 try {
  const raw=parseCookieHeader(request.headers.get("cookie")??"").find(c=>c.name===cookieName)?.value;
  if(!raw||raw.length>2048)return null;
  const parts=raw.split('.');if(parts.length!==2||!/^[a-f0-9]{64}$/.test(parts[1]!))return null;
  const expected=Buffer.from(digest("cookie:"+parts[0]),"hex"),actual=Buffer.from(parts[1]!,"hex");
  if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;
  const value=challengeSchema.parse(JSON.parse(Buffer.from(parts[0]!,"base64url").toString("utf8")));
  return value.expires>Date.now()?value:null;
 }catch{return null;}
}
async function passwordSession(client:SupabaseClient,user:string){
 const session=await client.auth.getSession();
 if(session.error||!session.data.session)throw new FounderEmailError("Sign in with your password before requesting a founder code.",401);
 // Validate the actual token rather than trusting a decoded browser cookie.
 const verified=await client.auth.getClaims(session.data.session.access_token);
 if(verified.error||!verified.data)throw new FounderEmailError("Please sign in again.",401);
 const claims=z.object({sub:z.uuid(),session_id:z.uuid(),amr:z.array(z.object({method:z.string(),timestamp:z.number().int()}))}).safeParse(verified.data.claims);
 if(!claims.success||claims.data.sub!==user)throw new FounderEmailError("Please sign in again.",401);
 const password=claims.data.amr.filter(m=>m.method==="password").sort((a,b)=>b.timestamp-a.timestamp)[0];
 if(!password)throw new FounderEmailError("Sign in with your password before requesting a founder code.",403);
 return {id:claims.data.session_id,passwordAt:password.timestamp};
}
function service(){
 const url=process.env["SUPABASE_URL"],key=process.env["SUPABASE_SECRET_KEY"];
 if(!url||new URL(url).protocol!=="https:"||!key)throw new FounderEmailError("Founder verification is not configured.");
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(8000)})}});
}
async function operation(action:string,user:{id:string;email?:string | undefined},session:{id:string;passwordAt:number},challenge:Challenge,code?:string){
 const result=await service().rpc("founder_email_service",{p_action:action,p_user:user.id,p_session:session.id,p_email:user.email!.toLowerCase(),p_challenge:challenge.id,p_nonce_hash:digest("nonce:"+challenge.nonce),p_code_hash:code?digest("code:"+[user.id,session.id,challenge.id,challenge.nonce,code].join(":")):null,p_password_at:session.passwordAt});
 if(result.error)throw new FounderEmailError("Founder verification is unavailable. Please retry later.");
 return z.object({status:z.string()}).parse(result.data).status;
}
function requireFounder(user:{founder:boolean;email?:string | undefined}){if(!user.founder||!user.email)throw new FounderEmailError("Founder access is required.",403);}
export async function issueFounderEmailCode(client:SupabaseClient,request:Request,headers:Headers,user:{id:string;email?:string | undefined;founder:boolean}){
 requireFounder(user);
 const apiKey=process.env["BREVO_API_KEY"],senderEmail=process.env["BREVO_SENDER_EMAIL"];
 if(!apiKey||!senderEmail)throw new FounderEmailError("Founder email delivery is not configured.");
 const session=await passwordSession(client,user.id);
 const challenge:Challenge={id:randomUUID(),user:user.id,session:session.id,nonce:randomBytes(32).toString("hex"),expires:Date.now()+300000};
 const code=randomInt(0,100000000).toString().padStart(8,"0");
 const state=await operation("issue",user,session,challenge,code);
 if(state==="rate_limited")throw new FounderEmailError("Wait at least 60 seconds before resending. At most five codes can be sent per hour.",429);
 if(state==="password_required")throw new FounderEmailError("Sign in again with your password before requesting another founder code.",403);
 if(state!=="issued")throw new FounderEmailError("This founder session could not be verified.",403);
 try {
  await sendOtpEmail({apiKey,senderEmail,email:user.email!,code,purpose:"founder",eventId:challenge.id});
  if(await operation("delivered",user,session,challenge)!=="ready")throw new Error("Delivery confirmation unavailable");
 }catch{
  try{await operation("cancel",user,session,challenge);}catch{/* An unconfirmed challenge cannot grant access and expires after five minutes. */}
  throw new FounderEmailError("We could not confirm delivery. Wait a minute, then request a fresh founder code.");
 }
 const payload=Buffer.from(JSON.stringify(challenge)).toString("base64url");
 setCookie(request,headers,payload+"."+digest("cookie:"+payload),300);
 const [local,domain]=user.email!.split('@');
 return {sent:true,emailHint:local!.slice(0,1)+"***@"+domain,message:"Enter the eight-digit code sent to your founder email. It expires in five minutes."};
}
export async function verifyFounderEmailCode(client:SupabaseClient,request:Request,headers:Headers,user:{id:string;email?:string | undefined;founder:boolean},code:string){
 requireFounder(user);
 if(!/^\d{8}$/.test(code))throw new FounderEmailError("Enter the eight-digit email code.",400);
 const challenge=readChallenge(request),session=await passwordSession(client,user.id);
 if(!challenge||challenge.user!==user.id||challenge.session!==session.id)throw new FounderEmailError("Request a fresh founder code in this browser.",400);
 if(await operation("verify",user,session,challenge,code)!=="verified")throw new FounderEmailError("The code is invalid, expired, or has reached its attempt limit. Request a fresh code.",400);
 clearFounderEmailChallenge(request,headers);
}
