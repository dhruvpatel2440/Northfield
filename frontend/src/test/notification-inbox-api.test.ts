// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mock.identity, authContext: () => ({ client: { rpc: mock.rpc }, headers: new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" }) }) }));
import { handleInbox } from "../lib/inbox.server";
const id = crypto.randomUUID();
const page = { status: "ok", rows: [], unread: 0, total: 0, next: null, anchor: "0" };
const get = (query = "") => new Request("http://localhost:4192/api/inbox" + query);
const post = (body: object, extra: Record<string, string> = {}) => new Request("http://localhost:4192/api/inbox", { method: "POST", headers: { origin: "http://localhost:4192", "Content-Type": "application/json", ...extra }, body: JSON.stringify(body) });
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NORTHFIELD_APP_ORIGIN", "http://localhost:4192"); mock.identity.mockResolvedValue({ id, founder: false, mfa: false }); mock.rpc.mockResolvedValue({ data: page, error: null }); });
afterEach(() => vi.unstubAllEnvs());
it("keeps inbox reads private and separate from queue controls, with bounded validated filters", async () => {
 const response = await handleInbox(get("?category=meeting&read=unread&q=call&limit=20&anchor=120&before=80")); expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toContain("no-store");
 expect(mock.rpc).toHaveBeenCalledWith("notification_inbox", { p_action: "list", p_founder: false, p_body: { category: "meeting", read: "unread", q: "call", limit: 20, anchor: "120", before: "80" } });
 for (const query of ["?recipient=" + id, "?limit=1000", "?category=billing&category=meeting", "?read=bad", "?before=-1", "?id=" + id + "&count=1", "?founder=0"]) expect((await handleInbox(get(query))).status).toBe(400);
});
it("enforces verified identity and founder MFA before inbox or privileged email actions", async () => {
 mock.identity.mockResolvedValue(null); expect((await handleInbox(get())).status).toBe(401);
 mock.identity.mockResolvedValue({ id, founder: true, mfa: false }); expect((await handleInbox(get("?founder=1"))).status).toBe(403); expect(mock.rpc).not.toHaveBeenCalled();
 mock.identity.mockResolvedValue({ id, founder: true, mfa: true }); expect((await handleInbox(get("?founder=1"))).status).toBe(200);
});
it("scopes idempotent read mutations and rejects recipient, queue, origin and large-body tampering", async () => {
 mock.rpc.mockResolvedValue({ data: { status: "saved" }, error: null });
 expect((await handleInbox(post({ action: "read", id }))).status).toBe(200); expect(mock.rpc).toHaveBeenLastCalledWith("notification_inbox", { p_action: "read", p_body: { id }, p_founder: false });
 expect((await handleInbox(post({ action: "read_all", anchor: "125" }))).status).toBe(200);
 for (const body of [{ action: "read", id, recipient: id }, { action: "process" }, { action: "retry", id }, { action: "read_all" }]) expect((await handleInbox(post(body))).status).toBe(400);
 expect((await handleInbox(post({ action: "read", id }, { origin: "https://attacker.invalid" }))).status).toBe(403);
 expect((await handleInbox(post({ action: "read", id }, { "sec-fetch-site": "cross-site" }))).status).toBe(403);
 expect((await handleInbox(post({ junk: "x".repeat(4200) }))).status).toBe(413);
});
it("revalidates safe record targets, unavailable access and count-only responses", async () => {
 mock.rpc.mockResolvedValue({ data: { status: "unavailable" }, error: null }); expect((await handleInbox(get("?id=" + id))).status).toBe(410);
 mock.rpc.mockResolvedValue({ data: { status: "denied" }, error: null }); expect((await handleInbox(get())).status).toBe(403);
 mock.rpc.mockResolvedValue({ data: { status: "ok", unread: 5, anchor: "12" }, error: null }); expect(await (await handleInbox(get("?count=1"))).json()).toEqual({ status: "ok", unread: 5, anchor: "12" });
 mock.rpc.mockResolvedValue({ data: { status: "ok", target: { id, title: "Safe target", summary: "requested", section: "meetings", href: "javascript:alert(1)" } }, error: null }); expect((await handleInbox(get("?id=" + id))).status).toBe(400);
 mock.rpc.mockResolvedValue({ data: null, error: new Error("private DB detail") }); const response = await handleInbox(get()); expect(response.status).toBe(503); expect(await response.text()).not.toContain("private DB detail");
});
