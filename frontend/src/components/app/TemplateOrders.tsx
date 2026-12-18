import { DocumentDownloads } from "./DocumentDownloads";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CartScreen } from "../site/LiveCheckout";
import { ProductArtwork } from "../site/ProductArtwork";
import { TemplateRevealCards } from "../site/TemplateRevealCards";
import { ArtCover } from "../site/ArtCover";
import { primaryAction, secondaryAction } from "../site/Content";
import { Panel } from "./Workspace";
import {
  RecordPages,
  WorkspaceBoard,
  useListPreference,
} from "./WorkspaceLayout";
import { RetainedViews } from "./RetainedViews";
import { InvoiceSummary, bankDate } from "./Billing";
import { ProofLinks, WorkspaceCheckoutLink } from "./PaymentWidgets";
import { useCatalog } from "@/lib/use-catalog";
import {
  productPresentation,
  publicProductMedia,
} from "@/lib/template-products";
import { addToCart, cartLimit, useTemplateCart } from "@/lib/template-cart";
import { money, type BillingData } from "@/lib/billing-contract";

type Pack = {
  slug: string;
  title: string;
  license_version: string;
  terms: string;
  purchased_at: string;
  invoice_id: string;
  invoice_number: string;
  thumbnail: string;
  motif: Parameters<typeof ArtCover>[0]["motif"];
  palette: Parameters<typeof ArtCover>[0]["palette"];
  asset_available: boolean;
};
type PurchasePage = Pick<
  BillingData,
  "invoices" | "attempts" | "proofs" | "refunds"
