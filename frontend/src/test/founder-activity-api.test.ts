// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mock.identity, authContext: () => ({ client: { rpc: mock.rpc }, headers: new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" }) }) }));
import { handleActivity } from "../lib/activity.server";
import { recordAuthActivity } from "../lib/auth-activity.server";
const id = crypto.randomUUID(), eventId = "founder:" + id;
const page = { status: "ok", rows: [], total: 0, anchor: null, next: null, coverage: { historical: "Retained only", future: "Transactional gaps" } };
const get = (query = "") => new Request("http://localhost:4193/api/activity" + query);
beforeEach(() => { vi.clearAllMocks(); mock.identity.mockResolvedValue({ id, founder: true, mfa: true }); mock.rpc.mockResolvedValue({ data: page, error: null }); });
afterEach(() => vi.unstubAllEnvs());
it("denies clients, missing sessions and non-MFA founders before any private query; read-only API", async () => {
 for (const [user, status] of [[null, 401], [{ id, founder: false, mfa: true }, 403], [{ id, founder: true, mfa: false }, 403]] as const) { mock.identity.mockResolvedValue(user); expect((await handleActivity(get())).status).toBe(status); }
 expect(mock.rpc).not.toHaveBeenCalled(); mock.identity.mockResolvedValue({ id, founder: true, mfa: true }); expect((await handleActivity(new Request(get(), { method: "DELETE" }))).status).toBe(405);
});
it("validates bounded filters/paired cursors, keeps private projections and rejects invented mutation controls", async () => {
 const response = await handleActivity(get("?category=billing&actor=" + id + "&limit=20")); expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store");
 expect(mock.rpc).toHaveBeenCalledWith("founder_activity", expect.objectContaining({ p_action: "list", p_body: expect.objectContaining({ category: "billing", actor: id, limit: 20 }) }));
 for (const q of ["?limit=51", "?category=secret", "?actor=unknown", "?q=a&q=b", "?beforeId=" + eventId, "?from=not-a-date", "?action=delete", "?id=" + eventId + "&options=1", "?options=1&category=auth"]) expect((await handleActivity(get(q))).status).toBe(400);
});
it("resolves only server-selected safe sections and returns generic unavailable/failure states", async () => {
 mock.rpc.mockResolvedValue({ data: { status: "unavailable" }, error: null }); expect((await handleActivity(get("?id=" + eventId))).status).toBe(410);
 mock.rpc.mockResolvedValue({ data: { status: "ok", target: { available: false, id: null, event_id: eventId, title: "Record unavailable", section: "audit", source: "founder_audit" } }, error: null }); expect((await handleActivity(get("?id=" + eventId))).status).toBe(400);
 mock.rpc.mockResolvedValue({ data: null, error: new Error("PRIVATE SQL detail") }); const r = await handleActivity(get()); expect(r.status).toBe(503); expect(await r.text()).not.toContain("PRIVATE SQL");
});
it("auth logging sends only fixed redacted fields, uses server-only credentials and cannot alter provider outcomes", async () => {
 vi.stubEnv("SUPABASE_URL", "https://fixture.invalid"); vi.stubEnv("SUPABASE_SECRET_KEY", "synthetic-server-key"); const transport = vi.fn().mockResolvedValue(Response.json({ status: "saved" })); const correlation = crypto.randomUUID();
 expect(await recordAuthActivity({ action: "login", result: "rejected", actor: id, correlation }, transport)).toBe("saved");
 expect(JSON.parse(transport.mock.calls[0]![1].body)).toEqual({ p_id: correlation, p_action: "login", p_result: "rejected", p_actor: null }); expect(transport.mock.calls[0]![0].toString()).toBe("https://fixture.invalid/rest/v1/rpc/record_auth_activity");
 expect(await recordAuthActivity({ action: "login", result: "accepted", actor: id, correlation }, vi.fn().mockRejectedValue(new Error("transport outage")))).toBe("unavailable");
});
