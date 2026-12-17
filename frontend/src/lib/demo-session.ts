import { productPresentation, type PublicProduct } from "./template-products";
import { useSyncExternalStore } from "react";
import { consoleData, getProduct, space } from "./mock/adapter";
import type { Invoice, InvoiceStatus, Lead, Message } from "./mock/types";

export type DemoOrder = {
  id: string;
  slug: string;
  status: InvoiceStatus;
  date: string;
  reference?: string;
  checkoutId?: string;
  amountInr?: number;
  receiptName?: string | undefined;
};
export type PlanId = "starter" | "growth" | "premium";
export type DemoRequest = {
  id: string;
  type: "Design" | "Support";
  title: string;
  details: string;
  status: "Requested" | "In progress" | "Ready for review" | "Revision requested" | "Approved" | "Resolved";
};
export type DemoBooking = { id: string; date: string; slot: string; status: "Requested" | "Confirmed" | "Cancelled" };

type DemoData = {
  leads: Lead[];
  orders: DemoOrder[];
  cart: string[];
  currentPlan: PlanId;
  requestedPlan: PlanId | null;
  invoices: Invoice[];
  requests: DemoRequest[];
  bookings: DemoBooking[];
  messages: Message[];
  feedback: Record<string, string[]>;
  approved: string[];
  hiddenProducts: string[];
  hiddenProjects: string[];
  fileNames: string[];
  acceptingBriefs: boolean;
  audit: typeof consoleData.audit;
};

const key = "northfield-demo-v1";
const initial: DemoData = {
  leads: consoleData.leads,
  orders: [],
  cart: [],
  currentPlan: "growth",
  requestedPlan: null,
  invoices: consoleData.invoices,
  requests: [{ id: "design-example", type: "Design", title: "Winter specials posters", details: "Three café posters with one revision included.", status: "Ready for review" }],
  bookings: [],
  messages: space.messages,
  feedback: {},
  approved: [],
  hiddenProducts: [],
  hiddenProjects: [],
  fileNames: [],
  acceptingBriefs: true,
  audit: consoleData.audit,
};

let memory: DemoData | undefined;
const listeners = new Set<() => void>();

function snapshot() {
  if (memory) return memory;
  try {
    const saved = window.localStorage.getItem(key);
    memory = saved ? { ...initial, ...JSON.parse(saved) } : initial;
  } catch {
    memory = initial;
  }
  return memory ?? initial;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const sync = (event: StorageEvent) => {
    if (event.key !== key) return;
    memory = undefined;
    listener();
  };
  window.addEventListener("storage", sync);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", sync);
  };
}

export function useDemoData() {
  return useSyncExternalStore(subscribe, snapshot, () => initial);
}

function change(recipe: (data: DemoData) => DemoData) {
  memory = recipe(snapshot());
  try {
    window.localStorage.setItem(key, JSON.stringify(memory));
  } catch {
    // Private browsing and storage limits still allow the current session to work.
  }
  listeners.forEach((listener) => listener());
}

const dateLabel = () => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
const id = () => crypto.randomUUID().slice(0, 8).toUpperCase();
const history = (data: DemoData, action: string, actor = "Sample founder") => [
  { id: id(), action, actor, when: dateLabel() },
  ...data.audit,
];

export function recordBrief(name: string, business: string, interest: string, brief: NonNullable<Lead["brief"]>) {
  if (!snapshot().acceptingBriefs) return null;
  const ref = `BRIEF-${id()}`;
  change((data) => ({
    ...data,
    leads: [{ id: ref, name, business, interest, brief, age: "Now", stage: "New", nextStep: "Review project brief" }, ...data.leads],
    audit: history(data, `Saved ${ref}`, "Sample visitor"),
  }));
  return ref;
}

export function recordBooking(date: string, slot: string) {
  const ref = `CALL-${id()}`;
  change((data) => ({
    ...data,
    bookings: [{ id: ref, date, slot, status: "Requested" }, ...data.bookings],
    audit: history(data, `Requested ${ref}`, "Sample visitor"),
  }));
  return ref;
}

