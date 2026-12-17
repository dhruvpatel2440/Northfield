import { useSyncExternalStore } from "react";
import { productPresentation, type PublicProduct } from "./template-products";

// Public slugs only. Billing, proof and private drafts never enter this store.
const prefix = "northfield-template-cart:";
const empty: string[] = [];
let memory: { scope: string; cart: string[] } | undefined;
const listeners = new Set<() => void>();
const valid = (value: unknown): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (item): item is string =>
              typeof item === "string" && /^[a-z0-9-]{2,80}$/.test(item),
          ),
        ),
      ].slice(0, 12)
    : [];
function scope() {
  try {
    return sessionStorage.getItem(prefix + "account") || "guest";
  } catch {
    return memory?.scope ?? "guest";
  }
}
function read() {
  const account = scope();
  if (memory?.scope === account) return memory.cart;
  let cart: string[] = [];
  try {
    if(account === "guest" && !localStorage.getItem(prefix+"legacy-imported")) {
      if(localStorage.getItem(prefix+"guest") === null) {
        const legacy=JSON.parse(localStorage.getItem("northfield-demo-v1")??"{}");
        localStorage.setItem(prefix+"guest",JSON.stringify(valid(legacy.cart)));
      }
      localStorage.setItem(prefix+"legacy-imported","1");
    }
    cart = valid(JSON.parse(localStorage.getItem(prefix + account) ?? "[]"));
  } catch {
    /* Memory remains available. */
  }
  memory = { scope: account, cart };
  return cart;
}
function write(cart: string[]) {
  memory = { scope: scope(), cart: valid(cart) };
  try {
    localStorage.setItem(prefix + memory.scope, JSON.stringify(memory.cart));
  } catch {
    /* Session memory still works. */
  }
  listeners.forEach((listener) => listener());
}
export function observeCartAccount(account: string) {
  if (!/^[0-9a-f-]{36}$/i.test(account) || scope() === account) return;
  const guest = scope() === "guest" ? read() : [];
  try {
    sessionStorage.setItem(prefix + "account", account);
  } catch {
    /* Memory scope below. */
  }
  memory = { scope: account, cart: [] };
  try {
    memory.cart = valid(
      JSON.parse(localStorage.getItem(prefix + account) ?? "[]"),
    );
    localStorage.removeItem(prefix + "guest");
  } catch {
    /* Preserve safe handoff in memory. */
  }
  write([...memory.cart, ...guest]);
}
export function leaveCartAccount() {
  try {
    sessionStorage.removeItem(prefix + "account");
  } catch {
    /* No private fields stored. */
  }
  memory = undefined;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  const changed = (event: StorageEvent) => {
    if (event.key?.startsWith(prefix)) {
      memory = undefined;
      listener();
    }
  };
  window.addEventListener("storage", changed);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", changed);
  };
}
export function useTemplateCart() {
  return { cart: useSyncExternalStore(subscribe, read, () => empty) };
}
export function addToCart(slug: string) {
  write([...read(), slug]);
}
export function removeFromCart(slug: string) {
  write(read().filter((item) => item !== slug));
}
export function cartProducts(
  data: { cart: string[] },
  catalog: PublicProduct[],
) {
  return data.cart.flatMap((slug) => {
    const product = catalog.find((item) => item.slug === slug);
    return product ? [productPresentation(product)] : [];
  });
}
export const cartLimit = 12;
