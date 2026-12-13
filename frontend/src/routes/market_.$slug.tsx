import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Maximize2, X } from "lucide-react";
import { useRef } from "react";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { ArtCover } from "@/components/site/ArtCover";
import { EmptyState, pageMeta, primaryAction } from "@/components/site/Content";
import { addToCart, useDemoData } from "@/lib/demo-session";
import { formatInr, getProduct } from "@/lib/mock/adapter";
import { useCatalog } from "@/lib/use-catalog";

export const Route = createFileRoute("/market_/$slug")({
  loader: ({ params }) => {
    const product = getProduct(params.slug);
    if (!product) throw notFound();
    return product;
  },
  head: ({ loaderData }) => loaderData ? pageMeta(loaderData.name, loaderData.description) : {},
  component: ProductDetail,
});

function ProductDetail() {
  const previewProduct = Route.useLoaderData();
  const { catalog } = useCatalog();
  const entry = catalog?.find(item => item.slug === previewProduct.slug);
  const product = { ...previewProduct, priceInr: entry ? entry.price_paise / 100 : previewProduct.priceInr };
  const demo = useDemoData();
  const hidden = !!catalog && !entry;
  const inCart = demo.cart.includes(product.slug);
  const preview = useRef<HTMLDialogElement>(null);
  return (
    <article className="container-x section-space product-detail">
      <Link to="/market" search={{}} className="inline-link mb-6"><ArrowLeft size={17} aria-hidden /> All templates</Link>
      {hidden ? <EmptyState title="Pack unavailable">This pack is not in the current public catalogue.</EmptyState> : (
        <div className="product-layout">
          <div className="product-information min-w-0">
            <p className="eyebrow mb-3">{product.category} · Canva templates</p>
            <h1 className="display-lg kit-heading text-balance"><span className="kit-highlight"><HeadingReveal key={product.slug} text={product.name} accent /></span></h1>
            <p className="mt-4 text-lg text-muted-foreground">{product.description}</p>
            <p className="mt-5 font-display text-3xl text-primary">{formatInr(product.priceInr)} <span className="text-sm text-muted-foreground">INR · {entry?.sale_enabled ? "available for checkout" : "delivery setup pending"}</span></p>
            <dl className="mt-6 grid gap-4 border-y border-rule py-5 sm:grid-cols-2">
              {[["Includes", product.count + " editable layouts"], ["Sizes", product.dimensions], ["Canva", product.canva === "Free" ? "Works with Canva Free" : "Some elements require Canva Pro"], ["Sample license", product.license]].map(([label, value]) => (
                <div key={label}><dt className="text-sm font-semibold">{label}</dt><dd className="mt-1 text-sm text-muted-foreground">{value}</dd></div>
              ))}
            </dl>
            <details className="mt-4 rounded-lg border border-rule p-4"><summary className="cursor-pointer font-medium">License and support</summary>
              <p className="mt-3 text-sm text-muted-foreground">{entry?.terms || "The studio is preparing the final template and sale terms. Checkout remains closed until delivery is ready."}</p>
              <Link to="/start" search={{ service: "design" }} className="inline-link mt-2">Request custom design <ArrowRight size={15} aria-hidden /></Link>
            </details>
            <div className="product-purchase mt-6" aria-live="polite">
              {inCart ? <Link to="/cart" className={primaryAction}>View cart <ArrowRight size={17} aria-hidden /></Link>
                : <button type="button" className={primaryAction} onClick={() => addToCart(product.slug)}>Add to cart <ArrowRight size={17} aria-hidden /></button>}
            </div>
          </div>
          <figure className="product-artwork">
            <div className="product-artwork-heading"><span>Northfield Market</span><span>Cover preview</span></div>
            <button type="button" className="product-artwork-open" aria-label={`Enlarge ${product.name} artwork`} onClick={() => preview.current?.showModal()}>
              <ArtCover title={product.name} motif={product.motif} palette={product.palette} />
              <span className="product-zoom-label"><Maximize2 size={16} aria-hidden /> Enlarge artwork</span>
            </button>
            <figcaption><span>{product.count} editable layouts</span><span>{product.category} collection</span></figcaption>
          </figure>
        </div>
      )}
      <dialog ref={preview} className="product-artwork-dialog" aria-label={`${product.name} artwork preview`} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div className="product-dialog-heading"><h2>{product.name}</h2><button type="button" aria-label="Close artwork preview" onClick={() => preview.current?.close()}><X size={22} aria-hidden /></button></div>
        <ArtCover title={product.name} motif={product.motif} palette={product.palette} />
        <p>Cover preview · {product.count} editable layouts in the sample pack</p>
      </dialog>
    </article>
  );
}
