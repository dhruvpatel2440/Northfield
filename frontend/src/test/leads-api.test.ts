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
import { handleLeads } from "../lib/leads.server";
const url = "https://northfield.test/api/leads",
  body = {
    action: "update",
    id: crypto.randomUUID(),
    revision: 1,
    requestKey: crypto.randomUUID(),
    stage: "contacted",
    notes: "Follow-up",
    follow_up_date: "",
    reason: "Discussed scope",
  };
const post = (value: object = body, origin = "https://northfield.test") =>
  new Request(url, {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(value),
  });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  mocks.identity.mockResolvedValue({ founder: true, mfa: true });
  mocks.rpc.mockResolvedValue({ data: { status: "saved" }, error: null });
});
afterEach(() => vi.unstubAllEnvs());
it("blocks signed-out users, clients and founders without MFA before any database call", async () => {
  mocks.identity.mockResolvedValue(null);
  expect((await handleLeads(new Request(url))).status).toBe(401);
  for (const user of [
    { founder: false, mfa: true },
    { founder: true, mfa: false },
  ]) {
    mocks.identity.mockResolvedValue(user);
    expect((await handleLeads(post())).status).toBe(403);
  }
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("refuses cross-origin writes, unreviewed access, oversized bodies and unsupported fields", async () => {
  expect((await handleLeads(post(body, "https://attacker.test"))).status).toBe(
    403,
  );
  expect(
    (await handleLeads(post({ ...body, notes: "x".repeat(25000) }))).status,
  ).toBe(413);
  expect(
    (await handleLeads(post({ ...body, email: "replacement@example.com" })))
      .status,
  ).toBe(400);
  const convert = {
    ...body,
    action: "convert",
    organization: null,
    client_name: "Test",
    company: "Client",
    project_title: "Website",
    scope: "",
    due_date: "",
    milestone: "",
    reason: "Accepted proposal",
    access_confirmed: false,
  };
  delete (convert as Partial<typeof body>).stage;
  delete (convert as Partial<typeof body>).notes;
  delete (convert as Partial<typeof body>).follow_up_date;
  expect((await handleLeads(post(convert))).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("retains version and retry key and surfaces stale conflicts or unavailable migrations honestly", async () => {
  expect((await handleLeads(post())).status).toBe(200);
  expect(mocks.rpc).toHaveBeenCalledWith(
    "lead_action",
    expect.objectContaining({
      p_id: body.id,
      p_revision: 1,
      p_request_key: body.requestKey,
    }),
  );
  mocks.rpc.mockResolvedValue({ data: { status: "stale" }, error: null });
  expect((await handleLeads(post())).status).toBe(409);
  mocks.rpc.mockResolvedValue({ data: null, error: Error("missing function") });
  const response = await handleLeads(new Request(url));
  expect(response.status).toBe(503);
  expect(await response.text()).toContain("migration");
});
