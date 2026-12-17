import { z } from "zod";
import { isPhone } from "./validation";

export const bookingTimes = ["11:00", "12:30", "14:00", "16:00", "17:30"] as const;
export const budgetRanges = ["Below ₹5,000", "₹5,000 to ₹15,000", "Above ₹15,000", "Let’s discuss"] as const;

const contact = {
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().max(160).pipe(z.email()),
  consent: z.literal(true),
};

const brief = z.strictObject({
  ...contact,
  business: z.string().trim().min(2).max(100),
  service: z.enum(["web", "design", "both"]),
  details: z.string().trim().min(20).max(2000),
  plan: z.enum(["starter", "growth", "premium"]).optional(),
  budget: z.union([z.literal(""), z.enum(budgetRanges)]),
  targetDate: z.union([z.literal(""), z.iso.date()]),
}).refine((value) => !value.plan || value.service === "web");

const booking = z.strictObject({
  ...contact,
  phone: z.string().trim().max(18).refine((value) => !value || isPhone(value)),
  date: z.iso.date(),
  slot: z.enum(bookingTimes),
});

const envelope = { accountId: z.uuid(), requestKey: z.uuidv4(), website: z.literal("") };
export const intakeSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...envelope, kind: z.literal("brief"), payload: brief }),
  z.strictObject({ ...envelope, kind: z.literal("booking"), payload: booking }),
]);

export function studioDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  return ["year", "month", "day"].map((kind) => parts.find((part) => part.type === kind)?.value).join("-");
}