export function beginOrder(slug: string) {
  if (!getProduct(slug)) return null;
  const current = snapshot();
  const existing = current.orders.find((order) => order.slug === slug);
  if (existing || current.hiddenProducts.includes(slug)) return existing?.id ?? null;
  const ref = `ORDER-${id()}`;
  change((data) => ({
    ...data,
    orders: [{ id: ref, slug, date: dateLabel(), status: "pending" }, ...data.orders],
    audit: history(data, `Started ${ref}`, "Sample buyer"),
  }));
  return ref;
}

export function cartProducts(data: Pick<DemoData, "cart" | "hiddenProducts" | "orders">, catalog?: PublicProduct[]) {
  return data.cart.flatMap((slug) => {
    const product = catalog ? catalog.find(item=>item.slug===slug) : getProduct(slug);
    const view = catalog && product ? productPresentation(product as PublicProduct) : product;
    return product && !data.hiddenProducts.includes(slug) && !data.orders.some((order) => order.slug === slug) ? [view as NonNullable<ReturnType<typeof getProduct>>] : [];
  });
}

export function addToCart(slug: string) {
  change((data) => {
    if (!/^[a-z0-9-]{2,80}$/.test(slug) || data.cart.includes(slug) || data.hiddenProducts.includes(slug) || data.orders.some((order) => order.slug === slug)) return data;
    return { ...data, cart: [...data.cart, slug] };
  });
}

export function removeFromCart(slug: string) {
  change((data) => ({ ...data, cart: data.cart.filter((item) => item !== slug) }));
}

export function checkoutOrders(orders: DemoOrder[], checkout: string) {
  return orders.filter((order) => (order.checkoutId ?? order.id) === checkout);
}

export function groupCheckouts(orders: DemoOrder[]) {
  return Array.from(new Set(orders.map((order) => order.checkoutId ?? order.id)), (id) => ({
    id, items: checkoutOrders(orders, id),
  }));
}

export function orderAmount(order: DemoOrder) {
  return order.amountInr ?? getProduct(order.slug)?.priceInr ?? 0;
}

export function checkoutCart() {
  const products = cartProducts(snapshot());
  if (!products.length) return null;
  const ref = `CHECKOUT-${id()}`;
  const orders = products.map(({ slug, priceInr }): DemoOrder => ({
    id: `ORDER-${id()}`, slug, date: dateLabel(), status: "pending", checkoutId: ref, amountInr: priceInr,
  }));
  change((data) => ({
    ...data, cart: [], orders: [...orders, ...data.orders],
    audit: history(data, `Started ${ref}`, "Sample buyer"),
  }));
  return ref;
}

function paymentTarget(data: DemoData, kind: "orders" | "invoices", target: string) {
  if (kind === "invoices") return data.invoices.filter((item) => item.id === target);
  const order = data.orders.find((item) => item.id === target);
  return checkoutOrders(data.orders, order?.checkoutId ?? target);
}

export function submitReference(kind: "orders" | "invoices", target: string, input: string, receiptName?: string) {
  const current = snapshot();
  const records = paymentTarget(current, kind, target);
  const reference = input.trim().toUpperCase();
  if (!records.length || records.some((record) => record.status !== "pending" && record.status !== "rejected")) return "This record is already under review or verified.";
  if (!/^DEMO-[A-Z0-9-]{4,24}$/.test(reference)) return "Use a sample reference such as DEMO-1234.";
  const targets = new Set(records.map((record) => record.id));
  if ([...current.orders, ...current.invoices].some((item) => !targets.has(item.id) && item.status !== "rejected" && item.reference === reference)) return "That sample reference is already in use.";
  const patch = { status: "submitted", reference } as const;
  change((data) => ({
    ...data,
    ...(kind === "orders"
      ? { orders: data.orders.map((item) => targets.has(item.id) ? { ...item, ...patch, receiptName: receiptName?.slice(0, 120) } : item) }
      : { invoices: data.invoices.map((item) => item.id === target ? { ...item, ...patch, note: "Sample reference awaiting review." } : item) }),
    audit: history(data, `Submitted reference for ${target}`, "Sample client"),
  }));
  return null;
}

