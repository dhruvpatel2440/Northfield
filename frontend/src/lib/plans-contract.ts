import { z } from "zod";
import { profileSchema } from "./profile-contract";
export const planId = z.string().regex(/^[a-z0-9-]{2,80}$/);
export const careCapabilities = z.strictObject({ care_updates: z.boolean(), care_priority: z.boolean() });
const amount = z.number().int().min(100).max(100000000);
export const planContent = z.strictObject({ name: z.string().trim().min(2).max(100), description: z.string().trim().min(10).max(2000), setup_paise: z.number().int().min(0).max(100000000), monthly_paise: amount, yearly_paise: amount, version: z.string().trim().min(3).max(100), terms: z.string().trim().min(10).max(4000), features: z.array(z.string().trim().min(1).max(200)).min(1).max(30), capabilities: careCapabilities, intervals: z.array(z.union([z.literal(1), z.literal(12)])).min(1).max(2) });
export const publicPlan = planContent.extend({ id: planId, revision: z.number().int().positive() });
export type PublicPlan = z.infer<typeof publicPlan>;
export type ManagedPlan = PublicPlan & { enabled: boolean; archived_at: string | null; created_at: string };
const key = { requestKey: z.uuid() }, record = { ...key, id: z.uuid(), revision: z.number().int().positive(), confirmed: z.literal(true) };
export const planAction = z.discriminatedUnion("action", [
 z.strictObject({ ...key, action: z.literal("create_plan"), plan: planId, content: planContent }),
 z.strictObject({ ...key, action: z.literal("save_plan"), plan: planId, revision: z.number().int().positive(), content: planContent }),
 z.strictObject({ ...key, action: z.enum(["publish_plan", "unpublish_plan", "archive_plan", "delete_plan"]), plan: planId, revision: z.number().int().positive(), confirmed: z.literal(true) }),
 z.strictObject({ ...key, action: z.literal("purchase"), plan: planId, plan_revision: z.number().int().positive(), interval_months: z.union([z.literal(1),z.literal(12)]), billing: profileSchema, confirmed: z.literal(true) }),
 z.strictObject({ ...key, action: z.literal("offer"), organization: z.uuid(), owner: z.uuid(), plan: planId, plan_revision: z.number().int().positive(), interval_months: z.union([z.literal(1),z.literal(12)]), expires_at: z.iso.datetime({ offset: true }), confirmed: z.literal(true), content: z.strictObject({ name: z.string().trim().min(2).max(100), amount_paise: amount, version: z.string().trim().min(3).max(100), terms: z.string().trim().min(10).max(4000), features: planContent.shape.features, capabilities: careCapabilities }).optional() }),
 z.strictObject({ ...record, action: z.enum(["reject_offer", "withdraw"]) }),
]);
export function careRemaining(end: string | null, serverNow: number) { return end ? Math.max(0, Math.ceil((Date.parse(end)-serverNow)/86400000)) : 0; }
export function careStatus(row:{status:string;accepted_at:string|null;period_end:string|null;grace_days:number;cancel_at_period_end:boolean},now:number){if(row.status==="cancelled")return "cancelled";if(!row.accepted_at||!row.period_end)return "pending";const end=Date.parse(row.period_end);if(end>now)return "active";if(row.cancel_at_period_end)return "cancelled";return end+row.grace_days*86400000>now?"grace":"expired";}
