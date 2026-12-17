import { z } from "zod";
const common = {
  id: z.uuid(),
  revision: z.number().int().positive(),
  requestKey: z.uuid(),
};
const schedule = {
  ...common,
  title: z.string().trim().min(3).max(160),
  starts_at: z.iso.datetime(),
  ends_at: z.iso.datetime(),
  meet_url: z
    .string()
    .regex(/^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/),
};
const invitationMinute = z.iso
  .datetime()
  .refine(
    (value) => Date.parse(value) % 60000 === 0,
    "Choose a time to the nearest minute.",
  );
const invitation = {
  requestKey: z.uuid(),
  title: z.string().trim().min(3).max(160),
  agenda: z.string().max(4000),
  starts_at: invitationMinute,
  ends_at: invitationMinute,
  project: z.uuid().optional(),
  confirmed: z.literal(true),
};
export const meetingAction = z.discriminatedUnion("action", [
  z.strictObject({
    ...invitation,
    action: z.literal("invite_founder"),
    recipient: z.uuid().optional(),
  }),
  z.strictObject({
    ...invitation,
    action: z.literal("invite_client"),
    recipient: z.uuid(),
    organization: z.uuid(),
  }),
  z.strictObject({ ...common, action: z.literal("invitation_accept") }),
  z.strictObject({
    ...common,
    action: z.literal("invitation_decline"),
    reason: z.string().trim().min(3).max(1000),
  }),
  z.strictObject({
    ...common,
    action: z.literal("propose"),
    starts_at: invitationMinute,
    ends_at: invitationMinute,
    reason: z.string().trim().min(3).max(1000),
  }),
  z.object({ ...schedule, action: z.literal("confirm") }).strict(),
  z.object({ ...schedule, action: z.literal("reschedule") }).strict(),
  z
    .object({
      ...common,
      action: z.literal("cancel"),
      reason: z.string().trim().min(3).max(1000).optional(),
    })
    .strict(),
  z.object({ ...common, action: z.literal("complete") }).strict(),
  z
    .object({
      ...common,
      action: z.literal("notes"),
      private_notes: z.string().max(5000),
      shared_notes: z.string().max(5000),
      notes_published: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...common,
      action: z.literal("request_change"),
      reason: z.string().trim().min(3).max(1000),
      proposed_start_at: z.iso.datetime(),
    })
    .strict(),
]);
export type MeetingData = {
  rows: Meeting[];
  actor_id?: string;
  organization?: string | null;
  profile?: {
    full_name: string;
    email: string;
    phone: string;
    business_name: string;
  };
  founders?: { id: string; name: string }[];
  organizations?: { id: string; name: string }[];
  recipients?: { id: string; name: string; organization_id: string }[];
  projects?: { id: string; title: string; organization_id: string }[];
};
export type Meeting = {
  initiator_id?: string | null;
  recipient_id?: string | null;
  client_id?: string | null;
  organization_id?: string | null;
  project_id?: string | null;
  agenda?: string;
  requested_end_at?: string | null;
  invitation_state?:
    "legacy" | "pending" | "accepted" | "declined" | "cancelled";
  response_due_id?: string | null;
  invitation_version?: number;
  id: string;
  request_id: string;
  title: string;
  status: "requested" | "confirmed" | "cancelled" | "complete";
  revision: number;
  requested_start_at: string;
  starts_at: string | null;
  ends_at: string | null;
  meet_url: string | null;
  contact_name: string | null;
  contact_email: string | null;
  phone: string | null;
  private_notes: string | null;
  shared_notes: string;
  notes_published: boolean;
  change_request: string;
  proposed_start_at: string | null;
  history: {
    action: string;
    revision: number;
    created_at: string;
    details: { starts_at: string | null; previous_start: string | null };
  }[];
};
export const meetingTime = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value)) + " IST";
export function indiaInput(value: string) {
  return new Date(new Date(value).getTime() + 330 * 60000)
    .toISOString()
    .slice(0, 16);
}
export function indiaUtc(value: string) {
  return new Date(value + ":00+05:30").toISOString();
}
