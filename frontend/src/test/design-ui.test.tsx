import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { Design } from "../components/app/Design";
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <span>{children}</span>
  ),
}));
const org = "4c2be76b-a939-4d9f-b315-3a37705bbf8e";
const record = {
  id: org,
  organization_id: org,
  project_id: org,
  title: "Café artwork",
  brief: "Original campaign brief for a synthetic café.",
  deadline: "2027-01-10",
  status: "requested",
  revision: 1,
  scope_version: 0,
  draft_version: 0,
  scope: "",
  terms: "",
  amount_paise: 0,
  included_revisions: 0,
  used_revisions: 0,
  invoice_id: null,
  invoice_status: null,
  accepted_by: null,
  accepted_at: null,
  approved_by: null,
  approved_at: null,
  final_file_id: null,
  created_at: "2026-12-15T00:00:00Z",
  history: [],
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
test("studio drafts choose explicitly shared files by name and preserve selection when the file list refreshes", async () => {
  const file = "7ac64bf1-b38d-4e98-a233-1dbf976549d4";
  vi.stubGlobal("fetch", vi.fn((url: string) => Promise.resolve(Response.json(url.startsWith("/api/project-files") ? { files: [{ id: file, name: "cafe-draft-v1.png", kind: "deliverable", published: true, revision: 2 }, { id: org, name: "private.png", kind: "deliverable", published: false, revision: 1 }] } : { rows: [{ ...record, status: "in_progress", accepted_at: "2026-12-15T00:00:00Z" }], total: 1, owner: false, organizations: [], projects: [] }))));
  render(<Design founder />);
  const selector = await screen.findByLabelText("Shared draft file");
  await waitFor(() => expect(screen.getByRole("option", { name: /cafe-draft-v1.png/, hidden: true })).toBeInTheDocument());
  expect(screen.queryByRole("option", { name: "private.png", hidden: true })).toBeNull();
  fireEvent.change(selector, { target: { value: file } });
  fireEvent.click(screen.getByRole("button", { name: "Refresh shared files", hidden: true }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Refresh shared files", hidden: true })).toBeEnabled());
  expect(selector).toHaveValue(file);
});
test("design scope drafts survive refresh and filtering, and newer revisions block silent rebasing", async () => {
  let revision = 1;
  const fetcher = vi.fn(() =>
    Promise.resolve(
      Response.json({
        rows: [{ ...record, revision }],
        total: 1,
        owner: false,
        organizations: [{ id: org, name: "Café" }],
        projects: [],
      }),
    ),
  );
  vi.stubGlobal("fetch", fetcher);
  render(<Design founder />);
  const scope = await screen.findByLabelText("Versioned scope");
  fireEvent.change(scope, {
    target: { value: "Unsaved campaign scope with three deliverables" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Refresh requests" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Refresh requests" }),
    ).toBeEnabled(),
  );
  expect(scope).toHaveValue("Unsaved campaign scope with three deliverables");
  fireEvent.change(screen.getByLabelText("Search requests"), {
    target: { value: "missing" },
  });
  fireEvent.change(screen.getByLabelText("Search requests"), {
    target: { value: "" },
  });
  expect(scope).toHaveValue("Unsaved campaign scope with three deliverables");
  revision = 2;
  fireEvent.click(screen.getByRole("button", { name: "Refresh requests" }));
  expect(
    await screen.findByText(
      "A newer request version is available. Your draft is preserved.",
    ),
  ).toBeInTheDocument();
});
test("owner scope acceptance requires review and retries the same confirmed payload after a failed save", async () => {
  const posts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts.push(String(init.body));
        return Promise.resolve(
          Response.json(
            { message: "Payment setup unavailable" },
            { status: 503 },
          ),
        );
      }
      return Promise.resolve(
        Response.json({
          rows: [
            {
              ...record,
              scope: "Three social posters with original artwork",
              terms: "Original rights and editable files included",
              status: "scope_confirmed",
              scope_version: 1,
            },
          ],
          total: 1,
          owner: true,
          organizations: [],
          projects: [],
        }),
      );
    }),
  );
  render(<Design organization={org} />);
  const confirm = await screen.findByLabelText(/I accept scope version/);
  fireEvent.click(confirm);
  const details = confirm.closest("details")!;
  fireEvent.click(details.querySelector("summary")!);
  fireEvent.click(
    screen.getByRole("button", { name: "Review accept current scope" }),
  );
  expect(posts).toHaveLength(0);
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm accept current scope" }),
  );
  expect(
    await screen.findByText("Payment setup unavailable"),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm accept current scope" }),
  );
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[0]).toBe(posts[1]);
});