> & { library: Pack[]; total: number };
function usePurchases(view: "orders" | "library", q: string, offset: number) {
  const [data, setData] = useState<PurchasePage>(),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [revision, setRevision] = useState(0);
  const sequence = useRef(0);
  useEffect(() => {
    const controller = new AbortController(),
      current = ++sequence.current;
    setLoading(true);
    setError("");
    fetch(
      "/api/billing?" +
        new URLSearchParams({ buyer: view, q, offset: String(offset) }),
      { cache: "no-store", signal: controller.signal },
    )
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) {
          if ([401, 403].includes(response.status)) setData(undefined);
          throw new Error(result.message ?? "Purchases unavailable.");
        }
        if (current === sequence.current) setData(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted && current === sequence.current)
          setError(
            error instanceof Error
              ? error.message
              : "Could not load purchases.",
          );
      })
      .finally(() => {
        if (!controller.signal.aborted && current === sequence.current)
          setLoading(false);
      });
    return () => {
      controller.abort();
      sequence.current++;
    };
  }, [view, q, offset, revision]);
  return {
    data,
    error,
    loading,
    refresh: () => setRevision((value) => value + 1),
  };
}
function BatchControls({
  offset,
  total,
  loading,
  onChange,
}: {
  offset: number;
  total: number;
  loading: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <nav
      aria-label="Purchase result pages"
      className="my-4 flex flex-wrap items-center gap-3"
    >
      <button
        type="button"
        className={secondaryAction}
        disabled={loading || offset === 0}
        onClick={() => onChange(Math.max(0, offset - 12))}
      >
        Previous results
      </button>
      <p className="text-sm">
        {total ? offset + 1 : 0}–{Math.min(offset + 12, total)} of {total}
      </p>
      <button
        type="button"
        className={secondaryAction}
        disabled={loading || offset + 12 >= total}
        onClick={() => onChange(offset + 12)}
      >
        Next results
      </button>
    </nav>
  );
}
export function TemplateBrowse() {
  const { catalog, error, refresh } = useCatalog(),
    { cart } = useTemplateCart();
  const [q, setQ] = useListPreference<string>("template-search", ""),
    [category, setCategory] = useListPreference<string>(
      "template-category",
      "",
    ),
    [offset, setOffset] = useState(0),
    [selected, setSelected] = useState("");
  const items = (catalog ?? []).filter(
    (item) =>
      (!category || item.category === category) &&
      (!q ||
        [item.title, item.description, item.category]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())),
  );
  const page = items.slice(offset, offset + 12),
    current = catalog?.find((item) => item.slug === selected);
  return (
    <WorkspaceBoard
      tools={
        <Panel accent title="Browse templates">
          <label className="field">
            Search templates
            <input
              value={q}
              maxLength={100}
              onChange={(event) => {
                setQ(event.target.value);
                setOffset(0);
              }}
            />
          </label>
          <label className="field mt-3">
            Category
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setOffset(0);
              }}
            >
              <option value="">All categories</option>
              {[...new Set(catalog?.map((item) => item.category))].map(
                (value) => (
                  <option key={value}>{value}</option>
                ),
              )}
            </select>
          </label>
          <button
            type="button"
            className={secondaryAction + " mt-4"}
            onClick={refresh}
          >
            Refresh templates
          </button>
          <Link to="/market" search={{}} className="inline-link mt-4">
            Open public marketplace
          </Link>
          {error && (
            <p role="alert" className="mt-3">
              {error}
            </p>
          )}
        </Panel>
      }
    >
      {!catalog && !error && (
        <Panel title="Current catalog">
          <p role="status">Loading published templates…</p>
        </Panel>
      )}
      {catalog && (
        <Panel title="Published packs">
          {!items.length ? (
            <p>No templates match these filters.</p>
          ) : (
            <>
              <TemplateRevealCards products={page.map(productPresentation)} onSelect={setSelected} />
              <BatchControls
                offset={offset}
                total={items.length}
                loading={false}
                onChange={setOffset}
              />
              <label className="field">
                Review a pack
                <select
                  value={selected}
                  onChange={(event) => setSelected(event.target.value)}
                >
                  <option value="">Choose a pack to see its license</option>
                  {page.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.title} · {money(item.price_paise)}
                    </option>
                  ))}
                </select>
              </label>
              {current && (
                <div className="workspace-inset mt-4 min-w-0 border p-4">
                  <h3 className="font-semibold">
                    {current.title} · {money(current.price_paise)}
                  </h3>
                  <p className="mt-2 text-sm">
                    {current.category} · {current.count} templates · Canva{" "}
                    {current.canva}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                    License{" "}
                    {current.license_version ||
                      "not available for purchase yet"}{" "}
                    · {current.terms || "The studio is preparing the license."}
                  </p>
                  <p className="mt-3 whitespace-pre-wrap break-words text-sm">{current.description}</p>
                  <p className="mt-2 text-sm">Sizes: {current.dimensions}</p>
                  <details className="mt-3">
                    <summary className="inline-link cursor-pointer">Preview and pack details</summary>
                    <ProductArtwork product={productPresentation(current)} />
                    {productPresentation(current).previews?.map((src, index) => (
                      <img key={src} src={src} alt={`${current.title} preview ${index + 1}`} className="mt-4 h-auto w-full" loading="lazy" />
                    ))}
                  </details>
                  <div className="mt-4">
                    <button
                      type="button"
                      className={primaryAction}
                      disabled={
                        !current.sale_enabled ||
                        cart.includes(current.slug) ||
                        cart.length >= cartLimit
                      }
                      onClick={() => addToCart(current.slug)}
                    >
                      {cart.includes(current.slug)
                        ? "In your cart"
                        : !current.sale_enabled
                          ? "Sales not open"
                          : cart.length >= cartLimit
                            ? "Cart limit reached"
                            : "Add to cart"}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </Panel>
      )}
    </WorkspaceBoard>
  );
}
export function BuyerPurchases({ view }: { view: "orders" | "library" }) {
  const [q, setQ] = useListPreference<string>("purchases-" + view, ""),
    [offset, setOffset] = useState(0),
    [assetError, setAssetError] = useState("");
  const { data, error, loading, refresh } = usePurchases(view, q, offset);
  async function open(slug: string) {
    setAssetError("");
    try {
      const response = await fetch(
        "/api/billing?asset=" + encodeURIComponent(slug),
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message ?? "Delivery unavailable.");
      const url = new URL(result.url);
      if (
        url.protocol !== "https:" ||
        !["canva.com", "www.canva.com"].includes(url.hostname) ||
        url.username ||
        url.password ||
        !url.pathname.startsWith("/design/")
      )
        throw new Error(
          "The delivery link is unavailable. Contact support for this pack.",
        );
      window.location.assign(url.href);
    } catch (error) {
      setAssetError(
        error instanceof Error ? error.message : "Could not open this pack.",
      );
    }
  }
  return (
    <WorkspaceBoard
      tools={
        <Panel
          accent
          title={view === "library" ? "My Library" : "Order history"}
        >
          <label className="field">
            {view === "library" ? "Search owned packs" : "Search orders"}
            <input
              value={q}
              maxLength={100}
              onChange={(event) => {
                setQ(event.target.value);
                setOffset(0);
              }}
            />
          </label>
          <button
            type="button"
            className={secondaryAction + " mt-4"}
            disabled={loading}
            onClick={refresh}
          >
            Refresh records
          </button>
          <p className="mt-3 text-sm">
            Your buyer account only · India time · payment is reviewed manually.
          </p>
          {loading && <p role="status">Loading purchases…</p>}
          {error && <p role="alert">{error}</p>}
        </Panel>
      }
    >
      {assetError && (
        <Panel title="Pack delivery">
          <p role="alert">{assetError}</p>
          <Link
            to="/space"
            search={{ tab: "support" }}
            className={secondaryAction + " mt-3"}
          >
            Contact support
          </Link>
        </Panel>
      )}
      {data && (
        <>
          <BatchControls
            offset={offset}
            total={data.total}
            loading={loading}
            onChange={setOffset}
          />
          {view === "library" ? (
            <Panel title="Your verified packs">
              {!data.library.length && (
                <p>
                  No owned packs match this search. Pending or rejected evidence
                  does not unlock delivery.
                </p>
              )}
              <RecordPages
                label="packs"
                items={data.library}
                identify={(pack) => pack.slug}
                render={(pack) => (
                  <article className="min-w-0 rounded-xl border border-rule p-4">
                    <div className="mb-4 aspect-[4/3] max-w-sm overflow-hidden rounded-lg">
                      {pack.thumbnail &&
                      publicProductMedia.safeParse(pack.thumbnail).success ? (
                        <img
                          src={pack.thumbnail}
                          alt={pack.title + " cover preview"}
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <ArtCover
                          title={pack.title}
                          motif={pack.motif}
                          palette={pack.palette}
                        />
                      )}
                    </div>
                    <h3 className="font-semibold">{pack.title}</h3>
                    <p className="mt-2 text-sm">
                      Purchased {bankDate(pack.purchased_at)} ·{" "}
                      {pack.invoice_number}
                    </p>
                    <p className="my-3 whitespace-pre-wrap break-words text-sm">
                      License {pack.license_version} · {pack.terms}
                    </p>
                    <p className="mb-3 text-sm">
                      Open the purchased Canva template, then make your own copy
                      following its accepted license.
                    </p>
                    {pack.asset_available ? (
                      <button
                        type="button"
                        className={primaryAction}
                        onClick={() => void open(pack.slug)}
                      >
                        Open in Canva
                      </button>
                    ) : (
                      <Link
                        to="/space"
                        search={{ tab: "support" }}
                        className={secondaryAction}
                      >
                        Delivery unavailable · contact support
                      </Link>
                    )}
                    <Link
                      to="/space"
                      search={{ tab: "orders" }}
                      className="inline-link ml-3"
                    >
                      Order history
                    </Link>
                  </article>
                )}
              />
            </Panel>
          ) : (
            <>
              {!data.invoices.length && (
                <Panel title="No template orders">
                  <p>
                    No orders match this search. Browse templates to choose a
                    pack.
                  </p>
                </Panel>
              )}
              <RecordPages
                label="orders"
                items={data.invoices}
                identify={(invoice) => invoice.id}
                render={(invoice) => (
                  <Panel title="Template order">
                    <InvoiceSummary invoice={invoice} />
                    <DocumentDownloads invoice={invoice.id} />
                    <WorkspaceCheckoutLink invoice={invoice.id} />
                    <ProofLinks invoice={invoice.id} proofs={data.proofs} />
                    {data.attempts
                      .filter((attempt) => attempt.invoice_id === invoice.id)
                      .map((attempt) => (
                        <p
                          key={attempt.id}
                          className="mt-3 break-words text-sm"
                        >
                          {attempt.reference ||
                            "Screenshot only · actual reference needed"}{" "}
                          · {attempt.status} · {bankDate(attempt.created_at)}
                          {attempt.reason && " · " + attempt.reason}
                        </p>
                      ))}
                    {data.refunds
                      .filter((refund) => refund.invoice_id === invoice.id)
                      .map((refund) => (
                        <p key={refund.id} className="mt-3 text-sm">
                          Refund {money(refund.amount_paise)} ·{" "}
                          {bankDate(refund.refunded_at)} · {refund.reason}
                        </p>
                      ))}
                  </Panel>
                )}
              />
            </>
          )}
        </>
      )}
    </WorkspaceBoard>
  );
}
export function TemplateOrders({
  cartRequested = false,
}: {
  cartRequested?: boolean;
}) {
  const [view, setView] = useState(cartRequested ? "cart" : "browse");
  const { cart } = useTemplateCart();
  useEffect(() => {
    if (cartRequested) setView("cart");
  }, [cartRequested]);
  return (
    <div className="workspace-card-stack">
      <Panel title="Template orders">
        <nav
          className="flex flex-wrap gap-3"
          aria-label="Template order sections"
        >
          {[
            ["browse", "Browse templates"],
            ["cart", `Cart · ${cart.length}`],
            ["history", "Order history"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={view === key}
              className={view === key ? primaryAction : secondaryAction}
              onClick={() => setView(key!)}
            >
              {label}
            </button>
          ))}
          <Link
            to="/space"
            search={{ tab: "library" }}
            className={secondaryAction}
          >
            My Library
          </Link>
        </nav>
      </Panel>
      <RetainedViews
        current={view}
        views={{
          browse: <TemplateBrowse />,
          cart: <CartScreen embedded />,
          history: <BuyerPurchases view="orders" />,
        }}
      />
    </div>
  );
}
