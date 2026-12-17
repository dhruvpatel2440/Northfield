// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({
  identity: mocks.identity,
  authContext: () => ({
    client: { rpc: mocks.rpc },
    headers: new Headers({
      "Cache-Control": "private, no-store",
      Vary: "Cookie",
    }),
  }),
}));
import { handleBilling } from "../lib/billing.server";
const get = (query: string) =>
  handleBilling(new Request("https://northfield.test/api/billing?" + query));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.identity.mockResolvedValue({
    id: crypto.randomUUID(),
    founder: false,
    mfa: false,
  });
  mocks.rpc.mockResolvedValue({
    data: { status: "ok", total: 0, invoices: [], library: [] },
    error: null,
  });
});
afterEach(() => vi.unstubAllEnvs());
it("keeps buyer reads authenticated, bounded and independent of org/founder adapters", async () => {
  expect((await get("buyer=orders&offset=12&q=local")).status).toBe(200);
  expect(mocks.rpc).toHaveBeenLastCalledWith("billing_action", {
    p_action: "list_orders",
    p_invoice: null,
    p_org: null,
    p_body: { q: "local", offset: 12, limit: 12 },
    p_request_key: null,
  });
  const response = await get("buyer=library");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(mocks.rpc.mock.lastCall![1].p_action).toBe("list_library");
  for (const query of [
    "buyer=library&offset=-1",
    "buyer=library&offset=9999999",
    "buyer=other",
    "buyer=orders&q=" + "x".repeat(101),
  ])
    expect((await get(query)).status).toBe(400);
  expect(
    (await get("buyer=orders&organization=" + crypto.randomUUID())).status,
  ).toBe(403);
  mocks.identity.mockResolvedValue(null);
  expect((await get("buyer=library")).status).toBe(401);
});
it("validates private Canva URLs before returning them, with no-store and no-referrer", async () => {
  for (const url of [
    "https://evil.test/design/id",
    "https://canva.com.evil.test/design/id",
    "https://user@canva.com/design/id",
    "javascript:alert(1)",
    "https://canva.com/other",
  ]) {
    mocks.rpc.mockResolvedValue({ data: { status: "ok", url }, error: null });
    expect((await get("asset=local-pack")).status).toBe(404);
  }
  mocks.rpc.mockResolvedValue({
    data: { status: "ok", url: "https://www.canva.com/design/LOCAL/view" },
    error: null,
  });
  const response = await get("asset=local-pack");
  expect(response.status).toBe(200);
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("cache-control")).toContain("no-store");
});
it("maps a license race to a reviewable conflict without changing payment semantics", async () => {
  mocks.rpc.mockResolvedValue({
    data: { status: "license_changed" },
    error: null,
  });
  const response = await handleBilling(
    new Request("https://northfield.test/api/billing?cart=1", {
      method: "POST",
      headers: {
        origin: "https://northfield.test",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        action: "checkout",
        slugs: ["local-pack"],
        expected_prices: { "local-pack": 100 },
        expected_licenses: {
          "local-pack": { license_version: "v1", terms: "Accepted terms" },
        },
        requestKey: crypto.randomUUID(),
      }),
    }),
  );
  expect(response.status).toBe(409);
  expect((await response.json()).message).toContain("License terms changed");
});
