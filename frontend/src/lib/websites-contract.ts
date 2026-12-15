import { z } from "zod";
export function safeWebsiteUrl(value: string | null | undefined) {
 if (!value || value.length > 2048 || !/^https:\/\/[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][^\s<>"\\]*)?$/.test(value) || [...value].some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return undefined;
 try { const url = new URL(value); return url.protocol === "https:" && !url.username && !url.password ? url.href : undefined; } catch { return undefined; }
}
const url = z.string().trim().max(2048).refine(value => value === "" || !!safeWebsiteUrl(value), "Use a valid HTTPS URL without credentials.");
export const websiteFields = z.object({ title: z.string().trim().min(2).max(160), live_url: url, preview_url: url, domain_status: z.string().trim().min(2).max(160), hosting_status: z.string().trim().min(2).max(160), renewal_date: z.union([z.literal(""), z.iso.date()]), published: z.boolean() });
export const websiteAction = websiteFields.extend({ action: z.literal("save"), organization: z.uuid(), id: z.uuid().nullable(), revision: z.number().int().positive().nullable(), requestKey: z.uuid() }).strict().refine(value => value.id === null ? value.revision === null : value.revision !== null, "An existing website requires its revision.");
export type WebsiteRecord = z.infer<typeof websiteFields> & { id: string; organization_id: string; revision: number; updated_at: string };
export type WebsitesData = { rows: (Omit<WebsiteRecord,"live_url"|"preview_url"|"renewal_date"> & { live_url: string | null; preview_url: string | null; renewal_date: string | null })[]; organizations: { id: string; name: string }[] };
