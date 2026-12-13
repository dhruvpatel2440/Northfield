import { describe, expect, it } from "vitest";
import { listPlans, queryProducts } from "@/lib/mock/adapter";
import { firstYearTotal, recurringPrice, yearlySaving } from "@/lib/pricing";
import { validateBooking, validateBrief } from "@/lib/validation";

const [starter, growth, premium] = listPlans();

describe("pricing", () => {
  it("uses the fixture recurring prices", () => {
    expect(recurringPrice(starter!, "monthly")).toBe(499);
    expect(recurringPrice(growth!, "yearly")).toBe(9990);
    expect(recurringPrice(premium!, "yearly")).toBe(19990);
  });
  it("keeps setup separate and adds it to the first-year total", () => {
    expect(firstYearTotal(starter!, "yearly")).toBe(2999 + 4990);
    expect(firstYearTotal(growth!, "monthly")).toBe(5999 + 999 * 12);
  });
  it("computes yearly saving", () => expect(yearlySaving(starter!)).toBe(499 * 12 - 4990));
});

describe("market query", () => {
  it("filters by category and search, and returns empty for no match", () => {
    expect(queryProducts({ category: "Wedding" }).map((p) => p.name)).toEqual(["Wedding Edit"]);
    expect(queryProducts({ q: "zzzz" })).toHaveLength(0);
  });
  it("sorts by price", () => {
    const prices = queryProducts({ sort: "price-asc" }).map((p) => p.priceInr);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
});

describe("forms", () => {
  it("requires a valid brief", () => {
    const e = validateBrief({ name: "A", email: "bad", business: "", service: "", details: "short" });
    expect(Object.keys(e).sort()).toEqual(["business", "details", "email", "name", "service"]);
  });
  it("rejects past dates and Sundays for bookings", () => {
    const today = new Date(2026, 11, 11); // Fri
    const base = { name: "Asha", email: "a@b.co", phone: "", slot: "11:00" };
    expect(validateBooking({ ...base, date: "2026-12-10" }, today).date).toBeDefined();
    expect(validateBooking({ ...base, date: "2026-12-13" }, today).date).toBeDefined();
    expect(validateBooking({ ...base, date: "2026-12-14" }, today)).toEqual({});
  });
});
