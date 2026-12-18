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
import { handleStudio, publicPortfolio, publicMarket } from "../lib/studio.server";
import { caseStudies } from "../lib/mock/data";
const org = crypto.randomUUID();
const body = {
  action: "settings",
  revision: 1,
  requestKey: crypto.randomUUID(),
  accepting_briefs: false,
  reason: "Current delivery capacity",
};
const post = (value: object = body, origin = "https://northfield.test") =>
  new Request("https://northfield.test/api/studio", {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(value),
  });
beforeEach(() => {
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  mock.identity.mockResolvedValue({ id: org, founder: true, mfa: true });
  mock.rpc
    .mockReset()
    .mockResolvedValue({ data: { status: "saved" }, error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
test("studio operations require founder MFA, same origin, explicit types and bounded inputs", async () => {
  mock.identity.mockResolvedValueOnce(null);
  expect((await handleStudio(post())).status).toBe(401);
  mock.identity.mockResolvedValueOnce({ id: org, founder: true, mfa: false });
  expect((await handleStudio(post())).status).toBe(403);
  expect((await handleStudio(post(body, "https://other.test"))).status).toBe(
    403,
  );
  expect((await handleStudio(post({ ...body, revision: -1 }))).status).toBe(
    400,
  );
  expect(
    (await handleStudio(post({ ...body, reason: "x".repeat(25000) }))).status,
  ).toBe(413);
  expect(mock.rpc).not.toHaveBeenCalled();
});
test("retired analytics cannot query the database; remaining founder writes retain version and retry identity", async () => {
  expect((await handleStudio(new Request("https://northfield.test/api/site-metrics?organization="+org))).status).toBe(410);
  expect(mock.rpc).not.toHaveBeenCalled();
  expect((await handleStudio(post())).status).toBe(200);
  expect(mock.rpc).toHaveBeenCalledWith(
    "studio_action",
    expect.objectContaining({
      p_action: "settings",
      p_revision: 1,
      p_request_key: body.requestKey,
    }),
  );
  mock.rpc.mockResolvedValueOnce({ data: { status: "stale" }, error: null });
  expect((await handleStudio(post())).status).toBe(409);
});
test("public content uses only the publishable capability and never falls back to hidden fixture work on provider failure", async () => {
  vi.stubEnv("SUPABASE_URL", "https://synthetic.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "synthetic-publishable");
  vi.stubEnv("SUPABASE_SECRET_KEY", "synthetic-server-secret");
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json(
        caseStudies.slice(0, 1).map((row) => ({ ...row, cover_url: "" })),
      ),
    );
  vi.stubGlobal("fetch", fetcher);
  expect(await publicPortfolio()).toHaveLength(1);
  const [, init] = fetcher.mock.calls[0]!;
  expect(JSON.stringify(init)).not.toContain("synthetic-server-secret");
  expect(init.headers.apikey).toBe("synthetic-publishable");
  fetcher.mockResolvedValueOnce(
    Response.json({ message: "Unavailable" }, { status: 503 }),
  );
  await expect(publicPortfolio()).rejects.toThrow(
    "Published work is temporarily unavailable",
  );
});

test("configured product catalog failure cannot resurrect static products", async () => {
  vi.stubEnv("SUPABASE_URL", "https://synthetic.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "synthetic-publishable");
  vi.stubEnv("SUPABASE_SECRET_KEY", "synthetic-server-secret");
  const fetcher = vi.fn().mockResolvedValue(Response.json([], { status: 200 }));
  vi.stubGlobal("fetch", fetcher);
  expect(await publicMarket()).toEqual([]);
  expect(fetcher.mock.calls[0]?.[1].headers.apikey).toBe("synthetic-publishable");
  expect(JSON.stringify(fetcher.mock.calls)).not.toContain("synthetic-server-secret");
  fetcher.mockResolvedValueOnce(Response.json({ message: "Unavailable" }, { status: 503 }));
  await expect(publicMarket()).rejects.toThrow("Published templates are temporarily unavailable");
});

test("rejects the removed analytics action before any database mutation", async () => {
 expect((await handleStudio(post({ action:"analytics", revision:0, requestKey:crypto.randomUUID(), website:org, organization:org }))).status).toBe(400);
 expect(mock.rpc).not.toHaveBeenCalled();
});