export function reviewReference(kind: "orders" | "invoices", target: string, status: "verified" | "rejected") {
  const records = paymentTarget(snapshot(), kind, target);
  if (!records.length || records.some((item) => item.status !== "submitted")) return;
  const targets = new Set(records.map((record) => record.id));
  change((data) => ({
    ...data,
    ...(kind === "orders"
      ? { orders: data.orders.map((item) => targets.has(item.id) ? { ...item, status } : item) }
      : { invoices: data.invoices.map((item) => item.id === target ? { ...item, status, note: status === "verified" ? "Sample review complete." : "Enter a different sample reference to retry." } : item) }),
    audit: history(data, `${status === "verified" ? "Verified" : "Rejected"} ${target}`),
  }));
}

export function addRequest(type: DemoRequest["type"], title: string, details: string) {
  const ref = `REQ-${id()}`;
  change((data) => ({
    ...data,
    requests: [{ id: ref, type, title, details, status: "Requested" }, ...data.requests],
    audit: history(data, `Created ${ref}`, "Sample client"),
  }));
}

export const demoActions = {
  requestPlan(plan: PlanId | null) {
    change((data) => {
      if (plan === data.currentPlan || plan === data.requestedPlan) return data;
      return { ...data, requestedPlan: plan, audit: history(data, plan ? `Requested the ${plan} plan` : "Withdrawn plan change request", "Sample client") };
    });
  },
  reviewPlan(approve: boolean) {
    change((data) => {
      if (!data.requestedPlan) return data;
      return {
        ...data, currentPlan: approve ? data.requestedPlan : data.currentPlan, requestedPlan: null,
        audit: history(data, `${approve ? "Approved" : "Declined"} the ${data.requestedPlan} plan request`),
      };
    });
  },
  assignLead(id: string, stage: Lead["stage"]) {
    change((data) => ({
      ...data,
      leads: data.leads.map((lead) => lead.id === id ? { ...lead, stage } : lead),
      audit: history(data, `Updated lead ${id} to ${stage.toLowerCase()}`),
    }));
  },
  manageBooking(id: string, status: "Confirmed" | "Cancelled") {
    change((data) => ({
      ...data,
      bookings: data.bookings.map((booking) => booking.id === id && booking.status === "Requested" ? { ...booking, status } : booking),
      audit: history(data, `${status} ${id}`),
    }));
  },
  updateRequest(id: string, status: DemoRequest["status"]) {
    change((data) => ({
      ...data,
      requests: data.requests.map((request) => request.id === id ? { ...request, status } : request),
      audit: history(data, `Updated ${id} to ${status.toLowerCase()}`),
    }));
  },
  sendMessage(body: string) {
    change((data) => ({ ...data, messages: [...data.messages, { id: id(), from: "You", body, when: dateLabel() }] }));
  },
  addFile(name: string) {
    change((data) => data.fileNames.includes(name) ? data : { ...data, fileNames: [name, ...data.fileNames] });
  },
  addFeedback(project: string, note: string) {
    change((data) => ({ ...data, feedback: { ...data.feedback, [project]: [...(data.feedback[project] ?? []), note] } }));
  },
  approveProject(project: string) {
    change((data) => data.approved.includes(project) ? data : { ...data, approved: [...data.approved, project] });
  },
  toggleVisibility(kind: "hiddenProducts" | "hiddenProjects", slug: string) {
    change((data) => ({
      ...data,
      [kind]: data[kind].includes(slug) ? data[kind].filter((item) => item !== slug) : [...data[kind], slug],
      audit: history(data, `${data[kind].includes(slug) ? "Restored" : "Hid"} ${slug}`),
    }));
  },
  toggleBriefs() {
    change((data) => ({ ...data, acceptingBriefs: !data.acceptingBriefs }));
  },
  reset() {
    change(() => initial);
  },
};
