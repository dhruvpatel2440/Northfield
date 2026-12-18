import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { AuthGate } from "../components/app/AuthGate";
import { ProjectFileLibrary, ProjectFiles } from "../components/app/ProjectFiles";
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
  const data = { email: "client@example.com", organization: "org", organizations: [{ id: "org", name: "Client", role: "owner" }], projects: [{ ...project, status: "planning", revision: 1 }], approvals: [], milestones: [], updates: [], feedback: [] };
  let finishRefresh!: (value: Response) => void;
  let reads = 0;
  vi.stubGlobal("fetch", vi.fn((url: string) => {
    if (url === "/api/space") return ++reads === 1 ? Promise.resolve(reply(data)) : new Promise<Response>(resolve => { finishRefresh = resolve; });
    return Promise.resolve(reply({ files: [] }));
  }));
  render(<LiveClientSpace tabs={[]} current="projects" onSelect={vi.fn()} />);
  const disclosure = await screen.findByText("Project files and deliverables");
  const details = disclosure.closest("details")!;
  details.open = true;
  fireEvent(details, new Event("toggle"));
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

it("retains native selected files when switching between authorised projects", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => reply({ files: [] })));
  render(<ProjectFileLibrary projects={[project,{id:"another-project",title:"Another project"}]} />);
  const input=await screen.findByLabelText("Upload project asset");
  const file=new File(["bytes"],"draft-logo.png");
  fireEvent.change(input,{target:{files:[file]}});
  fireEvent.change(screen.getByRole("combobox",{name:"Choose project"}),{target:{value:"another-project"}});
  await waitFor(()=>expect(input.closest("[hidden]")).not.toBeNull());
  fireEvent.change(screen.getByRole("combobox",{name:"Choose project"}),{target:{value:project.id}});
  await waitFor(()=>expect(input.closest("[hidden]")).toBeNull());
  expect((input as HTMLInputElement).files?.[0]).toBe(file);
  expect(screen.getByRole("button",{name:"Upload asset"})).toBeEnabled();
});

it("clears protected form drafts after a confirmed account identity change",async()=>{
 let checks=0;
 vi.stubGlobal("fetch",vi.fn(async()=>reply({id:++checks===1?"client-a":"client-b",founder:false})));
 render(<AuthGate><input aria-label="Private draft" defaultValue="" /></AuthGate>);
 const original=await screen.findByLabelText("Private draft");
 fireEvent.change(original,{target:{value:"Client A confidential draft"}});
 fireEvent.focus(window);
 await waitFor(()=>expect(screen.getByLabelText("Private draft")).not.toBe(original));
 expect(screen.getByLabelText("Private draft")).toHaveValue("");
});
