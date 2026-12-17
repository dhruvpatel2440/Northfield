import { productPresentation } from "@/lib/template-products";
import { ProductArtwork } from "@/components/site/ProductArtwork";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Maximize2, X } from "lucide-react";
import { useRef } from "react";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { pageMeta, primaryAction } from "@/components/site/Content";
import { addToCart, useTemplateCart } from "@/lib/template-cart";
import { formatInr } from "@/lib/mock/adapter";
import { getPublishedMarket } from "@/lib/portfolio";

export const Route = createFileRoute("/market_/$slug")({
  staleTime: 0,
  loader: async ({ params }) => {
    const entry = (await getPublishedMarket()).find(
      (item) => item.slug === params.slug,
    );
    if (!entry) throw notFound();
    return { product: productPresentation(entry), entry };
  },
  head: ({ loaderData }) =>
    loaderData
      ? pageMeta(loaderData.product.name, loaderData.product.description)
      : {},
  component: ProductDetail,
});

function ProductDetail() {
  const { product, entry } = Route.useLoaderData();
  const demo = useTemplateCart();
  const inCart = demo.cart.includes(product.slug);
  const preview = useRef<HTMLDialogElement>(null);
  return (
    <article className="container-x section-space product-detail">
      <Link to="/market" search={{}} className="inline-link mb-6">
        <ArrowLeft size={17} aria-hidden /> All templates
      </Link>
      {
        <div className="product-layout">
          <div className="product-information min-w-0">
            <p className="eyebrow mb-3">{product.category} · Canva templates</p>
            <h1 className="display-lg kit-heading text-balance">
              <span className="kit-highlight">
                <HeadingReveal key={product.slug} text={product.name} accent />
              </span>
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              {product.description}
            </p>
            <p className="mt-5 font-display text-3xl text-primary">
              {formatInr(product.priceInr)}{" "}
              <span className="text-sm text-muted-foreground">
                INR ·{" "}
                {entry?.sale_enabled
                  ? "available for checkout"
                  : "delivery setup pending"}
              </span>
            </p>
            <dl className="mt-6 grid gap-4 border-y border-rule py-5 sm:grid-cols-2">
              {[
                ["Includes", product.count + " editable layouts"],
                ["Sizes", product.dimensions],
                [
                  "Canva",
                  product.canva === "Free"
                    ? "Works with Canva Free"
                    : "Some elements require Canva Pro",
                ],
                [
                  "Licence version",
                  entry.license_version || "Final licence pending",
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm font-semibold">{label}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <details className="mt-4 rounded-lg border border-rule p-4">
              <summary className="cursor-pointer font-medium">
                License and support
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">
                {entry?.terms ||
                  "The studio is preparing the final template and sale terms. Checkout remains closed until delivery is ready."}
              </p>
              <Link
                to="/start"
                search={{ service: "design" }}
                className="inline-link mt-2"
              >
                Request custom design <ArrowRight size={15} aria-hidden />
              </Link>
            </details>
            <div className="product-purchase mt-6" aria-live="polite">
              {inCart ? (
                <Link to="/cart" className={primaryAction}>
                  View cart <ArrowRight size={17} aria-hidden />
                </Link>
              ) : (
                <button
                  type="button"
                  className={primaryAction}
                  disabled={demo.cart.length >= 12}
                  onClick={() => addToCart(product.slug)}
                >
                  {demo.cart.length >= 12 ? "Cart limit reached · 12 packs" : "Add to cart"} <ArrowRight size={17} aria-hidden />
                </button>
              )}
            </div>
          </div>
          <figure className="product-artwork">
            <div className="product-artwork-heading">
              <span>Northfield Market</span>
              <span>Cover preview</span>
            </div>
            <button
              type="button"
              className="product-artwork-open"
              aria-label={`Enlarge ${product.name} artwork`}
              onClick={() => preview.current?.showModal()}
            >
              <ProductArtwork product={product} />
              <span className="product-zoom-label">
                <Maximize2 size={16} aria-hidden /> Enlarge artwork
              </span>
            </button>
            <figcaption>
              <span>{product.count} editable layouts</span>
              <span>{product.category} collection</span>
            </figcaption>
          </figure>
        </div>
      }
      <dialog
        ref={preview}
        className="product-artwork-dialog"
        aria-label={`${product.name} artwork preview`}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="product-dialog-heading">
          <h2>{product.name}</h2>
          <button
            type="button"
            aria-label="Close artwork preview"
            onClick={() => preview.current?.close()}
          >
            <X size={22} aria-hidden />
          </button>
        </div>
        <ProductArtwork product={product} />
        <p>Cover preview · {product.count} editable layouts</p>
        {product.previews?.map((src, index) => (
          <img
            key={src}
            src={src}
            alt={`${product.name} preview ${index + 1}`}
            className="mt-4 h-auto w-full"
            loading="lazy"
          />
        ))}
      </dialog>
    </article>
  );
}
