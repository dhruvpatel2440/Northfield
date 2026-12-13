import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CreditCard, FileCheck2, ShieldCheck, ShoppingBag, Trash2 } from "lucide-react";
import { ArtCover } from "./ArtCover";
import { EmptyState, primaryAction, secondaryAction } from "./Content";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { cartProducts, removeFromCart, useDemoData } from "@/lib/demo-session";
import { money } from "@/lib/billing-contract";
import { useCatalog } from "@/lib/use-catalog";
import { EvidenceForm, InvoiceSummary, PaymentInstructions, useBilling } from "@/components/app/Billing";
type Stage = "payment" | "reference" | "status";
const steps = [{ key: "cart", label: "Cart", icon: ShoppingBag }, { key: "payment", label: "Checkout", icon: CreditCard }, { key: "reference", label: "Reference", icon: FileCheck2 }, { key: "status", label: "Review", icon: ShieldCheck }] as const;
function CheckoutSteps({ stage }: { stage: Stage | "cart" }) {
  const current = steps.findIndex(s => s.key === stage);
  return <ol className="checkout-steps" aria-label="Checkout progress">{steps.map(({ key, label, icon: Icon }, index) => <li key={key} aria-current={key === stage ? "step" : undefined} data-done={index < current}>{index < current ? <Check size={16} aria-label="Complete" /> : <Icon size={16} aria-hidden />}<span>{label}</span></li>)}</ol>;
}
export function CartScreen() {
  const cart = useDemoData();
  const products = cartProducts(cart);
  const { catalog, error } = useCatalog();
  const navigate = useNavigate();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const retry = useRef({ payload: "", key: "" });
  const ready = !!catalog && products.every(p => catalog.find(c => c.slug === p.slug)?.sale_enabled);
  const total = products.reduce((sum, p) => sum + (catalog?.find(c => c.slug === p.slug)?.price_paise ?? p.priceInr * 100), 0);
  async function proceed() {
    const slugs = products.map(p => p.slug).sort();
    const payload = JSON.stringify(slugs);
    if (retry.current.payload !== payload) {
      const storageKey = "northfield:checkout:" + slugs.join(",");
      let key: string = crypto.randomUUID();
      try { key = sessionStorage.getItem(storageKey) || key; sessionStorage.setItem(storageKey, key); } catch { /* Retry key still survives this component's requests. */ }
      retry.current = { payload, key };
    }
    setPending(true); setMessage(""); setNeedsLogin(false);
    try {
      const response = await fetch("/api/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "checkout", slugs, requestKey: retry.current.key }) });
      const result = await response.json();
      if (!response.ok) { setNeedsLogin(response.status === 401); throw new Error(result.message); }
      try { sessionStorage.removeItem("northfield:checkout:" + slugs.join(",")); } catch { /* Checkout has already been confirmed. */ }
      retry.current = { payload: "", key: "" };
      void navigate({ to: "/checkout", search: { order: result.id } });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Checkout could not be confirmed. Retry with the same cart."); }
    finally { setPending(false); }
  }
  return <section className="container-x checkout-page"><Link to="/market" search={{}} className="inline-link mb-5"><ArrowLeft size={16} aria-hidden />Continue browsing</Link><CheckoutSteps stage="cart" /><div className="checkout-title"><h1 className="display-lg kit-heading"><HeadingReveal text="Your " /><span className="kit-highlight"><HeadingReveal text="selection." accent delay={.2} /></span></h1><p className="mt-4 text-muted-foreground">{products.length} template {products.length === 1 ? "pack" : "packs"} in your cart</p></div>
    {products.length ? <div className="checkout-grid"><section className="commerce-panel" aria-label="Cart items"><ul className="divide-y divide-rule">{products.map(product => { const item = catalog?.find(c => c.slug === product.slug); return <li className="cart-row" key={product.slug}><div className="cart-thumbnail"><ArtCover title={product.name} motif={product.motif} palette={product.palette} /></div><div className="min-w-0"><Link to="/market/$slug" params={{ slug: product.slug }} className="font-display text-lg font-bold hover:underline">{product.name}</Link><p className="text-sm text-muted-foreground">{product.count} editable layouts · {product.category}</p>{catalog && !item?.sale_enabled && <p className="mt-1 text-xs text-muted-foreground">Checkout opens after delivery setup.</p>}</div><p className="font-display text-lg font-bold">{money(item?.price_paise ?? product.priceInr * 100)}</p><button type="button" className="cart-remove" aria-label={`Remove ${product.name}`} onClick={() => removeFromCart(product.slug)}><Trash2 size={17} aria-hidden /></button></li>; })}</ul></section><aside className="commerce-panel checkout-summary"><h2 className="font-display text-2xl font-bold">Order summary</h2><dl className="mt-4"><div className="flex justify-between gap-3 border-t border-rule py-4"><dt>Total · INR</dt><dd className="font-display text-xl font-bold">{money(total)}</dd></div></dl><p className="mb-4 text-sm text-muted-foreground">The server confirms the current total and freezes your invoice before you pay.</p>{error && <p role="alert" className="mb-3">{error}</p>}{catalog && !ready && <p className="mb-4 text-sm">A selected pack is not ready for paid delivery yet. No payment will be requested.</p>}<button type="button" disabled={pending || !ready} className={primaryAction + " w-full"} onClick={() => void proceed()}>{pending ? "Creating checkout…" : "Continue to checkout"}<ArrowRight size={17} aria-hidden /></button>{message && <p role="status" className="mt-3 break-words text-sm">{message}</p>}{needsLogin && <a href="/login?next=%2Fcart" className={secondaryAction + " mt-3"}>Sign in and return to cart</a>}</aside></div> : <EmptyState title="Your cart is empty"><Link to="/market" search={{}} className={primaryAction}>Browse templates<ArrowRight size={17} aria-hidden /></Link><Link to="/space" search={{ tab: "orders" }} className={secondaryAction + " mt-3"}>View saved orders</Link></EmptyState>}
  </section>;
}
const copy = { payment: ["Your", "checkout.", "Check the frozen invoice and recipient before paying."], reference: ["Enter your", "reference.", "Submit the bank reference after paying the exact amount."], status: ["Payment", "status.", "Follow independent bank review and your verified purchase."] } as const;
export function CheckoutScreen({ stage, id }: { stage: Stage; id?: string | undefined }) {
  const { data, loading, error, unauthorized, refresh } = useBilling({ invoice: id });
  const navigate = useNavigate();
  const invoice = data?.invoices.find(i => i.id === id);
  const [title, accent, description] = copy[stage];
  return <section className="container-x checkout-page"><Link to="/cart" className="inline-link mb-5"><ArrowLeft size={16} aria-hidden />Back to cart</Link><CheckoutSteps stage={stage} /><div className="checkout-grid checkout-detail" data-stage={stage}><div className="checkout-title"><h1 className="display-lg kit-heading"><HeadingReveal text={title} /><br /><span className="kit-highlight"><HeadingReveal text={accent} accent delay={.2} /></span></h1><p className="mt-4 max-w-sm text-muted-foreground">{description}</p>{invoice && <p className="mt-6 font-display text-3xl font-bold">{money(invoice.amount_paise)}</p>}</div><div className="commerce-panel">
    {!id ? <EmptyState title="No checkout selected"><p>Create a checkout from your cart or open a saved order.</p><Link to="/cart" className={primaryAction}>Open cart</Link></EmptyState> : loading && !invoice ? <p role="status">Loading your invoice…</p> : error && !invoice ? <><p role="alert">{error}</p>{unauthorized ? <a href={"/login?next=" + encodeURIComponent("/checkout?order=" + id)} className={primaryAction + " mt-4"}>Sign in to open checkout</a> : <button type="button" className={secondaryAction + " mt-4"} onClick={() => void refresh()}>Retry</button>}</> : invoice ? <>{error && <p role="alert" className="mb-3">{error}</p>}<InvoiceSummary invoice={invoice} />
      {stage === "payment" && ["pending", "rejected"].includes(invoice.status) && !invoice.overdue && <><PaymentInstructions invoice={invoice} /><Link to="/checkout/reference" search={{ order: id }} className={primaryAction + " mt-4 w-full"}>I paid · enter reference<ArrowRight size={17} aria-hidden /></Link></>}
      {stage === "reference" && <EvidenceForm invoice={invoice} refresh={async () => { await refresh(); void navigate({ to: "/checkout/status", search: { order: id } }); }} />}
      {stage === "status" && <><p className="my-4 text-sm">{invoice.status === "verified" ? invoice.kind === "market" ? "Bank credit verified. Your purchased packs are available in My Library." : invoice.kind === "subscription" ? "Bank credit verified. Your care plan term is updated in Client Space." : "Bank credit verified. Your project invoice is paid." : invoice.status === "submitted" ? "Your reference is awaiting independent bank reconciliation. Refresh to check the latest result." : invoice.status === "rejected" ? "The submitted evidence was rejected. Read the reason below and submit a corrected bank reference." : invoice.status.includes("refunded") ? invoice.kind === "market" ? "A reconciled refund has been recorded. Library access follows the refunded pack allocation." : "A reconciled refund has been recorded. Any care-term changes are reviewed separately with the studio." : "This invoice is waiting for payment evidence."}</p>{["pending", "rejected"].includes(invoice.status) && !invoice.overdue && <Link to="/checkout" search={{ order: id }} className={primaryAction}>Open payment instructions</Link>}{invoice.kind === "market" && ["verified", "partially_refunded"].includes(invoice.status) && <Link to="/space" search={{ tab: "library" }} className={primaryAction}>Open My Library</Link>}</>}
      {(invoice.overdue || invoice.status === "expired") && <p className="mt-4 text-sm">Do not pay this expired invoice without contacting the studio. If you already paid, the founder must review the late credit separately.</p>}
      {data?.attempts.filter(a => a.invoice_id === id).map(a => <p key={a.id} className="mt-3 break-words text-sm text-muted-foreground">{a.reference} · {a.status}{a.reason ? " · " + a.reason : ""}</p>)}<button type="button" className={secondaryAction + " mt-5"} onClick={() => void refresh()}>Refresh status</button>
    </> : <EmptyState title="Checkout unavailable"><p>This checkout is unavailable for your account.</p></EmptyState>}
  </div></div></section>;
}
export function checkoutSearch({ order }: Record<string, unknown>): { order?: string | undefined } { return { order: typeof order === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(order) ? order : undefined }; }
