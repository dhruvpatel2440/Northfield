import { z } from "zod";

export const profileSchema = z.strictObject({
  full_name: z.string().trim().min(2, "Enter your full name.").max(100),
  business_name: z.string().trim().min(1, "Enter your business or organisation name.").max(100),
  phone: z.string().trim().max(25).refine(value => (/^[+\d\s()-]{7,25}$/.test(value) && /^\+?[0-9]{7,15}$/.test(value.replace(/[\s()-]/g, ""))), "Enter a valid phone number.").transform(value => value.replace(/[\s()-]/g, "")),
  city: z.string().trim().max(100).default(""),
});
export type ClientProfile = z.infer<typeof profileSchema>;
export function readProfile(metadata: Record<string, unknown> = {}): ClientProfile {
  const field = (name: string, limit: number) => typeof metadata[name] === "string" ? metadata[name].slice(0, limit) : "";
  return { full_name: field("full_name", 100), business_name: field("business_name", 120), phone: field("phone", 25), city: field("city", 100) };
}
