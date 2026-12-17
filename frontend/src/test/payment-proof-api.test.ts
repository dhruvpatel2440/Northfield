// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn(), upload: vi.fn(), download: vi.fn(), remove: vi.fn(), from: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mocks.identity, authContext: () => ({ client: { rpc: mocks.rpc }, headers: new Headers() }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ storage: { from: mocks.from } }) }));
import { handleBilling } from "../lib/billing.server";
const invoice = "11111111-1111-4111-8111-111111111111", proof = "22222222-2222-4222-8222-222222222222", key = "33333333-3333-4333-8333-333333333333";
const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const upload = (body: Uint8Array = bytes, origin = "https://northfield.test") => new Request("https://northfield.test/api/billing?proof=upload&invoice=" + invoice, { method: "POST", headers: { origin, "Content-Type": "application/octet-stream", "x-file-name": "private.png", "x-proof-key": key }, body: body as BodyInit });
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test"); vi.stubEnv("SUPABASE_URL", "https://synthetic.supabase.co"); vi.stubEnv("SUPABASE_SECRET_KEY", "synthetic-secret");
  mocks.identity.mockResolvedValue({ id: invoice, founder: false, mfa: false });
  mocks.from.mockReturnValue({ upload: mocks.upload, download: mocks.download, remove: mocks.remove });
  mocks.upload.mockResolvedValue({ error: null }); mocks.remove.mockResolvedValue({ error: null }); mocks.download.mockResolvedValue({ error: null, data: new Blob([bytes], { type: "image/png" }) });
  mocks.rpc.mockImplementation(async (_name, args) => ({ error: null, data: args.p_action === "proof_cleanup" ? { status: "ok", files: [] } : { status: "ok", id: proof, path: invoice + "/private-key", ready: false, name: "private.png", mime: "image/png" } }));
});
afterEach(() => vi.unstubAllEnvs());
test("denies guest, foreign origin and founder without MFA before private storage", async () => {
  mocks.identity.mockResolvedValueOnce(null); expect((await handleBilling(upload())).status).toBe(401);
  expect((await handleBilling(upload(bytes, "https://evil.test"))).status).toBe(403);
  mocks.identity.mockResolvedValueOnce({ id: invoice, founder: true, mfa: false });
  expect((await handleBilling(new Request(`https://northfield.test/api/billing?proof=${proof}&invoice=${invoice}&founder=1`))).status).toBe(403);
  expect(mocks.from).not.toHaveBeenCalled();
});
test("rejects wrong signature and oversized screenshots without reservation", async () => {
  expect((await handleBilling(upload(new Uint8Array([1, 2, 3])))).status).toBe(400);
  expect((await handleBilling(upload(new Uint8Array(5242881)))).status).toBe(413);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
test("uploads private evidence through authorized reservation and returns only its identifier", async () => {
  const response = await handleBilling(upload()); expect(response.status).toBe(200); expect(await response.json()).toEqual({ id: proof });
  expect(mocks.from).toHaveBeenCalledWith("northfield-payment-proofs");
  expect(mocks.upload).toHaveBeenCalledWith(invoice + "/private-key", bytes, expect.objectContaining({ upsert: false, contentType: "image/png" }));
  expect(mocks.rpc).toHaveBeenCalledWith("billing_action", expect.objectContaining({ p_action: "proof_reserve", p_invoice: invoice, p_request_key: key, p_body: expect.objectContaining({ mime: "image/png", size: 8, sha256: expect.stringMatching(/^[a-f0-9]{64}$/) }) }));
});
test("retries identical stored bytes but rejects conflicting bytes under the same reservation", async () => {
  mocks.upload.mockResolvedValue({ error: new Error("Already exists") });
  expect((await handleBilling(upload())).status).toBe(200);
  mocks.download.mockResolvedValueOnce({ error: null, data: new Blob([new Uint8Array([9])]) });
  expect((await handleBilling(upload())).status).toBe(409);
});
test("authorizes downloads before storage and sends private attachment responses", async () => {
  const request = () => new Request(`https://northfield.test/api/billing?proof=${proof}&invoice=${invoice}`);
  mocks.rpc.mockResolvedValueOnce({ data: { status: "missing" }, error: null });
  expect((await handleBilling(request())).status).toBe(404); expect(mocks.download).not.toHaveBeenCalled();
  const response = await handleBilling(request()); expect(response.status).toBe(200); expect(response.headers.get("cache-control")).toBe("private, no-store"); expect(response.headers.get("content-disposition")).toContain("attachment"); expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
});
test("marks unused evidence before removal and compensates failed completion", async () => {
  const response = await handleBilling(new Request(`https://northfield.test/api/billing?proof=${proof}&invoice=${invoice}`, { method: "DELETE", headers: { origin: "https://northfield.test" } }));
  expect(response.status).toBe(200); expect(mocks.rpc.mock.calls.map(call => call[1].p_action)).toEqual(["proof_discard", "proof_purged"]);
  mocks.rpc.mockImplementation(async (_name, args) => ({ error: null, data: args.p_action === "proof_complete" ? { status: "late" } : args.p_action === "proof_cleanup" ? { status: "ok", files: [] } : { status: "ok", id: proof, path: "private-key" } }));
  expect((await handleBilling(upload())).status).toBe(409);
  expect(mocks.remove).toHaveBeenLastCalledWith(["private-key"]);
});
