import { z } from "zod";
export const activityCategories = ["auth", "accounts", "projects", "websites", "design", "files", "billing", "templates", "subscriptions", "meetings", "support", "notifications", "settings", "leads", "general"] as const;
export const activityId = z.string().max(190).regex(/^[a-z_]+:[A-Za-z0-9:_-]+$/);
const instant = z.string().max(50).refine(value => Number.isFinite(Date.parse(value)), "Choose a valid date/time.");
const optionalId = z.union([z.uuid(), z.literal("")]).default("");
export const activityQuery = z.strictObject({
  q: z.string().trim().max(120).default(""), category: z.enum(["", ...activityCategories]).default(""), result: z.enum(["", "saved", "accepted", "rejected", "error"]).default(""),
  actor: optionalId, organization: optionalId, client: optionalId, target: z.string().max(160).default(""), from: z.union([instant, z.literal("")]).default(""), to: z.union([instant, z.literal("")]).default(""),
  limit: z.coerce.number().int().min(1).max(50).default(20), anchorAt: instant.optional(), anchorId: activityId.optional(), beforeAt: instant.optional(), beforeId: activityId.optional(),
}).refine(value => !!value.anchorAt === !!value.anchorId && !!value.beforeAt === !!value.beforeId, "Use complete page cursors.").refine(value => !value.from || !value.to || Date.parse(value.from) <= Date.parse(value.to), "End date must follow the start date.");
const cursor = z.object({ at: instant, id: activityId });
export const activityRow = z.object({
  event_id: activityId, occurred_at: instant, actor_id: z.uuid().nullable(), actor_role: z.enum(["founder", "client", "system", "anonymous", "unknown", "operator"]), organization_id: z.uuid().nullable(), category: z.enum(activityCategories), action: z.string().max(100), target_kind: z.string().max(40), target_id: z.string().max(160).nullable(), result: z.enum(["saved", "accepted", "rejected", "error"]), correlation_id: z.uuid().nullable(),
  changes: z.strictObject({ published: z.boolean().optional(), state: z.string().max(40).optional(), role: z.string().max(64).optional(), status: z.string().max(40).optional() }), source: z.string().max(60),
});
export const activityPage = z.object({ status: z.literal("ok"), rows: z.array(activityRow).max(50), total: z.number().int().nonnegative(), anchor: cursor.nullable(), next: cursor.nullable(), coverage: z.object({ historical: z.string(), future: z.string() }) });
export type ActivityPage = z.infer<typeof activityPage>;
export const activityTarget = z.object({ available: z.boolean(), title: z.string().max(160), id: z.string().max(160).nullable(), event_id: activityId, source: z.string().max(60), section: z.enum(["organizations", "projects", "files", "websites", "design", "meetings", "billing", "market", "subscriptions", "support", "communications", "leads", "portfolio", "settings"]) });
export type ActivityTarget = z.infer<typeof activityTarget>;
export const activityOptions = z.object({ status: z.literal("ok"), organizations: z.array(z.object({ id: z.uuid(), name: z.string() })).max(100), actors: z.array(z.object({ id: z.uuid(), name: z.string() })).max(100) });
export function safeActivityId(value: unknown) { const parsed = activityId.safeParse(value); return parsed.success ? parsed.data : undefined; }
