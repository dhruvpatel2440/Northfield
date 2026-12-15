import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  ClientAnalytics,
  StudioOperations,
} from "../components/app/StudioOperations";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
test("intake settings retain draft state across refresh and require review before any write", async () => {
  let revision = 1;
  const posts: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posts.push(String(init.body));
        return Promise.resolve(
          Response.json({ message: "Temporary save failure" }, { status: 503 }),
        );
      }
      return Promise.resolve(
        Response.json({
          settings: { accepting_briefs: true, revision },
          portfolio: [],
          websites: [],
          analytics: [],
          organizations: [],
        }),
      );
    }),
  );
  render(<StudioOperations view="settings" />);
  const reason = await screen.findByLabelText("Reason for this change");
  fireEvent.change(reason, {
    target: { value: "Delivery capacity is full this week" },
  });
  fireEvent.click(screen.getByLabelText("Accept new project briefs"));
  fireEvent.click(screen.getByRole("button", { name: "Refresh settings" }));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Refresh settings" }),
    ).toBeEnabled(),
  );
  expect(reason).toHaveValue("Delivery capacity is full this week");
  expect(screen.getByLabelText("Accept new project briefs")).not.toBeChecked();
  fireEvent.click(
    screen.getByRole("button", { name: "Review intake setting" }),
  );
  expect(posts).toHaveLength(0);
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm intake setting" }),
  );
  expect(await screen.findByText("Temporary save failure")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm intake setting" }),
  );
  await waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[0]).toBe(posts[1]);
  revision = 2;
  fireEvent.click(screen.getByRole("button", { name: "Refresh settings" }));
  expect(
    await screen.findByText(
      "This record changed. Your draft is preserved; review the current record before continuing.",
    ),
  ).toBeInTheDocument();
});
test("client analytics show an honest unconfigured state and the measured source and range when shared", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          rows: [{ website_id: "site", title: "Café site", measurement: null }],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          rows: [
            {
              website_id: "second",
              title: "Retail site",
              measurement: {
                source: "Permitted aggregate export",
                starts_on: "2026-01-01",
                ends_on: "2026-01-31",
                visitors: 42,
                pageviews: 81,
                updated_at: "2026-02-01T00:00:00Z",
              },
            },
          ],
        }),
      ),
  );
  const { rerender } = render(<ClientAnalytics organization="first" />);
  expect(
    await screen.findByText(
      "No approved measurements have been shared for this website yet.",
    ),
  ).toBeInTheDocument();
  rerender(<ClientAnalytics key="second" organization="second" />);
  expect(
    await screen.findByText(/Permitted aggregate export/),
  ).toBeInTheDocument();
  expect(screen.getByText("42")).toBeInTheDocument();
  expect(screen.getByText(/2026-01-01 to 2026-01-31/)).toBeInTheDocument();
});
