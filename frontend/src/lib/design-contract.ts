import { z } from "zod";

export const designStates = [
  "requested",
  "scope_confirmed",
  "awaiting_payment",
  "in_progress",
  "awaiting_review",
  "revision_requested",
  "approved",
  "delivered",
  "closed",
  "cancelled",
] as const;
export const DESIGN_BRIEF_CHARACTERS = 100000;
export const DESIGN_REQUEST_BYTES = 1250000;
const common = { organization: z.uuid().optional(), requestKey: z.uuid() };
const requestFields = {
  ...common,
  action: z.literal("request"),
  title: z.string().trim().min(3).max(160),
  brief: z
    .string()
    .refine(
      (value) => Array.from(value.trim()).length >= 20,
      "Describe the design in at least 20 characters.",
    )
    .refine(
      (value) => Array.from(value).length <= DESIGN_BRIEF_CHARACTERS,
      "This brief exceeds the technical limit of 100,000 characters. Your draft is preserved; shorten it or attach a supporting document.",
    ),
  deadline: z.iso.date(),
};
const record = {
  ...common,
  id: z.uuid(),
  revision: z.number().int().positive(),
};
const reason = z.string().trim().min(5).max(4000);
export const designAction = z.discriminatedUnion("action", [
  z.discriminatedUnion("mode", [
    z.strictObject({
      ...requestFields,
      mode: z.literal("existing").optional(),
      project: z.uuid(),
    }),
    z.strictObject({ ...requestFields, mode: z.literal("standalone") }),
  ]),
  z.strictObject({
    ...record,
    action: z.literal("quote"),
    scope: z.string().trim().min(20).max(10000),
    amount_paise: z
      .number()
      .int()
      .min(0)
      .max(100000000)
      .refine((value) => value === 0 || value >= 100),
    revisions: z.number().int().min(0).max(30),
    terms: z.string().trim().min(20).max(4000),
    deadline: z.iso.date(),
  }),
  z.strictObject({
    ...record,
    action: z.literal("accept"),
    confirmed: z.literal(true),
  }),
  z.strictObject({ ...record, action: z.literal("start") }),
  z.strictObject({
    ...record,
    action: z.literal("draft"),
    file: z.uuid(),
    body: reason,
  }),
  z.strictObject({
    ...record,
    action: z.literal("revise"),
    version: z.number().int().positive(),
    body: reason,
  }),
  z.strictObject({
    ...record,
    action: z.literal("approve"),
    version: z.number().int().positive(),
    confirmed: z.literal(true),
  }),
  z.strictObject({
    ...record,
    action: z.literal("deliver"),
    file: z.uuid(),
    body: reason,
  }),
  z.strictObject({ ...record, action: z.literal("close") }),
  z.strictObject({
    ...record,
    action: z.literal("cancel"),
    body: reason,
    confirmed: z.literal(true),
  }),
]);
export type DesignAction = z.infer<typeof designAction>;
export type DesignRequest = {
  id: string;
  organization_id: string;
  project_id: string;
  request_mode?: "existing" | "standalone";
  title: string;
  brief: string;
  deadline: string;
  status: (typeof designStates)[number];
  revision: number;
  scope_version: number;
  draft_version: number;
  scope: string;
  terms: string;
  amount_paise: number;
  included_revisions: number;
  used_revisions: number;
  invoice_id: string | null;
  invoice_status: string | null;
  accepted_by: string | null;
  accepted_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  final_file_id: string | null;
  created_at: string;
  history: {
    id: string;
    action: string;
    body: string;
    scope_version: number;
    draft_version: number;
    file_id: string | null;
    created_at: string;
    snapshot: Record<string, unknown>;
  }[];
};
export type DesignData = {
  organization?: string | null;
  rows: DesignRequest[];
  total: number;
  owner: boolean;
  projects: {
    id: string;
    title: string;
    organization_id: string;
    published: boolean;
  }[];
  organizations: { id: string; name: string }[];
};
