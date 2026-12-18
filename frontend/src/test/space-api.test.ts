// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  identity: vi.fn(), rpc: vi.fn(), order: vi.fn(), select: vi.fn(), from: vi.fn(),
}));
vi.mock("../lib/auth.server", () => ({
  identity: mocks.identity,
  authContext: () => ({
    headers: new Headers({ "Cache-Control": "private, no-store" }),
    client: { rpc: mocks.rpc, from: mocks.from },
  }),
}));
import { handleSpace } from "../lib/space.server";
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.identity.mockResolvedValue({ id: "client-a", email: "a@example.invalid", profile: { business_name: "Registered A" }, memberships: [{ organization_id: a, role: "owner" }, { organization_id: b, role: "member" }] });
  mocks.rpc.mockImplementation(async name => {
    if (name === "account_workspace") return { data: { status: "ready", organization: a }, error: null };
    if (name === "billing_read") return { data: { status: "ok", invoices: [{ status: "pending" }, { status: "verified" }] }, error: null };
    if (name === "subscription_workspace") return { data: { status: "ok", rows: [] }, error: null };
    return { data: { status: "denied" }, error: null };
  });
  mocks.from.mockReturnValue({ select: mocks.select });
  mocks.order.mockResolvedValue({ data: [{ id: a, name: "Workspace A" }, { id: b, name: "Workspace B" }], error: null });
  mocks.select.mockReturnValue({
    order: mocks.order,
    eq: () => ({ order: () => ({ limit: async () => ({ data: [], error: null }) }) }),
  });
});
afterEach(() => vi.unstubAllEnvs());
it("returns only canonical context and real financial counts", async () => {
  const response = await handleSpace(new Request("https://studio.test/api/space"));
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({
    accountId: "client-a", businessName: "Registered A", organization: a,
    organizations: [{ id: a, name: "Workspace A", role: "owner" }],
    summary: { payableInvoices: 1, plans: [] },
  });
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
});
it("rejects a supplied secondary organisation despite legitimate membership", async () => {
  expect((await handleSpace(new Request("https://studio.test/api/space?organization=" + b))).status).toBe(404);
});
it("keeps ambiguous workspace empty and avoids financial aggregation", async () => {
  mocks.rpc.mockResolvedValue({ data: { status: "assignment_required" }, error: null });
  const response = await handleSpace(new Request("https://studio.test/api/space"));
  expect(await response.json()).toMatchObject({ organization: null, organizations: [], projects: [], onboarding: "assignment_required" });
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
});
it("denies guests before querying any records", async () => {
  mocks.identity.mockResolvedValue(null);
  expect((await handleSpace(new Request("https://studio.test/api/space"))).status).toBe(401);
  expect(mocks.select).not.toHaveBeenCalled();
});

it("loads remaining project workflows without querying the removed websites table", async () => {
 expect((await handleSpace(new Request("https://studio.test/api/space"))).status).toBe(200);
 expect(mocks.from).not.toHaveBeenCalledWith("space_websites");
 expect(mocks.from).toHaveBeenCalledWith("space_projects");
 expect(mocks.from).toHaveBeenCalledWith("space_updates");
});
