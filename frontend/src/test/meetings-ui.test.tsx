import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RetainedViews } from "../components/app/RetainedViews";
import { Meetings } from "../components/app/Meetings";
vi.mock("@tanstack/react-router", () => ({ Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={to}>{children}</a> }));
const meeting = { id: "4c2be76b-a939-4d9f-b315-3a37705bbf8d", request_id: "4c2be76b-a939-4d9f-b315-3a37705bbf8e", title: "Project conversation", status: "requested", revision: 1, requested_start_at: "2027-01-05T05:30:00Z", starts_at: null, ends_at: null, meet_url: null, shared_notes: "", private_notes: "", notes_published: false, history: [], change_request: "", proposed_start_at: null };
const reply = (body: object, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("keeps native files, drafts and selected filters while switching tabs; unmount clears session memory", () => {
  const views = { projects: <form><input aria-label="Draft" /><input aria-label="Asset" type="file" /><select aria-label="Filter"><option>A</option><option>B</option></select></form>, meetings: <p>Meetings</p> };
  const { rerender, unmount } = render(<RetainedViews current="projects" views={views} />);
  const input = screen.getByLabelText("Asset") as HTMLInputElement, file = new File(["test"], "logo.png");
  fireEvent.change(input, { target: { files: [file] } }); fireEvent.change(screen.getByLabelText("Draft"), { target: { value: "Keep this" } }); fireEvent.change(screen.getByLabelText("Filter"), { target: { value: "B" } });
  rerender(<RetainedViews current="meetings" views={views} />); expect(screen.getByLabelText("Draft")).not.toBeVisible();
  rerender(<RetainedViews current="projects" views={views} />); expect(screen.getByLabelText("Draft")).toHaveValue("Keep this"); expect(screen.getByLabelText("Filter")).toHaveValue("B"); expect(screen.getByLabelText("Asset")).toBe(input); expect(input.files?.[0]).toBe(file);
  unmount(); render(<RetainedViews current="projects" views={views} />); expect(screen.getByLabelText("Draft")).toHaveValue("");
});
it("requires review before confirmation, uses IST and retains drafts across a failed save and refresh", async () => {
  const fetcher = vi.fn((_url: string, init?: RequestInit) => reply(init?.method === "POST" ? { message: "Conflicting meeting time" } : { rows: [meeting] }, init?.method === "POST" ? 409 : 200)); vi.stubGlobal("fetch", fetcher);
  render(<Meetings founder />); fireEvent.click(await screen.findByText("Manage meeting"));
  fireEvent.change(screen.getByLabelText("Meeting title"), { target: { value: "Edited title" } }); fireEvent.change(screen.getByLabelText("Google Meet link"), { target: { value: "https://meet.google.com/abc-defg-hij" } });
  fireEvent.click(screen.getByRole("button", { name: "Refresh meetings" })); await waitFor(() => expect(screen.getByRole("button", { name: "Refresh meetings" })).toBeEnabled()); expect(screen.getByLabelText("Meeting title")).toHaveValue("Edited title");
  fireEvent.submit(screen.getByLabelText("Meeting title").closest("form")!); expect(fetcher.mock.calls.filter(([,init])=>init?.method === "POST")).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Confirm and save meeting" })); await screen.findByText("Conflicting meeting time");
  const body = JSON.parse(String(fetcher.mock.calls.find(([, init]) => init?.method === "POST")![1]!.body)); expect(body.starts_at).toBe("2027-01-05T05:30:00.000Z"); expect(body.ends_at).toBe("2027-01-05T06:00:00.000Z");
  fireEvent.click(screen.getByRole("button", { name: "Edit details" })); expect(screen.getByLabelText("Meeting title")).toHaveValue("Edited title");
});
