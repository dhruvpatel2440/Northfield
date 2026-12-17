import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { Meetings } from "../components/app/Meetings";
import { RetainedViews } from "../components/app/RetainedViews";
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));
const actor = "22222222-2222-4222-8222-222222222222",
  founder = "11111111-1111-4111-8111-111111111111",
  other = "44444444-4444-4444-8444-444444444444",
  org = "33333333-3333-4333-8333-333333333333",
  otherOrg = "55555555-5555-4555-8555-555555555555",
  id = "77777777-7777-4777-8777-777777777777";
const data = {
  actor_id: actor,
  organization: org,
  profile: {
    full_name: "Local verified client",
    email: "local@example.invalid",
    phone: "+919999999999",
    business_name: "Local studio",
  },
  founders: [{ id: founder, name: "Local founder" }],
  organizations: [
    { id: org, name: "Local workspace" },
    { id: otherOrg, name: "Other workspace" },
  ],
  recipients: [
    { id: actor, name: "Local client", organization_id: org },
    { id: other, name: "Other client", organization_id: otherOrg },
  ],
  projects: [],
  rows: [],
};
const meeting = {
  id,
  request_id: id,
  title: "Synthetic invitation record",
  status: "requested",
  revision: 1,
  requested_start_at: "2027-02-01T05:30:00Z",
  requested_end_at: "2027-02-01T06:00:00Z",
  starts_at: null,
  ends_at: null,
  meet_url: null,
  shared_notes: "",
  private_notes: null,
  notes_published: false,
  history: [],
  change_request: "",
  proposed_start_at: null,
  client_id: actor,
  initiator_id: founder,
  recipient_id: actor,
  response_due_id: actor,
  invitation_state: "pending",
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("Book a call opens locally with verified profile and preserves draft, focus and filters across close/refresh/tab navigation", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => Response.json(data)),
  );
  const views = { meetings: <Meetings />, overview: <p>Overview</p> };
  const mounted = render(<RetainedViews current="meetings" views={views} />);
  const book = await screen.findByRole("button", {
    name: "Book a call",
  });
  fireEvent.click(book);
  const title = await screen.findByLabelText("Meeting topic");
  expect(
    screen.queryByRole("link", { name: /Book a call/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/Local verified client/)).toBeInTheDocument();
  expect(screen.queryByLabelText("Client workspace")).not.toBeInTheDocument();
  fireEvent.change(title, {
    target: { value: "Retained private invitation draft" },
  });
  fireEvent.change(screen.getByLabelText("Search meetings"), {
    target: { value: "Retained search" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Close invitation form" }),
  );
  expect(book).toHaveFocus();
  fireEvent.click(book);
  expect(title).toHaveValue("Retained private invitation draft");
  fireEvent.click(screen.getByRole("button", { name: "Refresh meetings" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Refresh meetings" }),
    ).toBeEnabled(),
  );
  mounted.rerender(<RetainedViews current="overview" views={views} />);
  mounted.rerender(<RetainedViews current="meetings" views={views} />);
  expect(title).toHaveValue("Retained private invitation draft");
  expect(screen.getByLabelText("Search meetings")).toHaveValue(
    "Retained search",
  );
});
it("resumes public booking in the embedded form and uses one reviewed retry payload with IST display", async () => {
  const posts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (_input, init) => {
      if (init?.method === "POST") {
        posts.push(String(init.body));
        return Response.json(
          { message: "Unknown result. Retry." },
          { status: 503 },
        );
      }
      return Response.json(data);
    }),
  );
  render(<Meetings initialBooking />);
  await screen.findByLabelText("Meeting topic");
  fireEvent.change(screen.getByLabelText("Meeting topic"), {
    target: { value: "An account-bound invitation" },
  });
  fireEvent.change(screen.getByLabelText("Proposed start (IST)"), {
    target: { value: "2027-02-01T11:00" },
  });
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(
    screen.getByRole("button", { name: "Review details" }),
  );
  expect(posts).toHaveLength(0);
  expect(screen.getByText(/Proposed:.*IST/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Confirm and save" }));
  await screen.findByText("Unknown result. Retry.");
  fireEvent.click(screen.getByRole("button", { name: "Confirm and save" }));
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[0]).toBe(posts[1]);
  expect(JSON.parse(posts[0]!)).toMatchObject({
    action: "invite_founder",
    recipient: founder,
    starts_at: "2027-02-01T05:30:00.000Z",
    ends_at: "2027-02-01T06:00:00.000Z",
  });
  expect(JSON.parse(posts[0]!)).not.toHaveProperty("email");
});
it("founder chooses recipients only from the selected trusted workspace", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      Response.json({ ...data, actor_id: founder }),
    ),
  );
  render(<Meetings founder />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Invite client" }),
  );
  fireEvent.change(screen.getByLabelText("Client workspace"), {
    target: { value: org },
  });
  const client = screen.getByLabelText("Verified client");
  expect(
    within(client).getByRole("option", { name: "Local client" }),
  ).toBeInTheDocument();
  expect(
    within(client).queryByRole("option", { name: "Other client" }),
  ).not.toBeInTheDocument();
  fireEvent.change(client, { target: { value: actor } });
  fireEvent.change(screen.getByLabelText("Client workspace"), {
    target: { value: otherOrg },
  });
  expect(client).toHaveValue("");
  expect(
    within(client).queryByRole("option", { name: "Local client" }),
  ).not.toBeInTheDocument();
});
it("keeps edited proposal drafts and blocks silent rebasing after a meeting revision changes", async () => {
  let revision = 1;
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      Response.json({ ...data, rows: [{ ...meeting, revision }] }),
    ),
  );
  render(<Meetings />);
  const heading = await screen.findByRole("heading", {
      name: meeting.title,
      }),
    card = within(heading.closest("section")!);
  fireEvent.click(
    card.getByText("Propose another time", { selector: "summary" }),
  );
  const reason = card.getByLabelText("Reason for the proposed time");
  fireEvent.change(reason, {
    target: { value: "Retained proposed time reason" },
  });
  revision = 2;
  fireEvent.click(screen.getByRole("button", { name: "Refresh meetings" }));
  await waitFor(() =>
    expect(
      card.getByRole("button", {
        name: "Discard response draft and load latest version",
      }),
    ).toBeInTheDocument(),
  );
  expect(reason).toHaveValue("Retained proposed time reason");
  fireEvent.click(
    within(reason.closest("form")!).getByRole("button", { name: "Review details" }),
  );
  await screen.findByText(
    /This meeting changed. Your draft is preserved; discard/,
  );
  expect(reason).toHaveValue("Retained proposed time reason");
});
it("shows response controls only for the actual participant and clears private rows after auth denial", async () => {
  let denied = false;
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      denied
        ? Response.json({ message: "Access denied" }, { status: 403 })
        : Response.json({ ...data, actor_id: other, rows: [meeting] }),
    ),
  );
  render(<Meetings />);
  await screen.findByRole("heading", { name: meeting.title });
  expect(
    screen.queryByText("Respond to invitation", { selector: "summary" }),
  ).not.toBeInTheDocument();
  denied = true;
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Refresh meetings" })),
  );
  await screen.findByText("Access denied");
  expect(
    screen.queryByRole("heading", { name: meeting.title }),
  ).not.toBeInTheDocument();
});
