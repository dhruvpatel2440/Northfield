import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AuthGate } from "../components/app/AuthGate";
import { ProjectFiles } from "../components/app/ProjectFiles";
import LiveClientSpace from "../components/app/LiveClientSpace";

vi.mock("@/components/ui/corbel-sales-dashboard", () => ({ default: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

const project = { id: "4c2be76b-a939-4d9f-b315-3a37705bbf8d", title: "Client website" };
const reply = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it.each([false, true])("retains selected files and unsaved forms during focus checks (founder=%s)", async founder => {
  let finishCheck!: (value: Response) => void;
  let sessions = 0;
  const user = { founder, mfa: founder };
  const fetcher = vi.fn((url: string, init?: RequestInit) => {
    if (url === "/api/auth/session") return ++sessions === 1 ? Promise.resolve(reply(user)) : new Promise<Response>(resolve => { finishCheck = resolve; });
    return Promise.resolve(reply(init?.method === "POST" ? { status: "saved" } : { files: [] }));
  });
  vi.stubGlobal("fetch", fetcher);
  render(<AuthGate founder={founder}><input aria-label="Unsaved notes" defaultValue="Draft notes" /><ProjectFiles project={project} founder={founder} /></AuthGate>);
  const input = await screen.findByLabelText(founder ? "Upload studio deliverable" : "Upload project asset");
  const file = new File(["bytes"], "logo.png", { type: "image/png" });
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.change(screen.getByLabelText("Unsaved notes"), { target: { value: "Keep my edits" } });
  fireEvent.focus(window);
  expect(sessions).toBe(2);
  expect(screen.getByLabelText(founder ? "Upload studio deliverable" : "Upload project asset")).toBe(input);
  expect(screen.getByLabelText("Unsaved notes")).toHaveValue("Keep my edits");
  expect(screen.getByRole("button", { name: founder ? "Upload privately" : "Upload asset" })).toBeEnabled();
  await act(async () => finishCheck(reply(user)));
  fireEvent.submit(input.closest("form")!);
  await screen.findByText(founder ? "Uploaded privately. Review and share the deliverable when ready." : "Asset uploaded. Your studio can now download it.");
  expect(fetcher.mock.calls.find(([, init]) => init?.method === "POST")?.[1]?.body).toBe(file);
});

it("preserves client file selection while workspace data refreshes after the picker closes", async () => {
  const data = { email: "client@example.com", organization: "org", organizations: [{ id: "org", name: "Client", role: "owner" }], projects: [project] };
  let finishRefresh!: (value: Response) => void;
  let reads = 0;
  vi.stubGlobal("fetch", vi.fn((url: string) => {
    if (url === "/api/space") return ++reads === 1 ? Promise.resolve(reply(data)) : new Promise<Response>(resolve => { finishRefresh = resolve; });
    return Promise.resolve(reply({ files: [] }));
  }));
  render(<LiveClientSpace tabs={[]} current="files" onSelect={vi.fn()} />);
  const input = await screen.findByLabelText("Upload project asset");
  fireEvent.change(input, { target: { files: [new File(["bytes"], "logo.png")] } });
  fireEvent.focus(window);
  await waitFor(() => expect(reads).toBe(2));
  expect(screen.getByLabelText("Upload project asset")).toBe(input);
  expect(screen.getByRole("button", { name: "Upload asset" })).toBeEnabled();
  await act(async () => finishRefresh(reply(data)));
  expect(screen.getByLabelText("Upload project asset")).toBe(input);
  expect(screen.getByRole("button", { name: "Upload asset" })).toBeEnabled();
});
