import { z } from "zod";
import { publicPlan, type PublicPlan } from "./plans-contract";
export async function publicPlans(): Promise<PublicPlan[]> {
 const endpoint=process.env["SUPABASE_URL"],key=process.env["SUPABASE_PUBLISHABLE_KEY"];
 if(!endpoint || !key) return [];
 if(new URL(endpoint).protocol!=="https:") throw new Error("Published plans are unavailable.");
 const response=await fetch(new URL("/rest/v1/rpc/subscription_catalog",endpoint),{method:"POST",headers:{apikey:key,"Content-Type":"application/json",...(key.startsWith("eyJ")?{Authorization:"Bearer "+key}:{})},body:"{}",redirect:"error",signal:AbortSignal.timeout(6000)});
 if(!response.ok) throw new Error("Published plans are temporarily unavailable. Please retry.");
 return z.array(publicPlan).parse(await response.json());
}
export async function requireCareCapability(client: {rpc: (name: string,args: Record<string,unknown>)=>PromiseLike<{data: unknown;error: unknown}>},organization: string,capability: "care_updates"|"care_priority") {
 const result=await client.rpc("subscription_capability",{p_org:organization,p_capability:capability});
 if(result.error) throw new Error("Care access could not be checked.");
 return result.data===true;
}
