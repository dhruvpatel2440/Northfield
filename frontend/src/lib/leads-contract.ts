import { z } from "zod";
export const leadStages = [
  "new",
  "contacted",
  "qualified",
  "accepted",
  "converted",
  "closed",
] as const;
export type LeadStage = (typeof leadStages)[number];
export const leadTransitions: Record<LeadStage, readonly LeadStage[]> = {
  new: ["contacted", "closed"],
  contacted: ["qualified", "closed"],
  qualified: ["accepted", "closed"],
  accepted: ["closed"],
  converted: [],
  closed: ["contacted"],
};
const base = {
  id: z.uuid(),
  revision: z.number().int().positive(),
  requestKey: z.uuid(),
};
const date = z.union([z.literal(""), z.iso.date()]);
export const leadAction = z.discriminatedUnion("action", [
  z
    .object({
      ...base,
      action: z.literal("update"),
      stage: z.enum(leadStages),
      notes: z.string().max(5000),
      follow_up_date: date,
      reason: z.string().trim().max(500),
    })
    .strict(),
  z
    .object({
      ...base,
      action: z.literal("convert"),
      organization: z.uuid().nullable(),
      client_name: z.string().trim().min(2).max(100),
      company: z.string().trim().min(2).max(100),
      project_title: z.string().trim().min(2).max(160),
      scope: z.string().trim().max(10000),
      due_date: date,
      milestone: z
        .string()
        .trim()
        .max(160)
        .refine((value) => value === "" || value.length >= 2),
      reason: z.string().trim().min(5).max(500),
      access_confirmed: z.literal(true),
    })
    .strict(),
]);
export type LeadRecord = {
  id: string;
  stage: LeadStage;
  notes: string;
  follow_up_date: string | null;
  qualified_at: string | null;
  accepted_at: string | null;
  first_paid_at: string | null;
  organization_id: string | null;
  project_id: string | null;
  revision: number;
  created_at: string;
  updated_at: string;
  payload: {
    name: string;
    email: string;
    business: string;
    service: string;
    details: string;
    budget: string;
    targetDate?: string;
    plan?: string;
  };
  history: {
    action: string;
    created_at: string;
    details: { from_stage?: string; to_stage?: string; reason?: string };
  }[];
};
export type LeadsData = {
  rows: LeadRecord[];
  total: number;
  organizations: { id: string; name: string }[];
};
