import { z } from "zod";
import type { Product } from "./mock/types";

export const motifs = [
  "menu",
  "catalogue",
  "inquiry",
  "festival",
  "cafe",
  "wedding",
  "campus",
  "type",
] as const;
export const publicProductMedia = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    if (value === "") return true;
    if (/^\/media\/[A-Za-z0-9_/-]+\.(png|jpe?g|webp)$/i.test(value))
      return true;
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        /^\/storage\/v1\/object\/public\/northfield-template-previews\/[A-Za-z0-9_/-]+\.(png|jpe?g|webp)$/i.test(
          url.pathname,
        )
      );
    } catch {
      return false;
    }
  }, "Use a public /media image or a public northfield-template-previews image URL.");
export const productContent = z.strictObject({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(10).max(2000),
  category: z.string().trim().min(2).max(80),
  collection_slug: z.string().regex(/^[a-z0-9-]{2,80}$/),
  price_paise: z.number().int().min(100).max(100000000),
  thumbnail: publicProductMedia,
  previews: z.array(publicProductMedia.refine((value) => value !== "")).max(6),
  motif: z.enum(motifs),
  count: z.number().int().min(1).max(10000),
  dimensions: z.string().trim().min(1).max(300),
  canva: z.enum(["Free", "Pro elements"]),
  license_version: z.string().trim().max(100),
  terms: z.string().trim().max(4000),
  rights_note: z.string().trim().max(1000),
  rights_confirmed: z.boolean(),
  media_public_confirmed: z.boolean(),
  delivery_url: z.string().trim().max(2000).refine(value=>{
    if(!value)return true;
    try {const url=new URL(value);return url.protocol==="https:"&&["canva.com","www.canva.com"].includes(url.hostname)&&!url.username&&!url.password&&!url.hash&&/^\/design\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?$/.test(url.pathname);}catch{return false;}
  },"Use a secure Canva design delivery link."),
});
const productKey = {
  slug: z.string().regex(/^[a-z0-9-]{2,80}$/),
  requestKey: z.uuid(),
};
export const productMutation = z.discriminatedUnion("action", [
  z.strictObject({
    ...productKey,
    action: z.literal("create_product"),
    content: productContent,
  }),
  z.strictObject({
    ...productKey,
    action: z.literal("save_product"),
    revision: z.number().int().positive(),
    content: productContent,
  }),
  z.strictObject({
    ...productKey,
    action: z.enum([
      "publish_product",
      "unpublish_product",
      "enable_product_sale",
      "disable_product_sale",
      "archive_product",
      "delete_product",
    ]),
    revision: z.number().int().positive(),
    confirmed: z.literal(true),
  }),
]);
export const publicProductSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,80}$/),
  title: z.string(),
  price_paise: z.number().int().positive(),
  sale_enabled: z.boolean(),
  license_version: z.string(),
  terms: z.string(),
  description: z.string(),
  category: z.string(),
  collection_slug: z.string(),
  thumbnail: publicProductMedia,
  previews: z.array(publicProductMedia),
  motif: z.enum(motifs),
  count: z.number().int().nonnegative(),
  dimensions: z.string(),
  canva: z.enum(["Free", "Pro elements"]),
  palette: z.object({
    bg: z.string(),
    ink: z.string(),
    accent: z.string(),
    soft: z.string(),
  }),
  created_at: z.string(),
  added_order: z.number(),
});
export type PublicProduct = z.infer<typeof publicProductSchema>;
export type ManagedProduct = PublicProduct & {
  published: boolean;
  archived_at: string | null;
  revision: number;
  rights_note: string;
  rights_confirmed: boolean;
  media_public_confirmed: boolean;
  delivery_url: string;
};
export function productPresentation(product: PublicProduct): Product {
  return {
    slug: product.slug,
    name: product.title,
    description: product.description,
    category: product.category,
    count: product.count,
    priceInr: product.price_paise / 100,
    dimensions: product.dimensions,
    canva: product.canva,
    license: product.terms,
    motif: product.motif,
    palette: product.palette,
    addedOrder: product.added_order,
    thumbnail: product.thumbnail,
    previews: product.previews,
    collection: product.collection_slug,
  };
}
