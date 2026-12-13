import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { EmptyState, pageMeta } from "@/components/site/Content";
import { TemplateRevealCards } from "@/components/site/TemplateRevealCards";
import { PageIntro } from "@/components/site/PageIntro";
import { useDemoData } from "@/lib/demo-session";
import { queryProducts } from "@/lib/mock/adapter";
import type { ProductCategory } from "@/lib/mock/types";

export const collections = {
  cafe: "Café", festival: "Festival", wedding: "Wedding", campus: "Campus",
} as const satisfies Record<string, ProductCategory>;

export const Route = createFileRoute("/market_/collections/$slug")({
  loader: ({ params }) => {
    const category = collections[params.slug as keyof typeof collections];
    if (!category || !Object.hasOwn(collections, params.slug)) throw notFound();
    return category;
  },
  head: ({loaderData}) => pageMeta(`${loaderData ?? "Template"} collection`, "Explore a Northfield template collection."),
  component: Collection,
});

function Collection() {
  const category = Route.useLoaderData();
  const { hiddenProducts } = useDemoData();
  const products = queryProducts({category}).filter((product) => !hiddenProducts.includes(product.slug));
  return <>
    <PageIntro eyebrow="Northfield Market" title={<>{category} <span className="kit-highlight">collection.</span></>}>
      <Link to="/market" search={{}} className="inline-link"><ArrowLeft size={16} aria-hidden /> All template packs</Link>
    </PageIntro>
    <section className="container-x section-space" aria-label={`${category} templates`}>
      {products.length ? <TemplateRevealCards products={products} /> : <EmptyState title="No packs in this collection">Browse all templates to see what’s available.</EmptyState>}
    </section>
  </>;
}
