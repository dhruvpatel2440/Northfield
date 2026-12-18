import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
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
