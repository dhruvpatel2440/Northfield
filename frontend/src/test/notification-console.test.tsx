import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProjectNotifications } from "../components/app/ProjectNotifications";
const base = { kind: "feedback", project_title: "Client website", revision: 3, recipient_email: "founder@example.com", attempts: 1, provider_id: null, error_code: null, created_at: "2026-12-13T10:00:00Z", updated_at: "2026-12-13T10:00:00Z" };
const reply = (body: object) => Promise.resolve(new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("distinguishes acceptance and delivery, filters history and offers no retry for uncertain mail", async () => {
  vi.stubGlobal("fetch", vi.fn(() => reply({ enabled: true, mode: "test", rows: [{ ...base, id: "1", state: "accepted" }, { ...base, id: "2", state: "delivered" }, { ...base, id: "3", state: "uncertain" }] })));
  render(<ProjectNotifications />);
  await screen.findByText("Notifications connected");
  expect(screen.getAllByText("Accepted by Brevo").length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "Review retry" })).toBeNull();
  fireEvent.change(screen.getByRole("combobox", { name: "Delivery status" }), { target: { value: "uncertain" } });
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(screen.getByText(/provider may have accepted/)).toBeTruthy();
});
it("requires a review step for retrying confirmed failures", async () => {
  const fetcher = vi.fn((_url: string, init?: RequestInit) => reply(init?.method === "POST" ? { enabled: true, processed: 1 } : { enabled: true, mode: "test", rows: [{ ...base, id: "b777ff74-95d0-4c3a-823b-b3cd187e5ec3", state: "failed" }] }));
  vi.stubGlobal("fetch", fetcher);
  render(<ProjectNotifications />);
  fireEvent.click(await screen.findByRole("button", { name: "Review retry" }));
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Confirm retry" }));
  await waitFor(() => expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1));
  expect(JSON.parse(String(fetcher.mock.calls.find(([, init]) => init?.method === "POST")![1]!.body))).toEqual({ action: "retry", id: "b777ff74-95d0-4c3a-823b-b3cd187e5ec3" });
});
