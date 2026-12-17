import {
  CheckoutBillingDetails,
  InvoiceContact,
  ProofLinks,
  validBillingDetails,
} from "../app/PaymentWidgets";

import type { ClientProfile } from "@/lib/profile-contract";

import { ProductArtwork } from "./ProductArtwork";

import { PublicActionHandoff } from "./PublicActionHandoff";

import { observeActionAccount } from "@/lib/action-drafts";

import { Link, useNavigate } from "@tanstack/react-router";

import { useRef, useState } from "react";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  FileCheck2,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from "lucide-react";

import { EmptyState, primaryAction, secondaryAction } from "./Content";

import { HeadingReveal } from "@/components/ui/heading-reveal";

import {
  cartProducts,
  removeFromCart,
  useTemplateCart,
} from "@/lib/template-cart";

import { publicProductSchema } from "@/lib/template-products";

import { money } from "@/lib/billing-contract";

import { useCatalog } from "@/lib/use-catalog";

import {
  EvidenceForm,
  InvoiceSummary,
  PaymentInstructions,
  useBilling,
} from "@/components/app/Billing";

type Stage = "payment" | "reference" | "status";

const steps = [
  { key: "cart", label: "Cart", icon: ShoppingBag },
  { key: "payment", label: "Checkout", icon: CreditCard },
  { key: "reference", label: "Reference", icon: FileCheck2 },
  { key: "status", label: "Review", icon: ShieldCheck },
] as const;

