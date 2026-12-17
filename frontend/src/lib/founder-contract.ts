import { z } from "zod";
const base = { requestKey: z.uuid() };
const org = { ...base, organization: z.uuid() };
const project = { ...org, record: z.uuid(), revision: z.number().int().positive() };
const title = z.string().trim().min(2).max(160);
const body = z.string().trim().min(1).max(4000);
const date = z.union([z.iso.date(), z.literal("")]);
const preview = z.union([z.literal(""), z.url().max(2048).refine(value => { try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password; } catch { return false; } }, "Use a secure HTTPS preview link without credentials.")]);
export const founderAction = z.discriminatedUnion("action", [
  z.strictObject({ ...base, action: z.literal("create_client"), organization: z.uuid().nullable(), name: z.string().trim().min(2).max(100), email: z.string().trim().toLowerCase().max(160).pipe(z.email()), phone: z.string().trim().max(40), company: z.string().trim().max(100), role: z.enum(["owner", "member"]) }),
  z.strictObject({ ...org, action: z.literal("remove_client"), record: z.uuid() }),
  z.strictObject({ ...org, action: z.literal("save_client"), record: z.uuid(), name: z.string().trim().min(2).max(100), phone: z.string().trim().max(40), company: z.string().trim().max(100) }),
  z.strictObject({ ...base, action: z.literal("create_organization"), name: z.string().trim().min(2).max(100) }),
  z.strictObject({ ...org, action: z.literal("add_client"), email: z.string().trim().toLowerCase().max(160).pipe(z.email()), role: z.enum(["owner", "member"]) }),
  z.strictObject({ ...org, action: z.literal("create_project"), title, scope: z.string().trim().max(10000), due_date: date, published: z.boolean().default(false), preview_url: preview.default("") }),
  z.strictObject({ ...project, action: z.literal("save_project"), title, scope: z.string().trim().max(10000), due_date: date, status: z.enum(["planning", "in_progress", "review", "complete"]), published: z.boolean(), preview_url: preview.optional() }),
  z.strictObject({ ...project, action: z.literal("add_milestone"), title, due_date: date }),
  z.strictObject({ ...org, action: z.literal("set_milestone"), record: z.uuid(), completed: z.boolean() }),
  z.strictObject({ ...project, action: z.literal("publish_update"), body, published: z.boolean() }),
  z.strictObject({ ...org, action: z.literal("reply_ticket"), record: z.uuid(), body, status: z.enum(["open", "in_progress", "resolved", "closed"]) }),
]);
export type FounderAction = z.infer<typeof founderAction>;
export type FounderData = {
  clients: { id: string; organization_id: string; name: string; email: string; phone: string; company: string; role: string; connected: boolean }[];
  organizations: { id: string; name: string }[];
  memberships: { user_id: string; organization_id: string; role: string; email: string }[];
  projects: { id: string; organization_id: string; title: string; scope: string; revision: number; status: string; published: boolean; due_date: string | null; preview_url: string | null }[];
  feedback: { id: string; organization_id: string; project_id: string; actor_id: string; actor_email: string; revision: number; body: string; created_at: string }[];
  approvals: { id: string; organization_id: string; project_id: string; actor_id: string; actor_email: string; revision: number; created_at: string }[];
  milestones: { id: string; organization_id: string; project_id: string; title: string; completed: boolean; due_date: string | null }[];
  updates: { id: string; project_id: string; body: string; published: boolean; revision: number | null; created_at: string }[];
  tickets: { id: string; organization_id: string; title: string; body: string; care_capability?: "care_updates"|"care_priority"|null; status: string }[];
  comments: { id: string; ticket_id: string; body: string; created_at: string }[];
  audit: { id: string; actor_id: string; action: string; record_id: string; organization_id: string; created_at: string }[];
};
