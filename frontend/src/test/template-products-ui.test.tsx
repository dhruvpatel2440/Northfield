import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TemplateProducts } from "../components/app/TemplateProducts";
import {
  publicProductSchema,
  productPresentation,
} from "../lib/template-products";
import {
  addToCart,
  cartProducts,
  demoActions,
  useDemoData,
} from "../lib/demo-session";
const row = {
  slug: "brand-new-pack",
  title: "Brand new pack",
  description: "A database-created product description.",
  category: "Retail",
  collection_slug: "retail",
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
  license_version: "local-v1",
  terms: "Local buyer terms",
  created_at: "2026-12-16T00:00:00Z",
  added_order: 10,
  published: false,
  sale_enabled: false,
  archived_at: null,
  revision: 1,
  rights_note: "Reviewed rights",
  rights_confirmed: true,
  media_public_confirmed: false,
  delivery_url: "https://www.canva.com/design/PRIVATE/view",
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("retains a product draft when background data returns a newer revision", async () => {
  let revision = 1;
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        status: "ok",
        rows: [{ ...row, revision }],
        total: 1,
        categories: ["Retail"],
      }),
    ),
  );
  render(<TemplateProducts />);
  fireEvent.click(await screen.findByText("Edit product details"));
  fireEvent.change(screen.getByLabelText("Title"), {
    target: { value: "Keep my product draft" },
  });
  revision = 2;
  fireEvent.click(screen.getByRole("button", { name: "Refresh products" }));
  await screen.findByText(
    "A newer version is available. Your draft is preserved. Review the latest version before saving.",
  );
  expect(screen.getByLabelText("Title")).toHaveValue("Keep my product draft");
  fireEvent.click(
    screen.getByRole("button", {
      name: "Discard draft and load latest version",
    }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Title")).toHaveValue(row.title),
  );
});
it("shows publication and sale as separate reviewable actions", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        status: "ok",
        rows: [row],
        total: 1,
        categories: ["Retail"],
      }),
    ),
  );
  render(<TemplateProducts />);
  await screen.findByText("Publish", {selector:"summary"});
  expect(screen.getByText("Enable sale", {selector:"summary"})).toBeInTheDocument();
  expect(screen.getByText("Archive", {selector:"summary"})).toBeInTheDocument();
  expect(screen.getByText("Delete unreferenced draft", {selector:"summary"})).toBeInTheDocument();
});
it("new database products can be selected and resolved without fixture entries", () => {
  const product = publicProductSchema.parse(row);
  expect(productPresentation(product).name).toBe(row.title);
  demoActions.reset();
  addToCart(row.slug);
  // Render a small subscriber to read the existing selection model.
  let selected: string[] = [];
  function Selection() {
    const data = useDemoData();
    selected = cartProducts(data, [product]).map((item) => item.slug);
    return null;
  }
  render(<Selection />);
  expect(selected).toContain(row.slug);
});
