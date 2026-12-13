import { beforeEach, describe, expect, it } from "vitest";
import { addToCart, beginOrder, checkoutCart, demoActions, removeFromCart, reviewReference, submitReference } from "@/lib/demo-session";

const orders = () => JSON.parse(window.localStorage.getItem("northfield-demo-v1") ?? "{}").orders;

describe("Browser-local checkout", () => {
  beforeEach(() => demoActions.reset());

  it("reuses an order and only verifies a submitted reference once", () => {
    const order = beginOrder("cafe-collection");
    if (!order) throw new Error("Expected a demo order");
    expect(beginOrder("cafe-collection")).toBe(order);
    reviewReference("orders", order, "verified");
    expect(orders()[0].status).toBe("pending");
    expect(submitReference("orders", order, "DEMO-1111")).toBeNull();
    reviewReference("orders", order, "verified");
    reviewReference("orders", order, "rejected");
    expect(orders()).toMatchObject([{ id: order, status: "verified", reference: "DEMO-1111" }]);
  });

  it("rejects a reused reference and permits a rejected order to retry", () => {
    const first = beginOrder("cafe-collection");
    const second = beginOrder("festival-edition");
    if (!first || !second) throw new Error("Expected both sample orders");
    expect(submitReference("orders", first, "DEMO-2222")).toBeNull();
    expect(submitReference("orders", second, "DEMO-2222")).toMatch(/already in use/);
    reviewReference("orders", first, "rejected");
    expect(submitReference("orders", first, "DEMO-3333")).toBeNull();
    expect(orders().find((order: { id: string }) => order.id === first)).toMatchObject({ status: "submitted", reference: "DEMO-3333" });
  });

  it("checks out distinct cart items and grants the entire group after one review", () => {
    addToCart("cafe-collection");
    addToCart("cafe-collection");
    addToCart("wedding-edit");
    removeFromCart("wedding-edit");
    addToCart("festival-edition");
    const checkout = checkoutCart();
    if (!checkout) throw new Error("Expected a checkout ID");
    expect(checkoutCart()).toBeNull();
    expect(orders()).toMatchObject([
      { slug: "cafe-collection", checkoutId: checkout, amountInr: 299, status: "pending" },
      { slug: "festival-edition", checkoutId: checkout, amountInr: 499, status: "pending" },
    ]);
    reviewReference("orders", checkout, "verified");
    expect(orders().every((order: {status: string}) => order.status === "pending")).toBe(true);
    expect(submitReference("orders", checkout, "DEMO-4617")).toBeNull();
    reviewReference("orders", checkout, "verified");
    expect(orders().every((order: {status: string}) => order.status === "verified")).toBe(true);
  });
});
