// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ identity: vi.fn(), rpc: vi.fn() }));
vi.mock("../lib/auth.server", () => ({ identity: mocks.identity, authContext: () => ({ client: { rpc: mocks.rpc }, headers: new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" }) }) }));
import { handleMeetings } from "../lib/meetings.server";
import { renderNotificationEmail } from "../lib/notification-email";
const id = crypto.randomUUID(), requestKey = crypto.randomUUID(), url = "https://northfield.test/api/meetings";
const post = (body: object, founder = true, origin = "https://northfield.test") => new Request(url + (founder ? "?founder=1" : ""), { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });
const body = { action: "confirm", id, revision: 1, requestKey, title: "A project call", starts_at: "2027-01-05T05:30:00Z", ends_at: "2027-01-05T06:00:00Z", meet_url: "https://meet.google.com/abc-defg-hij" };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test"); mocks.identity.mockResolvedValue({ id: crypto.randomUUID(), founder: true, mfa: true }); mocks.rpc.mockResolvedValue({ data: { status: "saved" }, error: null }); });
afterEach(() => vi.unstubAllEnvs());
it("requires verified identity, founder MFA and same-origin mutations", async () => {
  mocks.identity.mockResolvedValue(null); expect((await handleMeetings(new Request(url))).status).toBe(401);
  for (const user of [{ founder: false, mfa: true }, { founder: true, mfa: false }]) { mocks.identity.mockResolvedValue(user); expect((await handleMeetings(post(body))).status).toBe(403); }
  mocks.identity.mockResolvedValue({ founder: true, mfa: true }); expect((await handleMeetings(post(body, true, "https://attacker.test"))).status).toBe(403); expect(mocks.rpc).not.toHaveBeenCalled();
});
it("limits clients to scoped reads and change requests, rejects malicious links and oversized input", async () => {
  mocks.identity.mockResolvedValue({ founder: false }); expect((await handleMeetings(post(body, false))).status).toBe(403);
  expect((await handleMeetings(post({ ...body, meet_url: "javascript:alert(1)" }, false))).status).toBe(400);
  expect((await handleMeetings(post({ ...body, title: "x".repeat(25000) }, false))).status).toBe(413);
  expect(mocks.rpc).not.toHaveBeenCalled();
  expect((await handleMeetings(post({ action: "request_change", id, revision: 1, requestKey, reason: "Please move the call", proposed_start_at: body.starts_at }, false))).status).toBe(200);
  expect(mocks.rpc).toHaveBeenCalledWith("meeting_action", expect.objectContaining({ p_action: "request_change", p_id: id, p_revision: 1 }));
});
it("returns conflicts without retrying or reporting success", async () => { mocks.rpc.mockResolvedValue({ data: { status: "overlap" }, error: null }); expect((await handleMeetings(post(body))).status).toBe(409); expect(mocks.rpc).toHaveBeenCalledTimes(1); });
it("emails include IST, old and new time, escaped titles and only valid confirmation links", () => {
  const input = { kind: "meeting_rescheduled" as const, project_title: "Call <script>", revision: 2, occurred_at: body.starts_at, app_origin: "http://127.0.0.1:4173", meeting: { ...body, previous_start: "2027-01-04T05:30:00Z" } };
  const rendered = renderNotificationEmail(input); expect(rendered.textContent).toContain("Previous time"); expect(rendered.textContent).toContain("IST"); expect(rendered.htmlContent).toContain('href="https://meet.google.com/abc-defg-hij"'); expect(rendered.htmlContent).not.toContain("Call <script>");
  expect(renderNotificationEmail({ ...input, kind: "meeting_cancelled" }).htmlContent).not.toContain('href="https://meet.google.com');
  expect(renderNotificationEmail({ ...input, meeting: { ...input.meeting, meet_url: "https://attacker.test" } }).htmlContent).not.toContain("attacker.test");
});
