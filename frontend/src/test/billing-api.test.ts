// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { parseRupees } from "../lib/billing-contract";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mocks.identity, authContext: () => ({ client: { rpc: mocks.rpc }, headers: new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" }) }) }));
import { handleBilling } from "../lib/billing.server";
const invoice = crypto.randomUUID();
const post = (body: object, origin = "https://northfield.test") => new Request("https://northfield.test/api/billing", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test"); mocks.identity.mockResolvedValue({ founder: false, mfa: false }); mocks.rpc.mockResolvedValue({ data: { status: "saved", id: invoice }, error: null }); });
afterEach(() => vi.unstubAllEnvs());
it("lets visitors read only the safe catalog, while billing needs a verified session", async () => {
  mocks.identity.mockResolvedValue(null);
  mocks.rpc.mockResolvedValue({ data: [], error: null });
  expect((await handleBilling(new Request("https://northfield.test/api/catalog"))).status).toBe(200);
  expect((await handleBilling(new Request("https://northfield.test/api/billing"))).status).toBe(401);
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
  expect(mocks.rpc).toHaveBeenCalledWith("billing_catalog");
});
it("rejects injected prices, cross-origin mutations and oversized bodies before database writes", async () => {
  const body = { action: "checkout", slugs: ["cafe-collection"], expected_prices: {"cafe-collection":29900}, requestKey: crypto.randomUUID() };
  expect((await handleBilling(post({ ...body, amount_paise: 1 }))).status).toBe(400);
  expect((await handleBilling(post(body, "https://attacker.test"))).status).toBe(403);
  expect((await handleBilling(post({ ...body, extra: "x".repeat(21000) }))).status).toBe(413);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("requires founder MFA and explicit bank confirmation to verify a credit", async () => {
  const body = { action: "verify", invoice, credit_id: "CREDIT123", amount_paise: 29900, currency: "INR", recipient_vpa: "merchant@bank", credited_at: "2026-01-01", bank_confirmed: true, late_confirmed: false, reason: "Independently reconciled" , requestKey: crypto.randomUUID() };
  expect((await handleBilling(post(body))).status).toBe(403);
  mocks.identity.mockResolvedValue({ founder: true, mfa: false });
  expect((await handleBilling(post(body))).status).toBe(403);
  mocks.identity.mockResolvedValue({ founder: true, mfa: true });
  expect((await handleBilling(post({ ...body, bank_confirmed: false }))).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect((await handleBilling(post(body))).status).toBe(200);
});
it("keeps delivery responses private and maps reused credits to a conflict", async () => {
  mocks.rpc.mockResolvedValue({ data: { status: "ok", url: "https://www.canva.com/design/TEST/view" }, error: null });
  const response = await handleBilling(new Request("https://northfield.test/api/billing?asset=cafe-collection"));
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  mocks.rpc.mockResolvedValue({ data: { status: "credit_used" }, error: null });
  expect((await handleBilling(post({ action: "checkout", slugs: ["cafe-collection"], expected_prices: {"cafe-collection":29900}, requestKey: crypto.randomUUID() }))).status).toBe(409);
});
it("converts decimal INR exactly and rejects excess precision", () => {
  expect(parseRupees("299.99")).toBe(29999);
  expect(parseRupees("1.01")).toBe(101);
  expect(parseRupees("1.001")).toBeNaN();
  expect(parseRupees("-20")).toBeNaN();
});

it("denies guest checkout POST before creating any invoice",async()=>{
 mocks.identity.mockResolvedValue(null);
 expect((await handleBilling(post({action:"checkout",slugs:["cafe-collection"],expected_prices:{"cafe-collection":29900},requestKey:crypto.randomUUID()}))).status).toBe(401);
 expect(mocks.rpc).not.toHaveBeenCalled();
});
