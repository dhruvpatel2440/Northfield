// Typed data adapter. Screens import only from here, so swapping to Supabase means
// re-implementing these functions without touching components.
import * as d from "./data";
import type { Product, ProductCategory } from "./types";

export const IS_PROTOTYPE_DATA = true;

export const listCaseStudies = (discipline?: "Web" | "Design") =>
  discipline ? d.caseStudies.filter((c) => c.discipline === discipline) : d.caseStudies;
export const getCaseStudy = (slug: string) => d.caseStudies.find((c) => c.slug === slug);

export type ProductSort = "featured" | "price-asc" | "price-desc" | "newest";
export function queryProducts(opts: { q?: string | undefined; category?: ProductCategory | "All" | undefined; sort?: ProductSort | undefined }): Product[] {
  const q = (opts.q ?? "").trim().toLowerCase();
  let list = d.products.filter(
    (p) =>
      (!opts.category || opts.category === "All" || p.category === opts.category) &&
      (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)),
  );
  const sort = opts.sort ?? "featured";
  if (sort === "price-asc") list = [...list].sort((a, b) => a.priceInr - b.priceInr);
  if (sort === "price-desc") list = [...list].sort((a, b) => b.priceInr - a.priceInr);
  if (sort === "newest") list = [...list].sort((a, b) => b.addedOrder - a.addedOrder);
  return list;
}
export const getProduct = (slug: string) => d.products.find((p) => p.slug === slug);
export const productCategories: ProductCategory[] = ["Café", "Festival", "Wedding", "Campus"];

export const listPlans = () => d.plans;
export const space = { projects: d.spaceProjects, meetings: d.meetings, files: d.files, messages: d.messages, invoices: d.invoices.slice(0, 2), orders: d.orders };
export const consoleData = { leads: d.leads, orgs: d.orgs, invoices: d.invoices, audit: d.audit, projects: d.spaceProjects, orders: d.orders, products: d.products, caseStudies: d.caseStudies, meetings: d.meetings, messages: d.messages };

export const formatInr = (n: number) => "₹" + n.toLocaleString("en-IN");
