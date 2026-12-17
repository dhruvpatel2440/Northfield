import { webcrypto } from "node:crypto";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  Link: ({
    children,
    to,
    search,
    ...props
  }: {
    children: ReactNode;
    to: string;
    search?: Record<string, string>;
  }) => (
    <a href={to + (search ? "?" + new URLSearchParams(search) : "")} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("../components/site/TemplateRevealCards", () => ({
  TemplateRevealCards: ({
    products,
  }: {
    products: { slug: string; name: string }[];
  }) => (
    <div>
      {products.map((item) => (
        <a key={item.slug} href={"/market/" + item.slug}>
          {item.name}
        </a>
      ))}
    </div>
  ),
}));
vi.mock("../components/ui/heading-reveal", () => ({
  HeadingReveal: ({ text }: { text: string }) => <span>{text}</span>,
}));
import { CartScreen } from "../components/site/LiveCheckout";
import {
  BuyerPurchases,
  TemplateOrders,
} from "../components/app/TemplateOrders";
import {
  addToCart,
  leaveCartAccount,
  observeCartAccount,
  useTemplateCart,
} from "../lib/template-cart";
const buyer = "22222222-2222-4222-8222-222222222222",
  other = "44444444-4444-4444-8444-444444444444";
const product = {
  slug: "local-pack",
  title: "Local published pack",
  description: "Synthetic dynamic product description",
  category: "Local",
  collection_slug: "local",
  price_paise: 12300,
  thumbnail: "",
  previews: [],
  motif: "type",
  count: 12,
  dimensions: "A4",
  canva: "Free",
  palette: {
    bg: "#292839",
    ink: "#f4eee7",
    accent: "#daad94",
    soft: "#4b485b",
  },
  created_at: "2026-12-16",
  added_order: 1,
  sale_enabled: true,
  license_version: "v1",
  terms: "One purchaser. No redistribution.",
};
const profile = {
  full_name: "Local client",
  business_name: "Local studio",
  phone: "+919999999999",
  city: "Surat",
};
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  leaveCartAccount();
  mocks.navigate.mockReset();
  vi.stubGlobal("crypto", webcrypto);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("imports only existing guest slugs once without resurrecting removed demo selections",()=>{
  localStorage.setItem("northfield-demo-v1",JSON.stringify({cart:[product.slug,product.slug,"invalid/slug"],orders:[{slug:"fake-owned"}],hiddenProducts:[product.slug]}));
  leaveCartAccount();
  function Selection(){return <p>{useTemplateCart().cart.join(",")||"Empty cart"}</p>;}
  const view=render(<Selection/>);expect(screen.getByText(product.slug)).toBeInTheDocument();
  view.unmount();localStorage.setItem("northfield-template-cart:guest","[]");leaveCartAccount();render(<Selection/>);expect(screen.getByText("Empty cart")).toBeInTheDocument();
  expect(localStorage.getItem("northfield-demo-v1")).toContain("fake-owned");
});
it("removes protected library records after confirmed authorization denial",async()=>{
 let denied=false;vi.stubGlobal("fetch",vi.fn<typeof fetch>(async()=>denied?Response.json({message:"Access denied"},{status:403}):Response.json({status:"ok",total:1,library:[{...product,purchased_at:"2026-12-16T12:00:00Z",invoice_id:crypto.randomUUID(),invoice_number:"NF-LOCAL",asset_available:true}]})));
 render(<BuyerPurchases view="library"/>);await screen.findByRole("button",{name:"Open in Canva"});denied=true;fireEvent.click(screen.getByRole("button",{name:"Refresh records"}));await screen.findByText("Access denied");expect(screen.queryByText(product.title)).not.toBeInTheDocument();expect(screen.queryByRole("button",{name:"Open in Canva"})).not.toBeInTheDocument();
});
it("adopts a guest cart once, isolates users and retains unique bounded public slugs on refresh", () => {
  addToCart(product.slug);
  addToCart(product.slug);
  observeCartAccount(buyer);
  function Cart() {
    return <p>{useTemplateCart().cart.join(",")}</p>;
  }
  const view = render(<Cart />);
  expect(screen.getByText(product.slug)).toBeInTheDocument();
  view.unmount();
  render(<Cart />);
  expect(screen.getByText(product.slug)).toBeInTheDocument();
  act(() => observeCartAccount(other));
  expect(screen.queryByText(product.slug)).not.toBeInTheDocument();
  act(() => observeCartAccount(buyer));
  expect(screen.getByText(product.slug)).toBeInTheDocument();
  act(() => {
    for (let index = 0; index < 20; index++) addToCart("pack-" + index);
  });
  expect(screen.getByText(/local-pack/).textContent!.split(",")).toHaveLength(
    12,
  );
  expect(JSON.stringify({ ...localStorage })).not.toContain(profile.phone);
});
it("requires current license consent, catches changed license before invoice and keeps retry details stable", async () => {
  observeCartAccount(buyer);
  addToCart(product.slug);
  let changed = false;
  const posts: string[] = [];
  let fail = true;
  const fetcher = vi.fn<typeof fetch>(async (input, init) => {
    const url = String(input);
    if (url.includes("/api/catalog"))
      return Response.json({
        products: [
          changed ? { ...product, terms: "New reviewed license" } : product,
        ],
      });
    if (url.includes("auth/session")) return Response.json({ id: buyer });
    if (url.includes("profile"))
      return Response.json({ profile, email: "local@example.invalid" });
    if (init?.method === "POST") {
      posts.push(String(init.body));
      if (fail) throw new Error("Unknown result. Retry.");
      return Response.json({ id: crypto.randomUUID() });
    }
    return Response.json({});
  });
  vi.stubGlobal("fetch", fetcher);
  render(<CartScreen embedded />);
  const button = await screen.findByRole("button", {
    name: "Continue to checkout",
  });
  await screen.findByDisplayValue(profile.full_name);
  fireEvent.click(button);
  await screen.findByText(/Review and accept each pack/);
  expect(posts).toHaveLength(0);
  fireEvent.click(screen.getByRole("checkbox"));
  changed = true;
  fireEvent.click(button);
  await screen.findByText(/Price, license or availability changed/);
  expect(posts).toHaveLength(0);
  await screen.findByText(/New reviewed license/);
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(button);
  await screen.findByText("Unknown result. Retry.");
  fireEvent.click(button);
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[0]).toBe(posts[1]);
  expect(JSON.parse(posts[0]!).expected_licenses[product.slug].terms).toBe(
    "New reviewed license",
  );
  fail = false;
  fireEvent.click(button);
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
  expect(posts).toHaveLength(3);
});
it("offers browse, cart and history within existing panels and retains filters across section navigation", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input) =>
      String(input).includes("catalog")
        ? Response.json({ products: [product] })
        : Response.json({
            status: "ok",
            total: 0,
            invoices: [],
            attempts: [],
            refunds: [],
            library: [],
          }),
    ),
  );
  render(<TemplateOrders />);
  await screen.findByText(product.title);
  fireEvent.change(screen.getByLabelText("Search templates"), {
    target: { value: "Local" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Order history" }));
  await screen.findByText("No template orders");
  fireEvent.click(screen.getByRole("button", { name: "Browse templates" }));
  expect(screen.getByLabelText("Search templates")).toHaveValue("Local");
});
it("library renders frozen license, purchase date and support when delivery is missing, without raw URL", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      Response.json({
        status: "ok",
        total: 1,
        library: [
          {
            ...product,
            purchased_at: "2026-12-16T12:00:00Z",
            invoice_id: crypto.randomUUID(),
            invoice_number: "NF-LOCAL",
            asset_available: false,
          },
        ],
      }),
    ),
  );
  render(<BuyerPurchases view="library" />);
  expect(await screen.findByText(product.title)).toBeInTheDocument();
  expect(screen.getByText(/License v1/)).toBeInTheDocument();
  expect(
    screen.getByRole("link", {
      name: "Delivery unavailable · contact support",
    }),
  ).toHaveAttribute("href", "/space?tab=support");
  expect(
    screen.queryByRole("button", { name: "Open in Canva" }),
  ).not.toBeInTheDocument();
});
