import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { EmptyState, pageMeta } from "@/components/site/Content";
import { TemplateRevealCards } from "@/components/site/TemplateRevealCards";
import { PageIntro } from "@/components/site/PageIntro";
import { getPublishedMarket } from "@/lib/portfolio";
import { queryProducts } from "@/lib/mock/adapter";
import type { ProductCategory } from "@/lib/mock/types";

export const collections = {
  cafe: "Café", festival: "Festival", wedding: "Wedding", campus: "Campus",
} as const satisfies Record<string, ProductCategory>;

export const Route = createFileRoute("/market_/collections/$slug")({
  staleTime: 0,
  loader: async ({ params }) => {
    const category = collections[params.slug as keyof typeof collections];
    if (!category || !Object.hasOwn(collections, params.slug)) throw notFound();
    return { category, catalog: await getPublishedMarket() };
  },
  head: ({loaderData}) => pageMeta(`${loaderData?.category ?? "Template"} collection`, "Explore a Northfield template collection."),
  component: Collection,
});

function Collection() {
  const { category, catalog } = Route.useLoaderData();
  const products = queryProducts({category}).flatMap(product => { const entry = catalog.find(item => item.slug === product.slug); return entry ? [{ ...product, priceInr: entry.price_paise / 100 }] : []; });
  return <>
    <PageIntro eyebrow="Northfield Market" title={<>{category} <span className="kit-highlight">collection.</span></>}>
      <Link to="/market" search={{}} className="inline-link"><ArrowLeft size={16} aria-hidden /> All template packs</Link>
    </PageIntro>
    <section className="container-x section-space" aria-label={`${category} templates`}>
      {products.length ? <TemplateRevealCards products={products} /> : <EmptyState title="No packs in this collection">Browse all templates to see what’s available.</EmptyState>}
    </section>
  </>;
}
