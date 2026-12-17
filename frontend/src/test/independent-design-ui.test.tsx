import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { Design } from "../components/app/Design";
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));
const org = "33333333-3333-4333-8333-333333333333",
  project = "77777777-7777-4777-8777-777777777777",
  id = "88888888-8888-4888-8888-888888888888";
const base = {
  organization: org,
  rows: [],
  projects: [],
  organizations: [{ id: org, name: "Local studio" }],
  owner: true,
  total: 0,
};
const record = {
  id,
  organization_id: org,
  project_id: project,
  title: "New local design",
  brief: "A long, explicit synthetic brief for the new design.",
  deadline: "2027-01-20",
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
  created_at: "2026-12-16T00:00:00Z",
  history: [],
};
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const objective =
  "Objective, audience, formats/dimensions, copy and reference assets";
it("allows a client with no prior project to request independently, preserving long pasted text and retry identity", async () => {
  const posts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (_input, init) => {
      if (init?.method === "POST") {
        posts.push(String(init.body));
        return Response.json(
          { message: "Unknown result. Retry the same request." },
          { status: 503 },
        );
      }
      return Response.json(base);
    }),
  );
  render(<Design />);
  expect(await screen.findByLabelText("Request type")).toHaveValue(
    "standalone",
  );
  expect(screen.queryByLabelText("Organisation")).not.toBeInTheDocument();
  const brief = screen.getByLabelText(objective);
  expect(brief).not.toHaveAttribute("maxlength");
  const pasted =
    "\n  Café 🙂 漢字\n" + "Long design notes\n".repeat(1000) + "  trailing\n ";
  fireEvent.change(brief, { target: { value: pasted } });
  fireEvent.change(screen.getByLabelText("Request title"), {
    target: { value: "Standalone synthetic design" },
  });
  fireEvent.change(screen.getByLabelText("Requested deadline (IST)"), {
    target: { value: "2027-01-20" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Review design request" }),
  );
  expect(posts).toHaveLength(0);
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm design request" }),
  );
  await screen.findByText("Unknown result. Retry the same request.");
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm design request" }),
  );
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[0]).toBe(posts[1]);
  const payload = JSON.parse(posts[0]!);
  expect(payload).toMatchObject({ mode: "standalone", brief: pasted });
  expect(payload).not.toHaveProperty("project");
  expect(payload).not.toHaveProperty("organization");
});
it("retains objective/project choice across request modes and refresh, and reviews the named project", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () =>
      Response.json({
        ...base,
        projects: [
          {
            id: project,
            title: "Shared local project",
            organization_id: org,
            published: true,
          },
        ],
      }),
    ),
  );
  render(<Design />);
  await screen.findByLabelText("Request type");
  fireEvent.change(screen.getByLabelText("Shared project"), {
    target: { value: project },
  });
  fireEvent.change(screen.getByLabelText(objective), {
    target: { value: record.brief },
  });
  fireEvent.change(screen.getByLabelText("Request type"), {
    target: { value: "standalone" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Refresh requests" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Refresh requests" }),
    ).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Request type"), {
    target: { value: "existing" },
  });
  expect(screen.getByLabelText("Shared project")).toHaveValue(project);
  expect(screen.getByLabelText(objective)).toHaveValue(record.brief);
  fireEvent.change(screen.getByLabelText("Request title"), {
    target: { value: "Existing design" },
  });
  fireEvent.change(screen.getByLabelText("Requested deadline (IST)"), {
    target: { value: "2027-01-20" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Review design request" }),
  );
  expect(
    screen.getByText("Shared local project", { selector: "dd" }),
  ).toBeInTheDocument();
});
it("rejects an oversized objective without truncating or submitting it", async () => {
  const fetcher = vi.fn<typeof fetch>(async () => Response.json(base));
  vi.stubGlobal("fetch", fetcher);
  render(<Design />);
  await screen.findByLabelText("Request type");
  const text = "x".repeat(100001);
  fireEvent.change(screen.getByLabelText(objective), {
    target: { value: text },
  });
  fireEvent.change(screen.getByLabelText("Request title"), {
    target: { value: "Long local design" },
  });
  fireEvent.change(screen.getByLabelText("Requested deadline (IST)"), {
    target: { value: "2027-01-20" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Review design request" }),
  );
  await screen.findByText(/exceeds the technical limit of 100,000 characters/);
  expect(screen.getByLabelText(objective)).toHaveValue(text);
  expect(fetcher.mock.calls.every((call) => call[1]?.method !== "POST")).toBe(
    true,
  );
});
it("recovers a post-create reference upload without resubmission and retains the selected file on refresh", async () => {
  let created = false;
  const posts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async (input, init) => {
      if (String(input).includes("project-files"))
        return Response.json({ files: [] });
      if (init?.method === "POST") {
        posts.push(String(init.body));
        created = true;
        return Response.json({ status: "saved", id, project_id: project });
      }
      return Response.json({
        ...base,
        rows: created ? [record] : [],
        total: created ? 1 : 0,
      });
    }),
  );
  render(<Design />);
  await screen.findByLabelText("Request type");
  fireEvent.change(screen.getByLabelText(objective), {
    target: { value: record.brief },
  });
  fireEvent.change(screen.getByLabelText("Request title"), {
    target: { value: record.title },
  });
  fireEvent.change(screen.getByLabelText("Requested deadline (IST)"), {
    target: { value: record.deadline },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Review design request" }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm design request" }),
  );
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Add reference assets to saved request",
    }),
  );
  await waitFor(() =>
    expect(document.querySelector('input[type="file"]')).not.toBeNull(),
  );
  const fileInput =
      document.querySelector<HTMLInputElement>('input[type="file"]')!,
    file = new File(
      [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
      "local-reference.png",
      { type: "image/png" },
    );
  fireEvent.change(fileInput, { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "Refresh requests" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Refresh requests" }),
    ).toBeEnabled(),
  );
  expect(fileInput.files?.[0]).toBe(file);
  expect(posts).toHaveLength(1);
});
