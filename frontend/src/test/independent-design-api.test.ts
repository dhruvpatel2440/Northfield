// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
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
import { handleDesign } from "../lib/design.server";
import { designAction, DESIGN_REQUEST_BYTES } from "../lib/design-contract";
const request = {
  action: "request",
  mode: "standalone",
  requestKey: crypto.randomUUID(),
  title: "Synthetic logo request",
  brief:
    "\n  Café design 🙂 漢字\n" +
    "Pasted creative brief.\n".repeat(1000) +
    "  trailing whitespace\n ",
  deadline: "2027-01-20",
};
const post = (body: object, query = "") =>
  handleDesign(
    new Request("https://northfield.test/api/design" + query, {
      method: "POST",
      headers: {
        origin: "https://northfield.test",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
beforeEach(() => {
  vi.clearAllMocks();
  mocks.identity.mockResolvedValue({
    id: crypto.randomUUID(),
    founder: false,
    mfa: false,
  });
  mocks.rpc.mockResolvedValue({
    data: {
      status: "saved",
      id: crypto.randomUUID(),
      project_id: crypto.randomUUID(),
    },
    error: null,
  });
});
afterEach(() => vi.unstubAllEnvs());
it("submits standalone long Unicode intact without client org/project and resolves reads through the RPC", async () => {
  const response = await post(request);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(mocks.rpc).toHaveBeenLastCalledWith(
    "design_action",
    expect.objectContaining({
      p_org: null,
      p_founder: false,
      p_request_key: request.requestKey,
      p_body: {
        mode: "standalone",
        title: request.title,
        brief: request.brief,
        deadline: request.deadline,
      },
    }),
  );
  mocks.rpc.mockResolvedValue({
    data: { status: "ok", organization: crypto.randomUUID(), rows: [] },
    error: null,
  });
  expect(
    (await handleDesign(new Request("https://northfield.test/api/design")))
      .status,
  ).toBe(200);
  expect(mocks.rpc).toHaveBeenLastCalledWith("design_workspace", {
    p_org: null,
    p_founder: false,
  });
});
it("aligns Unicode character bounds, rejects excess bytes/types, and never silently truncates", async () => {
  const max = "🙂".repeat(100000);
  const parsed = designAction.safeParse({ ...request, brief: max });
  expect(parsed.success).toBe(true);
  if (parsed.success) expect(Reflect.get(parsed.data, "brief")).toBe(max);
  expect((await post({ ...request, brief: "🙂".repeat(100001) })).status).toBe(
    400,
  );
  expect(
    (await post({ ...request, brief: "x".repeat(DESIGN_REQUEST_BYTES) }))
      .status,
  ).toBe(413);
  expect(
    (await post({ ...request, project: crypto.randomUUID() })).status,
  ).toBe(400);
  expect((await post({ ...request, mode: "existing" })).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("retains origin/verified/founder boundaries and reports explicit assignment, conflict and rate errors", async () => {
  mocks.identity.mockResolvedValueOnce(null);
  expect((await post(request)).status).toBe(401);
  expect((await post(request, "?founder=1")).status).toBe(403);
  mocks.identity.mockResolvedValue({ founder: true, mfa: true });
  expect((await post(request, "?founder=1")).status).toBe(400);
  mocks.identity.mockResolvedValue({ founder: false, mfa: false });
  for (const [status, http] of [
    ["denied", 403],
    ["limited", 429],
    ["conflict", 409],
    ["missing", 404],
  ] as const) {
    mocks.rpc.mockResolvedValueOnce({ data: { status }, error: null });
    expect((await post(request)).status).toBe(http);
  }
  const forged = new Request("https://northfield.test/api/design", {
    method: "POST",
    headers: {
      origin: "https://evil.test",
      "content-type": "application/json",
    },
    body: JSON.stringify(request),
  });
  expect((await handleDesign(forged)).status).toBe(403);
});
