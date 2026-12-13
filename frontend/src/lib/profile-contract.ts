import { z } from "zod";

export const profileSchema = z.strictObject({
  full_name: z.string().trim().min(2, "Enter your full name.").max(100),
  business_name: z.string().trim().max(120).default(""),
  phone: z.string().trim().max(25).refine(value => !value || (/^[+\d\s()-]{7,25}$/.test(value) && value.replace(/\D/g, "").length >= 7 && value.replace(/\D/g, "").length <= 15), "Enter a valid phone number.").default(""),
  city: z.string().trim().max(100).default(""),
});
export type ClientProfile = z.infer<typeof profileSchema>;
export function readProfile(metadata: Record<string, unknown> = {}): ClientProfile {
  const field = (name: string, limit: number) => typeof metadata[name] === "string" ? metadata[name].slice(0, limit) : "";
  return { full_name: field("full_name", 100), business_name: field("business_name", 120), phone: field("phone", 25), city: field("city", 100) };
}
