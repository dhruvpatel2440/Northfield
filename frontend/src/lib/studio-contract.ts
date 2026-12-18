import { z } from "zod";
import type { CaseStudy } from "./mock/types";
const safeImage = z
  .string()
  .max(2048)
  .refine(
    (value) =>
      value === "" ||
      /^\/media\/[A-Za-z0-9/_.-]+\.(webp|png|jpe?g)$/.test(value) ||
      (() => {
        try {
          const url = new URL(value);
          return (
            url.protocol === "https:" &&
            !url.username &&
            !url.password &&
            !url.search &&
            !url.hash
          );
        } catch {
          return false;
        }
      })(),
    "Use a public HTTPS image without credentials/query parameters, or an existing /media image.",
  );
const lines = z.array(z.string().trim().min(1).max(500)).min(1).max(20);
export const portfolioContent = z.strictObject({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/),
  title: z.string().trim().min(3).max(160),
  discipline: z.enum(["Web", "Design"]),
  sector: z.enum([
    "Café",
    "Retail",
    "Salon",
    "Gym",
    "Restaurant",
    "Student org",
  ]),
  label: z.enum(["Concept work", "Personal work", "Client work"]),
  summary: z.string().trim().min(20).max(1000),
  scope: lines,
  challenge: z.string().trim().min(20).max(4000),
  approach: lines,
  outcome: z.string().trim().min(20).max(4000),
  motif: z.enum([
    "menu",
    "catalogue",
    "inquiry",
    "festival",
    "cafe",
    "wedding",
    "campus",
    "type",
  ]),
  palette: z.strictObject({
    bg: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    ink: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    soft: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
  cover_url: safeImage,
});
const retry = { requestKey: z.uuid(), revision: z.number().int().min(0) };
export const studioAction = z.discriminatedUnion("action", [
  z
    .strictObject({
      ...retry,
      action: z.literal("portfolio"),
      content: portfolioContent,
      published: z.boolean(),
      rights_note: z.string().trim().max(4000),
    })
    .refine(
      (value) => !value.published || value.rights_note.length >= 20,
      "Record the image/content rights and client publishing permission before publishing.",
    ),
  z.strictObject({
    ...retry,
    action: z.literal("settings"),
    accepting_briefs: z.boolean(),
    reason: z.string().trim().min(5).max(500),
  }),
]);
export type PublicCaseStudy = Omit<CaseStudy, "sector"> & { sector: string; cover_url?: string; liveUrl?: string };
export type PortfolioRecord = {
  content: z.infer<typeof portfolioContent>;
  published: boolean;
  rights_note: string;
  revision: number;
};
export type StudioData = {
  portfolio: PortfolioRecord[];
  settings: { accepting_briefs: boolean; revision: number };
  reporting: {
    active_clients: number;
    open_leads: number;
    mrr_paise: number;
    verified_cash_30d_paise: number;
    refunds_30d_paise: number;
    pending_invoices: number;
    as_of: string;
  };
};
