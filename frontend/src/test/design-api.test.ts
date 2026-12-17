// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from "vitest";
const mock = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({
  identity: mock.identity,
  authContext: () => ({
    client: { rpc: mock.rpc },
    headers: new Headers({
      "Cache-Control": "private, no-store",
      Vary: "Cookie",
    }),
  }),
}));
import { handleDesign } from "../lib/design.server";
const organization = crypto.randomUUID(),
  id = crypto.randomUUID();
const body = {
  action: "approve",
  organization,
  id,
  revision: 2,
  version: 1,
  confirmed: true,
  requestKey: crypto.randomUUID(),
};
const post = (value: object = body, origin = "https://northfield.test") =>
  new Request("https://northfield.test/api/design", {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(value),
  });
beforeEach(() => {
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  mock.identity.mockResolvedValue({
    id: crypto.randomUUID(),
    founder: false,
    mfa: false,
  });
  mock.rpc
    .mockReset()
    .mockResolvedValue({ data: { status: "saved", id }, error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
});
test("design API rejects missing identity, forged founder scope and cross-origin commits", async () => {
  mock.identity.mockResolvedValueOnce(null);
  expect((await handleDesign(post())).status).toBe(401);
  expect(
    (
      await handleDesign(
        new Request("https://northfield.test/api/design?founder=1"),
      )
    ).status,
  ).toBe(403);
  expect((await handleDesign(post(body, "https://other.test"))).status).toBe(
    403,
  );
  expect(mock.rpc).not.toHaveBeenCalled();
});
test("design API validates scope, exact version, confirmations and bounded payloads before RPC", async () => {
  mock.rpc.mockResolvedValueOnce({
    data: { status: "ok", organization },
    error: null,
  });
  expect(
    (await handleDesign(new Request("https://northfield.test/api/design")))
      .status,
  ).toBe(200);
  expect(mock.rpc).toHaveBeenLastCalledWith("design_workspace", {
    p_org: null,
    p_founder: false,
  });
  mock.rpc.mockClear();
  expect((await handleDesign(post({ ...body, confirmed: false }))).status).toBe(
    400,
  );
  expect((await handleDesign(post({ ...body, version: 0 }))).status).toBe(400);
  expect(
    (await handleDesign(post({ ...body, unknown: "bypass" }))).status,
  ).toBe(400);
  expect(
    (await handleDesign(post({ ...body, body: "x".repeat(25000) }))).status,
  ).toBe(413);
  expect(mock.rpc).not.toHaveBeenCalled();
});
test("design API preserves retry identity, version and organisation and returns actionable conflict states", async () => {
  expect((await handleDesign(post())).status).toBe(200);
  expect(mock.rpc).toHaveBeenCalledWith("design_action", {
    p_action: "approve",
    p_org: organization,
    p_request_key: body.requestKey,
    p_founder: false,
    p_body: { id, revision: 2, version: 1, confirmed: true },
  });
  mock.rpc.mockResolvedValueOnce({ data: { status: "stale" }, error: null });
  expect((await handleDesign(post())).status).toBe(409);
  mock.rpc.mockResolvedValueOnce({ data: { status: "payment" }, error: null });
  expect((await handleDesign(post())).status).toBe(409);
  mock.rpc.mockResolvedValueOnce({
    data: null,
    error: new Error("private provider detail"),
  });
  const response = await handleDesign(post());
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private provider detail");
});