function CheckoutSteps({ stage }: { stage: Stage | "cart" }) {
  const current = steps.findIndex((s) => s.key === stage);

  return (
    <ol className="checkout-steps" aria-label="Checkout progress">
      {steps.map(({ key, label, icon: Icon }, index) => (
        <li
          key={key}
          aria-current={key === stage ? "step" : undefined}
          data-done={index < current}
        >
          {index < current ? (
            <Check size={16} aria-label="Complete" />
          ) : (
            <Icon size={16} aria-hidden />
          )}
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}

export function CartScreen({ embedded = false }: { embedded?: boolean } = {}) {
  const cart = useTemplateCart();

  const billing = useRef<ClientProfile | undefined>(undefined);

  const { catalog, error, refresh: refreshCatalog } = useCatalog();

  const products = cartProducts(cart, catalog ?? []);

  const unavailable = catalog
    ? cart.cart.filter((slug) => !catalog.some((item) => item.slug === slug))
    : [];

  const navigate = useNavigate();

  const [message, setMessage] = useState("");

  const [consent, setConsent] = useState("");

  const [pending, setPending] = useState(false);

  const [needsLogin, setNeedsLogin] = useState(false);

  const retry = useRef({ payload: "", key: "", storage: "" });

  const ready =
    !!catalog &&
    unavailable.length === 0 &&
    products.length > 0 &&
    products.every((p) => catalog.find((c) => c.slug === p.slug)?.sale_enabled);

  const selectionReview = JSON.stringify(
    products.map((p) => {
      const item = catalog?.find((c) => c.slug === p.slug);
      return [
        p.slug,
        item?.price_paise,
        item?.license_version,
        item?.terms,
        item?.sale_enabled,
      ];
    }),
  );

  const total = products.reduce(
    (sum, p) =>
      sum +
      (catalog?.find((c) => c.slug === p.slug)?.price_paise ??
        p.priceInr * 100),
    0,
  );

  async function proceed() {
    const slugs = products.map((p) => p.slug).sort();

    let payload = JSON.stringify(slugs);

    setPending(true);
    setMessage("");
    setNeedsLogin(false);

    try {
      const session = await fetch("/api/auth/session", { cache: "no-store" });

      if (!session.ok) {
        window.location.assign(
          "/login?next=" + encodeURIComponent("/space?tab=orders&action=cart"),
        );
        return;
      }

      const account = await session.json();
      observeActionAccount(account.id);

      if (!embedded) {
        window.location.assign("/space?tab=orders&action=cart");
        return;
      }

      const contact = validBillingDetails(billing.current);

      if (!contact.success)
        throw new Error(
          "Complete your billing name, business and phone before checkout.",
        );

      payload = JSON.stringify({
        slugs,
        billing: contact.data,
        review: selectionReview,
      });

      if (consent !== selectionReview)
        throw new Error(
          "Review and accept each pack’s current price and license before checkout.",
        );

      const latestResponse = await fetch("/api/catalog", { cache: "no-store" });

      if (!latestResponse.ok)
        throw new Error("Current prices could not be checked. Please retry.");

      const raw = await latestResponse.json();

      const latest = {
        products: publicProductSchema.array().parse(raw.products),
      };

      const changed = slugs.some((slug) => {
        const current = latest.products.find(
          (item: { slug: string }) => item.slug === slug,
        );
        return (
          !current?.sale_enabled ||
          current.price_paise !==
            catalog?.find((item) => item.slug === slug)?.price_paise ||
          current.license_version !==
            catalog?.find((item) => item.slug === slug)?.license_version ||
          current.terms !== catalog?.find((item) => item.slug === slug)?.terms
        );
      });

      if (changed) {
        setConsent("");
        refreshCatalog();
        setMessage(
          "Price, license or availability changed. Review the updated cart and confirm again.",
        );
        return;
      }

      if (retry.current.payload !== payload) {
        const digest = Array.from(
          new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              new TextEncoder().encode(payload),
            ),
          ),
        )
          .map((value) => value.toString(16).padStart(2, "0"))
          .join("");
        const storageKey =
          "northfield-action:" + account.id + ":checkout:" + digest;

        let key: string = crypto.randomUUID();

        try {
          key =
            (retry.current.payload ? "" : sessionStorage.getItem(storageKey)) ||
            key;
          sessionStorage.setItem(storageKey, key);
        } catch {
          /* Retry key still survives this component's requests. */
        }

        retry.current = { payload, key, storage: storageKey };
      }

      const expected_prices = Object.fromEntries(
        slugs.map((slug) => [
          slug,
          catalog!.find((item) => item.slug === slug)!.price_paise,
        ]),
      );

      const expected_licenses = Object.fromEntries(
        slugs.map((slug) => {
          const item = catalog!.find((item) => item.slug === slug)!;
          return [
            slug,
            { license_version: item.license_version, terms: item.terms },
          ];
        }),
      );

      const response = await fetch("/api/billing?cart=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "checkout",
          slugs,
          expected_prices,
          expected_licenses,
          billing: contact.data,
          requestKey: retry.current.key,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setNeedsLogin(response.status === 401);
        if (response.status === 409) {
          setConsent("");
          refreshCatalog();
        }
        throw new Error(result.message);
      }

      try {
        sessionStorage.removeItem(retry.current.storage);
      } catch {
        /* Checkout has already been confirmed. */
      }

      retry.current = { payload: "", key: "", storage: "" };

      slugs.forEach(removeFromCart);

      void navigate({
        to: "/space",
        search: {
          tab: "billing",
          action: "checkout",
          order: result.id,
          stage: "payment",
        },
      });
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Checkout could not be confirmed. Retry with the same cart.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="container-x checkout-page">
      <Link to="/market" search={{}} className="inline-link mb-5">
        <ArrowLeft size={16} aria-hidden />
        Continue browsing
      </Link>
      <CheckoutSteps stage="cart" />
      <div className="checkout-title">
        <h1 className="display-lg kit-heading">
          <HeadingReveal text="Your " />
          <span className="kit-highlight">
            <HeadingReveal text="selection." accent delay={0.2} />
          </span>
        </h1>
        <p className="mt-4 text-muted-foreground">
          {products.length} template {products.length === 1 ? "pack" : "packs"}{" "}
          in your cart
        </p>
      </div>

      {unavailable.length > 0 && (
        <div className="commerce-panel mb-5">
          <p>
            Some selected packs are unavailable. Review your selection before
            checkout.
          </p>
          {unavailable.map((slug) => (
            <button
              type="button"
              key={slug}
              className={secondaryAction + " mt-3"}
              onClick={() => removeFromCart(slug)}
            >
              Remove {slug}
            </button>
          ))}
        </div>
      )}

      {!catalog && cart.cart.length > 0 ? (
        <div className="commerce-panel">
          <p role={error ? "alert" : "status"}>
            {error || "Loading current catalogue…"}
          </p>
          {error && (
            <button
              type="button"
              className={secondaryAction + " mt-3"}
              onClick={refreshCatalog}
            >
              Retry current prices
            </button>
          )}
        </div>
      ) : products.length ? (
        <div className="checkout-grid">
          <section className="commerce-panel" aria-label="Cart items">
            <ul className="divide-y divide-rule">
              {products.map((product) => {
                const item = catalog?.find((c) => c.slug === product.slug);
                return (
                  <li className="cart-row" key={product.slug}>
                    <div className="cart-thumbnail">
                      <ProductArtwork product={product} />
                    </div>
                    <div className="min-w-0">
                      <Link
                        to="/market/$slug"
                        params={{ slug: product.slug }}
                        className="font-display text-lg font-bold hover:underline"
                      >
                        {product.name}
                      </Link>
                      <p className="text-sm text-muted-foreground">
                        {product.count} editable layouts · {product.category} ·
                        Quantity 1
                      </p>
                      <p className="mt-2 whitespace-pre-wrap break-words text-xs">
                        License {item?.license_version || "pending"} ·{" "}
                        {item?.terms ||
                          "License not available for purchase yet."}
                      </p>
                      {catalog && !item?.sale_enabled && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Checkout opens after delivery setup.
                        </p>
                      )}
                    </div>
                    <p className="font-display text-lg font-bold">
                      {money(item?.price_paise ?? product.priceInr * 100)}
                    </p>
                    <button
                      type="button"
                      className="cart-remove"
                      aria-label={`Remove ${product.name}`}
                      onClick={() => removeFromCart(product.slug)}
                    >
                      <Trash2 size={17} aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <aside className="commerce-panel checkout-summary">
            <h2 className="font-display text-2xl font-bold">Order summary</h2>
            <dl className="mt-4">
              <div className="flex justify-between gap-3 border-t border-rule py-4">
                <dt>Total · INR</dt>
                <dd className="font-display text-xl font-bold">
                  {money(total)}
                </dd>
              </div>
            </dl>
            <p className="mb-4 text-sm text-muted-foreground">
              The server confirms the current total and freezes your invoice
              before you pay.
            </p>
            {error && (
              <p role="alert" className="mb-3">
                {error}
              </p>
            )}
            {catalog && !ready && (
              <p className="mb-4 text-sm">
                A selected pack is not ready for paid delivery yet. No payment
                will be requested.
              </p>
            )}
            {embedded && (
              <>
                <CheckoutBillingDetails
                  onChange={(value) => {
                    billing.current = value;
                  }}
                />
                <label className="my-4 flex items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0"
                    checked={consent === selectionReview}
                    onChange={(event) =>
                      setConsent(event.target.checked ? selectionReview : "")
                    }
                  />
                  I reviewed each pack’s price and license. One copy of each
                  selected digital pack will be invoiced. Payment remains
                  pending until bank verification.
                </label>
              </>
            )}
            <button
              type="button"
              disabled={pending || !ready}
              className={primaryAction + " w-full"}
              onClick={() => void proceed()}
            >
              {pending ? "Creating checkout…" : "Continue to checkout"}
              <ArrowRight size={17} aria-hidden />
            </button>
            {message && (
              <p role="status" className="mt-3 break-words text-sm">
                {message}
              </p>
            )}
            {needsLogin && (
              <a
                href="/login?next=%2Fcart"
                className={secondaryAction + " mt-3"}
              >
                Sign in and return to cart
              </a>
            )}
          </aside>
        </div>
      ) : (
        <EmptyState
          title={
            unavailable.length
              ? "No available packs in this selection"
              : "Your cart is empty"
          }
        >
          <Link to="/market" search={{}} className={primaryAction}>
            Browse templates
            <ArrowRight size={17} aria-hidden />
          </Link>
          <Link
            to="/space"
            search={{ tab: "orders" }}
            className={secondaryAction + " mt-3"}
          >
            View saved orders
          </Link>
        </EmptyState>
      )}
    </section>
  );
}

const copy = {
  payment: [
    "Your",
    "checkout.",
    "Check the frozen invoice and recipient before paying.",
  ],
  reference: [
    "Enter your",
    "reference.",
    "Submit the bank reference after paying the exact amount.",
  ],
  status: [
    "Payment",
    "status.",
    "Follow independent bank review and your verified purchase.",
  ],
} as const;

export function CheckoutScreen({
  stage,
  id,
  embedded = false,
}: {
  stage: Stage;
  id?: string | undefined;
  embedded?: boolean;
}) {
  const destination = id
    ? "/space?" +
      new URLSearchParams({
        tab: "billing",
        action: "checkout",
        order: id,
        stage,
      })
    : "/space?tab=orders&action=cart";

  if (embedded) return <InvoiceCheckout stage={stage} id={id} />;

  const [title, accent, description] = copy[stage];

  return (
    <section className="container-x checkout-page">
      <CheckoutSteps stage={stage} />
      <div className="checkout-grid checkout-detail">
        <div className="checkout-title">
          <h1 className="display-lg kit-heading">
            <HeadingReveal text={title} />
            <br />
            <span className="kit-highlight">
              <HeadingReveal text={accent} accent delay={0.2} />
            </span>
          </h1>
          <p className="mt-4 max-w-sm text-muted-foreground">{description}</p>
        </div>
        <div className="commerce-panel">
          <PublicActionHandoff
            destination={destination}
            label="Open your checkout in Client Space"
          />
        </div>
      </div>
    </section>
  );
}

function InvoiceCheckout({
  stage,
  id,
}: {
  stage: Stage;
  id?: string | undefined;
}) {
  const { data, loading, error, unauthorized, refresh } = useBilling({
    invoice: id,
  });

  const navigate = useNavigate();

  const invoice = data?.invoices.find((i) => i.id === id);

  const [title, accent, description] = copy[stage];

  return (
    <section className="container-x checkout-page">
      <Link
        to="/space"
        search={
          invoice && invoice.kind !== "market"
            ? { tab: "billing" }
            : { tab: "orders", action: "cart" }
        }
        className="inline-link mb-5"
      >
        <ArrowLeft size={16} aria-hidden />
        {invoice && invoice.kind !== "market"
          ? "Return to billing"
          : "Back to cart"}
      </Link>
      <CheckoutSteps stage={stage} />
      <div className="checkout-grid checkout-detail" data-stage={stage}>
        <div className="checkout-title">
          <h1 className="display-lg kit-heading">
            <HeadingReveal text={title} />
            <br />
            <span className="kit-highlight">
              <HeadingReveal text={accent} accent delay={0.2} />
            </span>
          </h1>
          <p className="mt-4 max-w-sm text-muted-foreground">{description}</p>
          {invoice && (
            <p className="mt-6 font-display text-3xl font-bold">
              {money(invoice.amount_paise)}
            </p>
          )}
        </div>
        <div className="commerce-panel">
          {!id ? (
            <EmptyState title="No checkout selected">
              <p>Create a checkout from your cart or open a saved order.</p>
              <Link
                to="/space"
                search={{ tab: "orders", action: "cart" }}
                className={primaryAction}
              >
                Open cart
              </Link>
            </EmptyState>
          ) : loading && !invoice ? (
            <p role="status">Loading your invoice…</p>
          ) : error && !invoice ? (
            <>
              <p role="alert">{error}</p>
              {unauthorized ? (
                <a
                  href={
                    "/login?next=" + encodeURIComponent("/checkout?order=" + id)
                  }
                  className={primaryAction + " mt-4"}
                >
                  Sign in to open checkout
                </a>
              ) : (
                <button
                  type="button"
                  className={secondaryAction + " mt-4"}
                  onClick={() => void refresh()}
                >
                  Retry
                </button>
              )}
            </>
          ) : invoice ? (
            <>
              {error && (
                <p role="alert" className="mb-3">
                  {error}
                </p>
              )}
              <InvoiceSummary invoice={invoice} />
              <InvoiceContact invoice={invoice} />

              {stage === "payment" &&
                ["pending", "rejected"].includes(invoice.status) &&
                !invoice.overdue && (
                  <>
                    <PaymentInstructions invoice={invoice} />
                    <Link
                      to="/space"
                      search={{
                        tab: "billing",
                        action: "checkout",
                        stage: "reference",
                        order: id,
                      }}
                      className={primaryAction + " mt-4 w-full"}
                    >
                      I paid · enter reference
                      <ArrowRight size={17} aria-hidden />
                    </Link>
                  </>
                )}

              <div
                hidden={
                  stage !== "reference" &&
                  !(
                    stage === "status" &&
                    data?.attempts.some(
                      (a) =>
                        a.invoice_id === id &&
                        !a.reference &&
                        a.status === "submitted",
                    ) &&
                    !data?.attempts.some(
                      (a) =>
                        a.invoice_id === id &&
                        !!a.reference &&
                        a.status === "submitted",
                    )
                  )
                }
              >
                <EvidenceForm
                  needsReference={
                    data?.attempts.some(
                      (a) =>
                        a.invoice_id === id &&
                        !a.reference &&
                        a.status === "submitted",
                    ) &&
                    !data?.attempts.some(
                      (a) =>
                        a.invoice_id === id &&
                        !!a.reference &&
                        a.status === "submitted",
                    )
                  }
                  invoice={invoice}
                  refresh={async () => {
                    await refresh();
                    void navigate({
                      to: "/space",
                      search: {
                        tab: "billing",
                        action: "checkout",
                        stage: "status",
                        order: id,
                      },
                    });
                  }}
                />
              </div>

              {stage === "status" && (
                <>
                  <p className="my-4 text-sm">
                    {invoice.status === "verified"
                      ? invoice.kind === "market"
                        ? "Bank credit verified. Your purchased packs are available in My Library."
                        : invoice.kind === "subscription"
                          ? "Bank credit verified. Your care plan term is updated in Client Space."
                          : "Bank credit verified. Your project invoice is paid."
                      : invoice.status === "submitted"
                        ? "Your reference is awaiting independent bank reconciliation. Refresh to check the latest result."
                        : invoice.status === "rejected"
                          ? "The submitted evidence was rejected. Read the reason below and submit a corrected bank reference."
                          : invoice.status.includes("refunded")
                            ? invoice.kind === "market"
                              ? "A reconciled refund has been recorded. Library access follows the refunded pack allocation."
                              : "A reconciled refund has been recorded. Any care-term changes are reviewed separately with the studio."
                            : "This invoice is waiting for payment evidence."}
                  </p>
                  {["pending", "rejected"].includes(invoice.status) &&
                    !invoice.overdue && (
                      <Link
                        to="/space"
                        search={{
                          tab: "billing",
                          action: "checkout",
                          stage: "payment",
                          order: id,
                        }}
                        className={primaryAction}
                      >
                        Open payment instructions
                      </Link>
                    )}
                  {invoice.kind === "market" &&
                    ["verified", "partially_refunded"].includes(
                      invoice.status,
                    ) && (
                      <Link
                        to="/space"
                        search={{ tab: "library" }}
                        className={primaryAction}
                      >
                        Open My Library
                      </Link>
                    )}
                </>
              )}

              {(invoice.overdue || invoice.status === "expired") && (
                <p className="mt-4 text-sm">
                  Do not pay this expired invoice without contacting the studio.
                  If you already paid, the founder must review the late credit
                  separately.
                </p>
              )}

              <ProofLinks invoice={invoice.id} proofs={data?.proofs} />

              {data?.attempts
                .filter((a) => a.invoice_id === id)
                .map((a) => (
                  <p
                    key={a.id}
                    className="mt-3 break-words text-sm text-muted-foreground"
                  >
                    {a.reference || "Screenshot only · actual reference needed"}{" "}
                    · {a.status}
                    {a.reason ? " · " + a.reason : ""}
                  </p>
                ))}
              <button
                type="button"
                className={secondaryAction + " mt-5"}
                onClick={() => void refresh()}
              >
                Refresh status
              </button>
            </>
          ) : (
            <EmptyState title="Checkout unavailable">
              <p>This checkout is unavailable for your account.</p>
            </EmptyState>
          )}
        </div>
      </div>
    </section>
  );
}

export function checkoutSearch({ order }: Record<string, unknown>): {
  order?: string | undefined;
} {
  return {
    order:
      typeof order === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        order,
      )
        ? order
        : undefined,
  };
}
