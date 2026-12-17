import { z } from "zod";

const message = z.string().trim().min(1).max(4000);
const common = { organization: z.uuid(), requestKey: z.uuidv4() };
export const spaceAction = z.discriminatedUnion("action", [
  z.strictObject({ ...common, action: z.literal("ticket"), title: z.string().trim().min(2).max(160), body: message.min(10) }),
  z.strictObject({ ...common, action: z.literal("care_request"), capability: z.enum(["care_updates","care_priority"]), title: z.string().trim().min(2).max(160), body: message.min(10) }),
  z.strictObject({ ...common, action: z.literal("comment"), record: z.uuid(), body: message }),
  z.strictObject({ ...common, action: z.literal("feedback"), record: z.uuid(), revision: z.number().int().positive(), body: message }),
  z.strictObject({ ...common, action: z.literal("approve"), record: z.uuid(), revision: z.number().int().positive() }),
]);
export type SpaceAction = z.infer<typeof spaceAction>;
export type SpaceData = {
  accountId?: string;
  businessName?: string;
  onboarding?: "ready" | "profile_required" | "assignment_required" | "denied" | "founder";
  summary?: { payableInvoices: number | null; plans: { name: string; status: string; paidThrough: string | null }[] | null };
  email: string;
  organizations: { id: string; name: string; role: string }[];
  organization: string | null;
  projects: { id: string; title: string; scope: string; revision: number; status: string; due_date: string | null; preview_url: string | null }[];
  milestones: { id: string; project_id: string; title: string; due_date: string | null; completed: boolean }[];
  updates: { id: string; project_id: string; body: string; revision: number | null; created_at: string }[];
  websites: { id: string; title: string; live_url: string | null; preview_url: string | null; domain_status: string; hosting_status: string; renewal_date: string | null }[];
  feedback: { id: string; project_id: string; revision: number; body: string; created_at: string }[];
  approvals: { id: string; project_id: string; revision: number; created_at: string }[];
  tickets: { id: string; title: string; body: string; care_capability?: "care_updates"|"care_priority"|null; status: string; created_at: string }[];
  comments: { id: string; ticket_id: string; body: string; created_at: string }[];
};
