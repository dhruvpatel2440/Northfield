// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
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
import { handleMeetings } from "../lib/meetings.server";
import { renderNotificationEmail } from "../lib/notification-email";
const id = crypto.randomUUID(),
  recipient = crypto.randomUUID(),
  organization = crypto.randomUUID();
const invite = {
  action: "invite_founder",
  recipient,
  title: "Synthetic account invitation",
  agenda: "A private agenda",
  starts_at: "2027-02-01T05:30:00Z",
  ends_at: "2027-02-01T06:00:00Z",
  confirmed: true,
  requestKey: crypto.randomUUID(),
};
const post = (
  body: object,
  founder = false,
  origin = "https://northfield.test",
) =>
  handleMeetings(
    new Request(
      "https://northfield.test/api/meetings" + (founder ? "?founder=1" : ""),
      {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      },
    ),
  );
beforeEach(() => {
  vi.clearAllMocks();
  mock.identity.mockResolvedValue({
    id: crypto.randomUUID(),
    founder: false,
    mfa: false,
  });
  mock.rpc.mockResolvedValue({
    data: { status: "saved", id, revision: 1 },
    error: null,
  });
});
afterEach(() => vi.unstubAllEnvs());
it("creates account-bound pending invitations without arbitrary email, contact or client org overrides", async () => {
  expect((await post(invite)).status).toBe(200);
  expect(mock.rpc).toHaveBeenLastCalledWith("meeting_action", {
    p_action: "invite_founder",
    p_id: null,
    p_revision: null,
    p_request_key: invite.requestKey,
    p_body: {
      recipient,
      title: invite.title,
      agenda: invite.agenda,
      starts_at: invite.starts_at,
      ends_at: invite.ends_at,
      confirmed: true,
    },
  });
  for (const extra of [
    { email: "arbitrary@example.invalid" },
    { client_id: recipient },
    { organization },
    { confirmed: false },
    { starts_at: "2027-02-01T05:30:00.100Z" },
  ])
    expect((await post({ ...invite, ...extra })).status).toBe(400);
  expect(
    (await post({ ...invite, action: "invite_client", organization })).status,
  ).toBe(403);
  mock.identity.mockResolvedValue({ founder: true, mfa: false });
  expect(
    (await post({ ...invite, action: "invite_client", organization }, true))
      .status,
  ).toBe(403);
  mock.identity.mockResolvedValue({ founder: true, mfa: true });
  expect(
    (await post({ ...invite, action: "invite_client", organization }, true))
      .status,
  ).toBe(200);
});
it("keeps recipient responses revision/idempotency bound and maps schedule, rate, and denial states", async () => {
  const body = {
    action: "invitation_accept",
    id,
    revision: 3,
    requestKey: crypto.randomUUID(),
  };
  expect((await post(body)).status).toBe(200);
  expect(mock.rpc.mock.lastCall![1]).toMatchObject({
    p_id: id,
    p_revision: 3,
    p_request_key: body.requestKey,
    p_body: {},
  });
  for (const [status, http] of [
    ["acceptance_required", 409],
    ["overlap", 409],
    ["stale", 409],
    ["limited", 429],
    ["denied", 403],
    ["missing", 404],
  ] as const) {
    mock.rpc.mockResolvedValueOnce({ data: { status }, error: null });
    expect((await post(body)).status).toBe(http);
  }
  mock.identity.mockResolvedValueOnce(null);
  expect((await post(invite)).status).toBe(401);
  expect((await post(invite, false, "https://evil.test")).status).toBe(403);
});
it("invitation/response emails link to the right authenticated workspace and never disclose an unconfirmed Meet URL", () => {
  for (const kind of [
    "meeting_invitation_client",
    "meeting_invitation_founder",
    "meeting_response_client",
    "meeting_response_founder",
  ] as const) {
    const message = renderNotificationEmail({
      kind,
      project_title: "A safe <topic>",
      revision: 1,
      occurred_at: invite.starts_at,
      app_origin: "https://northfield.test",
      meeting: {
        starts_at: invite.starts_at,
        ends_at: invite.ends_at,
        meet_url: "https://meet.google.com/abc-defg-hij",
      },
    });
    expect(message.htmlContent).toContain(
      kind.endsWith("founder")
        ? "/console?tab=meetings"
        : "/space?tab=meetings",
    );
    expect(message.textContent).toContain("IST");
    expect(message.htmlContent).not.toContain('href="https://meet.google.com');
    expect(message.htmlContent).not.toContain("A safe <topic>");
  }
});
