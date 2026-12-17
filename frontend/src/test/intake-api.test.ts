// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), store: vi.fn() }));
vi.mock("../lib/auth.server", () => ({
  authContext: () => ({}),
  identity: mocks.identity,
}));
vi.mock("../lib/intake-database.server", () => ({ storeIntake: mocks.store }));
import { handleIntake } from "../lib/intake-api.server";
const actor = crypto.randomUUID(),
  id = crypto.randomUUID();
const body = {
  accountId: actor,
  kind: "brief",
  requestKey: crypto.randomUUID(),
  website: "",
  payload: {
    name: "Client",
    email: "spoof@example.com",
    business: "Business",
    service: "web",
    details: "A sufficiently detailed project brief for local testing",
    budget: "",
    targetDate: "",
    consent: true,
  },
};
const post = (value: object = body, origin = "https://northfield.test") =>
  new Request("https://northfield.test/api/intake", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  vi.stubEnv("NORTHFIELD_RATE_SECRET", "synthetic-secret-".repeat(4));
  mocks.identity.mockResolvedValue({
    id: actor,
    email: "verified@example.com",
  });
  mocks.store.mockResolvedValue({ status: "accepted", id });
});
afterEach(() => vi.unstubAllEnvs());
it("denies guest and unverified submissions before storage", async () => {
  mocks.identity.mockResolvedValue(null);
  expect((await handleIntake(post())).status).toBe(401);
  expect(mocks.store).not.toHaveBeenCalled();
});
it("binds both ownership and contact email to the verified session", async () => {
  const response = await handleIntake(post());
  expect(response.status).toBe(200);
  expect(mocks.store).toHaveBeenCalledWith(
    expect.objectContaining({
      p_actor: actor,
      p_payload: expect.objectContaining({ email: "verified@example.com" }),
    }),
  );
});
it("rejects account-switch and cross-origin bypasses", async () => {
  expect(
    (await handleIntake(post({ ...body, accountId: crypto.randomUUID() })))
      .status,
  ).toBe(403);
  expect((await handleIntake(post(body, "https://evil.test"))).status).toBe(
    403,
  );
  expect(mocks.store).not.toHaveBeenCalled();
});
it("retains the existing pause and ownership denial responses", async () => {
  mocks.store.mockResolvedValue({ status: "paused" });
  expect((await handleIntake(post())).status).toBe(409);
  mocks.store.mockResolvedValue({ status: "denied" });
  expect((await handleIntake(post())).status).toBe(403);
});
