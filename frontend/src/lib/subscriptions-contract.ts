import { z } from "zod";
import { planAction, planId, type PublicPlan } from "./plans-contract";
const common = { requestKey: z.uuid(), confirmed: z.literal(true) };
const record = { ...common, id: z.uuid(), revision: z.number().int().positive() };
const legacyAction = z.discriminatedUnion("action", [
 z.object({ ...common, action: z.literal("create"), organization: z.uuid(), plan: planId, interval_months: z.union([z.literal(1), z.literal(12)]) }).strict(),
 ...(["accept", "renew", "cancel", "resume"] as const).map(action => z.object({ ...record, action: z.literal(action) }).strict()),
 z.object({ action: z.literal("process") }).strict(),
]);
export const subscriptionAction = z.union([legacyAction, planAction]);
export type SubscriptionRecord = {
 id: string; organization_id: string; plan_name: string; plan_id: string; interval_months: number; amount_paise: number; policy_version: string; terms: string; grace_days: number;
 status: "pending" | "active" | "grace" | "expired" | "cancelled"; accepted_at: string | null; period_start: string | null; period_end: string | null; cancel_at_period_end: boolean; revision: number;
 invoices: { invoice_id: string; number: string; status: string; amount_paise: number; expires_at: string; fulfilled: boolean; superseded: boolean; service_start: string | null; service_end: string | null }[];
 history: { action: string; created_at: string; details: { period_end?: string | null; service_end?: string | null } }[];
 features?: string[]; capabilities?: { care_updates?: boolean; care_priority?: boolean }; plan_revision?: number | null; offer_owner_id?: string | null; offer_expires_at?: string | null; offer_status?: string; offer_expired?: boolean; effective_status?: SubscriptionRecord["status"];
};
export type SubscriptionData = { rows: SubscriptionRecord[]; plans: PublicPlan[]; organizations: { id: string; name: string }[]; owners?: { id: string; name: string; organization_id: string }[]; server_now?: string; eligible_owner?: boolean; policy?: { approved: boolean; version: string; feature_grace: boolean }; capabilities?: { care_updates: boolean; care_priority: boolean }; job: { status: string; last_success: string | null; next_at: string | null; error_code: string | null } | null };
