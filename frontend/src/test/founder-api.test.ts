// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({
  identity: mocks.identity,
  authContext: () => ({ client: { rpc: mocks.rpc }, headers: new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" }) }),
}));
import { handleFounder } from "../lib/founder.server";
const org = crypto.randomUUID();
const post = (body: object, origin = "https://northfield.test") => new Request("https://northfield.test/api/founder", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  mocks.identity.mockResolvedValue({ founder: true, mfa: true });
  mocks.rpc.mockResolvedValue({ data: { status: "saved", id: org }, error: null });
});
afterEach(() => vi.unstubAllEnvs());
it("rejects missing sessions, clients and founders without MFA before any RPC", async () => {
  for (const [identity, status] of [[null, 401], [{ founder: false, mfa: true }, 403], [{ founder: true, mfa: false }, 403]] as const) {
    mocks.identity.mockResolvedValue(identity);
    expect((await handleFounder(new Request("https://northfield.test/api/founder"))).status).toBe(status);
  }
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("rejects cross-origin requests, role escalation fields and oversized bodies", async () => {
  const body = { action: "create_organization", name: "Test studio", requestKey: crypto.randomUUID() };
  expect((await handleFounder(post(body, "https://attacker.test"))).status).toBe(403);
  expect((await handleFounder(post({ ...body, founder: true }))).status).toBe(400);
  expect((await handleFounder(post({ ...body, name: "x".repeat(25000) }))).status).toBe(413);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("normalizes verified-client operations and uses only caller-scoped RPCs", async () => {
  const requestKey = crypto.randomUUID();
  const response = await handleFounder(post({ action: "add_client", organization: org, email: " CLIENT@example.com ", role: "owner", requestKey }));
  expect(response.status).toBe(200);
  expect(mocks.rpc).toHaveBeenCalledWith("founder_action", { p_action: "add_client", p_request_key: requestKey, p_org: org, p_record: null, p_revision: null, p_body: { email: "client@example.com", role: "owner" } });
  expect(response.headers.get("cache-control")).toContain("no-store");
});
it("maps stale revisions to conflict and does not report database failures as saved", async () => {
  const body = { action: "create_organization", name: "Test studio", requestKey: crypto.randomUUID() };
  mocks.rpc.mockResolvedValue({ data: { status: "stale" }, error: null });
  expect((await handleFounder(post(body))).status).toBe(409);
  mocks.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
  expect((await handleFounder(post(body))).status).toBe(503);
});

it("validates client onboarding and explicit project visibility without accepting account credentials", async () => {
  const requestKey = crypto.randomUUID();
  const client = { action: "create_client", organization: null, name: "Test Client", email: " CLIENT@example.com ", phone: "", company: "", role: "owner", requestKey };
  expect((await handleFounder(post(client))).status).toBe(200);
  expect(mocks.rpc).toHaveBeenLastCalledWith("founder_action", expect.objectContaining({ p_action: "create_client", p_body: expect.objectContaining({ email: "client@example.com" }) }));
  expect((await handleFounder(post({ ...client, password: "Do not set client passwords" }))).status).toBe(400);
  expect((await handleFounder(post({ ...client, role: "founder" }))).status).toBe(400);
  expect((await handleFounder(post({ action: "create_project", organization: org, title: "Client website", scope: "Scope", due_date: "", published: true, requestKey }))).status).toBe(200);
  expect(mocks.rpc).toHaveBeenLastCalledWith("founder_action", expect.objectContaining({ p_body: expect.objectContaining({ published: true }) }));
});

it("accepts secure work previews and rejects script, credential-bearing and insecure URLs", async () => {
  const base = { action: "create_project", organization: org, title: "Preview project", scope: "", due_date: "", requestKey: crypto.randomUUID() };
  for (const preview_url of ["javascript:alert(1)", "http://example.com", "https://user:pass@example.com"]) expect((await handleFounder(post({ ...base, preview_url }))).status).toBe(400);
  expect((await handleFounder(post({ ...base, preview_url: "https://example.com/preview" }))).status).toBe(200);
});

it("preserves an existing preview when an older project editor omits the optional preview field", async () => {
  const body = { action: "save_project", organization: org, record: crypto.randomUUID(), revision: 2, title: "Existing preview project", scope: "Existing scope", due_date: "", status: "review", published: true, requestKey: crypto.randomUUID() };
  expect((await handleFounder(post(body))).status).toBe(200);
  expect(mocks.rpc.mock.calls[0]?.[1].p_body).not.toHaveProperty("preview_url");
});
