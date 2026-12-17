import { productPresentation } from "@/lib/template-products";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import {
  EmptyState,
  pageMeta,
  secondaryAction,
} from "@/components/site/Content";
import { TemplateRevealCards } from "@/components/site/TemplateRevealCards";
import { PageIntro } from "@/components/site/PageIntro";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { getPublishedMarket } from "@/lib/portfolio";
import { type ProductSort } from "@/lib/mock/adapter";
import type { ProductCategory } from "@/lib/mock/types";

type MarketFilters = {
  q?: string | undefined;
  category?: ProductCategory | undefined;
  sort?: ProductSort | undefined;
};
const sorting: { value: ProductSort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
];

export const Route = createFileRoute("/market")({
  validateSearch: ({ q, category, sort }): MarketFilters => ({
    q: typeof q === "string" && q ? q.slice(0, 100) : undefined,
    category:
      typeof category === "string" && category.length <= 80
        ? category
        : undefined,
    sort: sorting.find(({ value }) => value === sort)?.value,
  }),
  head: () =>
    pageMeta(
      "Northfield Market",
      "Browse sample Canva template packs for cafés, festivals, weddings and student teams.",
    ),
  loader: () => getPublishedMarket(),
  staleTime: 0,
  component: Market,
});

function Market() {
  const { q, category, sort } = Route.useSearch();
  const go = Route.useNavigate();
  const catalog = Route.useLoaderData();
  const productCategories = [...new Set(catalog.map((item) => item.category))];
  const collectionLinks = [
    ...new Map(
      catalog.map((item) => [
        item.collection_slug,
        [item.collection_slug, item.category] as const,
      ]),
    ).values(),
  ];
  const products = catalog
    .map(productPresentation)
    .filter(
      (product) =>
        (!category || product.category === category) &&
        (!q ||
          [product.name, product.description, product.category]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase())),
    );
  if (sort === "price-asc" || sort === "price-desc")
    products.sort((a, b) =>
      sort === "price-asc" ? a.priceInr - b.priceInr : b.priceInr - a.priceInr,
    );
  if (sort === "newest") products.sort((a, b) => b.addedOrder - a.addedOrder);
  const update = (patch: Partial<MarketFilters>) =>
    void go({ search: (prior) => ({ ...prior, ...patch }), replace: true });

  return (
    <>
      <PageIntro
        eyebrow="Northfield Market"
        title={
          <>
            <HeadingReveal text="Good design." />
            <br />
            <span className="kit-highlight">
              <HeadingReveal text="Ready to use." accent delay={0.2} />
            </span>
          </>
        }
      >
        Editable Canva packs for cafés, events and campus teams.
        <nav
          aria-label="Template collections"
          className="collection-nav mt-6 flex flex-wrap gap-2"
        >
          {collectionLinks.map(([slug, label]) => (
            <Link key={slug} to="/market/collections/$slug" params={{ slug }}>
              {label} <ArrowUpRight size={14} aria-hidden />
            </Link>
          ))}
        </nav>
      </PageIntro>
      <section
        className="container-x section-space"
        aria-label="Template catalogue"
      >
        <div className="grid gap-4 rounded-lg border border-rule bg-carbon p-4 sm:grid-cols-3 sm:p-5">
          <label className="field">
            Search templates
            <input
              type="search"
              value={q ?? ""}
              onChange={(event) =>
                update({ q: event.target.value || undefined })
              }
              placeholder="e.g. café or posters"
              maxLength={100}
            />
          </label>
          <label className="field">
            Category
            <select
              value={category ?? ""}
              onChange={(event) =>
                update({
                  category: productCategories.find(
                    (item) => item === event.target.value,
                  ),
                })
              }
            >
              <option value="">All categories</option>
              {productCategories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Sort by
            <select
              value={sort ?? "featured"}
              onChange={(event) =>
                update({
                  sort: sorting.find(
                    (item) => item.value === event.target.value,
                  )?.value,
                })
              }
            >
              {sorting.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p
          className="mb-6 mt-5 text-sm text-muted-foreground"
          aria-live="polite"
        >
          {products.length} {products.length === 1 ? "pack" : "packs"} ·{" "}
          {catalog
            ? "INR · availability shown at checkout"
            : "Loading current prices"}
        </p>
        {products.length ? (
          <TemplateRevealCards products={products} />
        ) : (
          <EmptyState title="No packs match these filters">
            <p>Try a broader search or clear the category.</p>
            <button
              className={secondaryAction}
              onClick={() => void go({ search: {}, replace: true })}
            >
              Clear all filters
            </button>
          </EmptyState>
        )}
      </section>
    </>
  );
}
