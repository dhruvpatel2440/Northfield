import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FounderLeads } from "../components/app/Leads";
const id = "4c2be76b-a939-4d9f-b315-3a37705bbf8e";
const lead = {
  id,
  stage: "accepted",
  notes: "Original note",
  follow_up_date: "2026-01-01",
  qualified_at: null,
  accepted_at: null,
  first_paid_at: null,
  organization_id: null,
  project_id: null,
  revision: 1,
  created_at: "2026-12-15T00:00:00Z",
  updated_at: "2026-12-15T00:00:00Z",
  payload: {
    name: "Test Client",
    email: "buyer@example.com",
    business: "Test Business",
    service: "web",
    details: "A fictional website project",
    budget: "To discuss",
  },
  history: [],
};
const reply = (body: object, status = 200) =>
  Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    }),
  );
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it("retains private draft notes through refresh and refuses silently rebasing stale edits", async () => {
  let revision = 1;
  const fetcher = vi.fn((_url: string, init?: RequestInit) =>
    reply(
      init?.method === "POST"
        ? { status: "saved" }
        : { rows: [{ ...lead, revision }], total: 1, organizations: [] },
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  render(<FounderLeads />);
  const input = await screen.findByLabelText("Private studio notes");
  fireEvent.change(input, { target: { value: "Unsaved follow-up" } });
  fireEvent.click(screen.getByRole("button", { name: "Refresh leads" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Refresh leads" })).toBeEnabled(),
  );
  expect(input).toHaveValue("Unsaved follow-up");
  fireEvent.change(screen.getByLabelText("Search leads"), {
    target: { value: "No matching client" },
  });
  fireEvent.change(screen.getByLabelText("Search leads"), {
    target: { value: "" },
  });
  expect(input).toHaveValue("Unsaved follow-up");
  revision = 2;
  fireEvent.click(screen.getByRole("button", { name: "Refresh leads" }));
  await screen.findByText("Revision 2");
  fireEvent.submit(input.closest("form")!);
  expect(
    await screen.findByText(/changed while you were editing/),
  ).toBeTruthy();
  expect(input).toHaveValue("Unsaved follow-up");
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
});
it("reviews access and original email before conversion and retries the same request after failure", async () => {
  const fetcher = vi.fn((_url: string, init?: RequestInit) =>
    reply(
      init?.method === "POST"
        ? { message: "Temporary error; draft retained" }
        : { rows: [lead], total: 1, organizations: [] },
      init?.method === "POST" ? 503 : 200,
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  render(<FounderLeads />);
  const title = await screen.findByLabelText("Draft project title");
  const form = title.closest("form")!;
  fireEvent.change(
    within(form).getByLabelText(
      "Conversion reason / accepted proposal reference",
    ),
    { target: { value: "Proposal TEST-001 accepted" } },
  );
  fireEvent.click(within(form).getByRole("checkbox"));
  fireEvent.submit(form);
  expect(fetcher.mock.calls.some(([, init]) => init?.method === "POST")).toBe(
    false,
  );
  expect(within(form).getByText(/Contact: buyer@example.com/)).toBeTruthy();
  fireEvent.submit(form);
  await screen.findByText("Temporary error; draft retained");
  fireEvent.submit(form);
  await waitFor(() =>
    expect(
      fetcher.mock.calls.filter(([, init]) => init?.method === "POST"),
    ).toHaveLength(2),
  );
  const calls = fetcher.mock.calls.filter(
    ([, init]) => init?.method === "POST",
  );
  expect(calls[0]![1]!.body).toBe(calls[1]![1]!.body);
});
it("keeps filters and drafts when a transient refresh fails", async () => {
  let fail = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      reply(
        fail
          ? { message: "Apply migration" }
          : { rows: [lead], total: 1, organizations: [] },
        fail ? 503 : 200,
      ),
    ),
  );
  render(<FounderLeads />);
  const input = await screen.findByLabelText("Private studio notes");
  fireEvent.change(input, { target: { value: "Keep this note" } });
  fireEvent.change(screen.getByLabelText("Search leads"), {
    target: { value: "Test Business" },
  });
  fail = true;
  fireEvent.click(screen.getByRole("button", { name: "Refresh leads" }));
  await screen.findByRole("alert");
  expect(input).toHaveValue("Keep this note");
  expect(screen.getByLabelText("Search leads")).toHaveValue("Test Business");
});
