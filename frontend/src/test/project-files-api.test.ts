// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn(), upload: vi.fn(), download: vi.fn(), serviceRpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mocks.identity, authContext: () => ({ client: { rpc: mocks.rpc }, headers: new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" }) }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ rpc: mocks.serviceRpc, storage: { from: () => ({ upload: mocks.upload, download: mocks.download, remove: vi.fn() }) } }) }));
import { handleProjectFiles } from "../lib/project-files.server";
import { detectProjectFile } from "../lib/project-files-contract";
const project = crypto.randomUUID(), id = crypto.randomUUID(), requestKey = crypto.randomUUID();
const png = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0]);
const endpoint = "https://northfield.test/api/project-files?project=" + project;
const upload = (name = "logo.png", bytes = png, extra: Record<string, string> = {}) => new Request(endpoint, { method: "POST", headers: { origin: "https://northfield.test", "content-type": "application/octet-stream", "x-northfield-file": encodeURIComponent(JSON.stringify({ project, name, size: bytes.byteLength, kind: "asset", requestKey })), ...extra }, body: bytes });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test"); vi.stubEnv("SUPABASE_URL", "https://example.supabase.co"); vi.stubEnv("SUPABASE_SECRET_KEY", "test-server-only-key");
  mocks.identity.mockResolvedValue({ id: crypto.randomUUID(), founder: false, mfa: false });
  mocks.serviceRpc.mockResolvedValue({ data: { status: "ok", files: [] }, error: null });
});
afterEach(() => vi.unstubAllEnvs());
it("rejects unauthenticated, non-founder, cross-origin and oversized uploads before storage access", async () => {
  mocks.identity.mockResolvedValue(null); expect((await handleProjectFiles(upload())).status).toBe(401);
  mocks.identity.mockResolvedValue({ founder: false });
  expect((await handleProjectFiles(new Request(endpoint + "&founder=1"))).status).toBe(403);
  expect((await handleProjectFiles(upload("logo.png", png, { origin: "https://attacker.test" }))).status).toBe(403);
  expect((await handleProjectFiles(upload("logo.png", png, { "content-length": "20971521" }))).status).toBe(413);
  expect(mocks.rpc).not.toHaveBeenCalled(); expect(mocks.upload).not.toHaveBeenCalled();
});
it("checks project access before reading bytes and rejects renamed active content", async () => {
  mocks.rpc.mockResolvedValue({ data: { status: "denied" }, error: null });
  expect((await handleProjectFiles(upload())).status).toBe(403);
  mocks.rpc.mockResolvedValue({ data: { status: "ok" }, error: null });
  expect((await handleProjectFiles(upload("logo.png", new TextEncoder().encode("<script>alert(1)</script>")))).status).toBe(400);
  expect((await handleProjectFiles(upload("../logo.png"))).status).toBe(400);
  expect(detectProjectFile("logo.svg", new TextEncoder().encode("<svg/>"))).toBeNull();
  expect(mocks.upload).not.toHaveBeenCalled();
});
it("writes validated bytes once and completes only after storage confirms the object", async () => {
  let completed = false;
  mocks.rpc.mockImplementation(async (_name, args) => ({ error: null, data: args.p_action === "reserve" ? { status: "ok", id, path: "org/project/file", ready: false } : args.p_action === "complete" ? { status: completed ? "saved" : "pending", id } : { status: "ok" } }));
  mocks.upload.mockImplementation(async () => { completed = true; return { error: null }; });
  expect((await handleProjectFiles(upload())).status).toBe(200);
  expect(mocks.upload).toHaveBeenCalledWith("org/project/file", png, expect.objectContaining({ contentType: "image/png", upsert: false }));
  expect(mocks.rpc).toHaveBeenCalledWith("project_files", expect.objectContaining({ p_action: "reserve", p_body: expect.objectContaining({ sha256: expect.stringMatching(/^[0-9a-f]{64}$/), mime: "image/png" }) }));
});
it("failed storage cannot report a successful upload", async () => {
  mocks.rpc.mockImplementation(async (_name, args) => ({ error: null, data: args.p_action === "reserve" ? { status: "ok", id, path: "org/project/file", ready: false } : { status: args.p_action === "complete" ? "pending" : "ok" } }));
  mocks.upload.mockResolvedValue({ error: new Error("Storage unavailable") });
  expect((await handleProjectFiles(upload())).status).toBe(503);
});
it("download rechecks permission and serves attachments without reusable storage URLs", async () => {
  mocks.rpc.mockResolvedValue({ data: { status: "ok", name: "Brand assets.pdf", path: "org/project/file" }, error: null });
  mocks.download.mockResolvedValue({ data: new Blob(["file bytes"]), error: null });
  const response = await handleProjectFiles(new Request(endpoint + "&download=" + id));
  expect(response.status).toBe(200); expect(await response.text()).toBe("file bytes");
  expect(response.headers.get("content-disposition")).toContain("attachment;");
  expect(response.headers.get("content-type")).toBe("application/octet-stream");
  expect(response.headers.get("cache-control")).toContain("no-store"); expect(response.headers.get("location")).toBeNull();
  mocks.rpc.mockResolvedValue({ data: { status: "denied" }, error: null });
  expect((await handleProjectFiles(new Request(endpoint + "&download=" + id))).status).toBe(403);
  expect(mocks.download).toHaveBeenCalledTimes(1);
});
