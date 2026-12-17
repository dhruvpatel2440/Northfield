import { z } from "zod";
export const inboxCategories = ["general", "project", "design", "meeting", "billing", "templates", "subscription", "support", "files"] as const;
const position = z.string().regex(/^(0|[1-9][0-9]{0,18})$/);
export const inboxQuery = z.strictObject({
  category: z.enum(["", ...inboxCategories]).default(""), read: z.enum(["", "read", "unread"]).default(""),
  q: z.string().trim().max(120).default(""), limit: z.coerce.number().int().min(1).max(50).default(20),
  anchor: position.optional(), before: position.optional(),
});
export const inboxMutation = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("read"), id: z.uuid() }),
  z.strictObject({ action: z.literal("read_all"), anchor: position }),
]);
export const inboxPage = z.object({
  status: z.literal("ok"), unread: z.number().int().nonnegative(), anchor: position,
  total: z.number().int().nonnegative(), next: position.nullable(),
  rows: z.array(z.object({ id: z.uuid(), position, category: z.enum(inboxCategories),
    tone: z.enum(["success", "design", "meeting", "pending", "failure", "general"]), title: z.string().max(160),
    created_at: z.string(), read_at: z.string().nullable(), })).max(50),
});
export type InboxPage = z.infer<typeof inboxPage>;
export const inboxTarget = z.object({ id: z.uuid(), title: z.string().max(160), summary: z.string().max(160),
  section: z.enum(["organizations", "projects", "design", "meetings", "billing", "subscriptions", "subscription", "support", "files"]),
  href: z.string().regex(/^\/(space|console)\?tab=(organizations|projects|design|meetings|billing|subscriptions|subscription|support|files)&notice=[0-9a-f-]{36}$/),
});
export type InboxTarget = z.infer<typeof inboxTarget>;
export function noticeId(value: unknown) { const parsed = z.uuid().safeParse(value); return parsed.success ? parsed.data : undefined; }
