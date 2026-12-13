import { z } from "zod";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const FILE_ACCEPT = ".png,.jpg,.jpeg,.webp,.pdf,.zip";
export const fileMetadata = z.strictObject({
  project: z.uuid(), requestKey: z.uuid(),
  name: z.string().trim().min(1).max(160).refine(value => Array.from(value).every(char => char.charCodeAt(0) > 31 && char.charCodeAt(0) !== 127 && char !== "/" && char !== "\\")),
  size: z.number().int().min(1).max(MAX_FILE_BYTES),
  kind: z.enum(["asset", "deliverable"]),
});
export const fileChange = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("publish"), project: z.uuid(), id: z.uuid(), published: z.boolean(), requestKey: z.uuid() }),
  z.strictObject({ action: z.literal("remove"), project: z.uuid(), id: z.uuid(), requestKey: z.uuid() }),
]);
export type ProjectFile = { id: string; name: string; mime: string; size: number; kind: "asset" | "deliverable"; revision: number; published: boolean; created_at: string; mine: boolean };

export function detectProjectFile(name: string, bytes: Uint8Array): string | null {
  const ext = name.toLowerCase().split(".").pop();
  const starts = (...signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  if (ext === "png" && starts(137, 80, 78, 71, 13, 10, 26, 10)) return "image/png";
  if ((ext === "jpg" || ext === "jpeg") && starts(255, 216, 255)) return "image/jpeg";
  if (ext === "webp" && starts(82, 73, 70, 70) && bytes.slice(8, 12).every((byte, i) => byte === [87, 69, 66, 80][i]) && bytes.length >= 12) return "image/webp";
  if (ext === "pdf" && starts(37, 80, 68, 70, 45)) return "application/pdf";
  if (ext === "zip" && (starts(80, 75, 3, 4) || starts(80, 75, 5, 6) || starts(80, 75, 7, 8))) return "application/zip";
  return null;
}
