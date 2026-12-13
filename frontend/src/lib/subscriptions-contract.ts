import { z } from "zod";
const common = { requestKey: z.uuid(), confirmed: z.literal(true) };
const record = { ...common, id: z.uuid(), revision: z.number().int().positive() };
export const subscriptionAction = z.discriminatedUnion("action", [
 z.object({ ...common, action: z.literal("create"), organization: z.uuid(), plan: z.enum(["starter", "growth", "premium"]), interval_months: z.union([z.literal(1), z.literal(12)]) }).strict(),
 ...(["accept", "renew", "cancel", "resume"] as const).map(action => z.object({ ...record, action: z.literal(action) }).strict()),
 z.object({ action: z.literal("process") }).strict(),
]);
export type SubscriptionRecord = {
 id: string; organization_id: string; plan_name: string; plan_id: string; interval_months: number; amount_paise: number; policy_version: string; terms: string; grace_days: number;
 status: "pending" | "active" | "grace" | "expired" | "cancelled"; accepted_at: string | null; period_start: string | null; period_end: string | null; cancel_at_period_end: boolean; revision: number;
 invoices: { invoice_id: string; number: string; status: string; amount_paise: number; expires_at: string; fulfilled: boolean; superseded: boolean; service_start: string | null; service_end: string | null }[];
 history: { action: string; created_at: string; details: { period_end?: string | null; service_end?: string | null } }[];
};
export type SubscriptionData = { rows: SubscriptionRecord[]; plans: { id: string; name: string; monthly_paise: number; yearly_paise: number; version: string }[]; organizations: { id: string; name: string }[]; job: { status: string; last_success: string | null; next_at: string | null; error_code: string | null } | null };
