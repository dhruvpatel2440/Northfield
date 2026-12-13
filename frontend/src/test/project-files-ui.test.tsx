import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ProjectFiles, ProjectFileLibrary } from "../components/app/ProjectFiles";
import type { ProjectFile } from "../lib/project-files-contract";
const project = { id: "4c2be76b-a939-4d9f-b315-3a37705bbf8d", title: "Client website" };
const record: ProjectFile = { id: "e23c648e-0c60-4256-b76a-d95a63c742da", name: "Client logo.png", mime: "image/png", size: 100, kind: "asset", revision: 1, published: true, mine: true, created_at: "2026-12-13T00:00:00Z" };
const reply = (body: object, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("uploads the selected client asset and shows an authenticated attachment link after confirmation", async () => {
  let saved = false;
  const fetcher = vi.fn((_url: string, init?: RequestInit) => { if (init?.method === "POST") { saved = true; return reply({ status: "saved", id: record.id }); } return reply({ files: saved ? [record] : [] }); });
  vi.stubGlobal("fetch", fetcher);
  render(<ProjectFiles project={project} />);
  await screen.findByText("No shared files yet. New uploads will appear here.");
  const file = new File(["synthetic PNG bytes"], record.name, { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Upload project asset"), { target: { files: [file] } });
  // jsdom does not update the native file-input value when FileList is supplied.
  fireEvent.submit(screen.getByLabelText("Upload project asset").closest("form")!);
  await screen.findByRole("heading", { name: record.name });
  const post = fetcher.mock.calls.find(([, init]) => init?.method === "POST")![1]!;
  expect(post.body).toBe(file);
  const metadata = JSON.parse(decodeURIComponent(new Headers(post.headers).get("x-northfield-file")!));
  expect(metadata).toMatchObject({ kind: "asset", project: project.id, name: record.name, size: file.size });
  expect(screen.getByRole("link", { name: "Download" }).getAttribute("href")).toBe(`/api/project-files?project=${project.id}&download=${record.id}`);
});

it("requires review before publishing a studio deliverable and refreshes its visibility", async () => {
  let shared = false;
  const changed = vi.fn();
  const fetcher = vi.fn((_url: string, init?: RequestInit) => { if (init?.method === "POST") { shared = true; return reply({ status: "saved" }); } return reply({ files: [{ ...record, kind: "deliverable", published: shared }] }); });
  vi.stubGlobal("fetch", fetcher);
  render(<ProjectFiles project={project} founder onChanged={changed} />);
  await screen.findByText("Private deliverable");
  fireEvent.click(screen.getByRole("button", { name: "Share with client" }));
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(0);
  expect(screen.getByText(/creates a new project revision; older approvals/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(0);
  fireEvent.click(screen.getByRole("button", { name: "Share with client" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm file change" }));
  await screen.findByText("Shared deliverable");
  const body = JSON.parse(String(fetcher.mock.calls.find(([, init]) => init?.method === "POST")![1]!.body));
  expect(body).toMatchObject({ action: "publish", project: project.id, id: record.id, published: true });
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
});

it("keeps the upload request key on a retry after an uncertain failure", async () => {
  const fetcher = vi.fn((_url: string, init?: RequestInit) => init?.method === "POST" ? reply({ message: "Retry the same upload safely." }, 503) : reply({ files: [] }));
  vi.stubGlobal("fetch", fetcher);
  render(<ProjectFiles project={project} />);
  await screen.findByText("No shared files yet. New uploads will appear here.");
  fireEvent.change(screen.getByLabelText("Upload project asset"), { target: { files: [new File(["bytes"], "logo.png")] } });
  // jsdom does not update the native file-input value when FileList is supplied.
  fireEvent.submit(screen.getByLabelText("Upload project asset").closest("form")!);
  await screen.findByText("Retry the same upload safely.");
  await waitFor(() => expect(screen.getByRole("button", { name: "Upload asset" })).not.toBeDisabled());
  // jsdom does not update the native file-input value when FileList is supplied.
  fireEvent.submit(screen.getByLabelText("Upload project asset").closest("form")!);
  await waitFor(() => expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(2));
  const keys = fetcher.mock.calls.filter(([, init]) => init?.method === "POST").map(([, init]) => JSON.parse(decodeURIComponent(new Headers(init!.headers).get("x-northfield-file")!)).requestKey);
  expect(keys[0]).toBe(keys[1]);
});

it("switches project file scope without leaving the previous project's files visible", async () => {
  const second = { id: "6cbf1df3-94ec-4004-93e9-a6928b31c221", title: "Second project" };
  const fetcher = vi.fn((url: string) => reply({ files: url.includes(second.id) ? [] : [record] }));
  vi.stubGlobal("fetch", fetcher);
  render(<ProjectFileLibrary projects={[project, second]} />);
  await screen.findByRole("heading", { name: record.name });
  fireEvent.change(screen.getByRole("combobox", { name: "Choose project" }), { target: { value: second.id } });
  await screen.findByText("No shared files yet. New uploads will appear here.");
  expect(screen.queryByRole("heading", { name: record.name })).toBeNull();
});

it("keeps deliverables private while their project is a private draft", async () => {
  vi.stubGlobal("fetch", vi.fn(() => reply({ files: [{ ...record, kind: "deliverable", published: false }] })));
  render(<ProjectFiles project={{ ...project, published: false }} founder />);
  await screen.findByText("Private deliverable");
  expect(screen.getByRole("button", { name: "Share with client" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "Manage project visibility" })).toHaveAttribute("href", "/console?tab=projects");
});

it.each([false, true])("shows download errors inside the workspace without navigating (founder=%s)", async founder => {
  const fetcher = vi.fn((url: string) => url.includes("&download=") ? reply({ message: "This file is no longer available." }, 404) : reply({ files: [record] }));
  vi.stubGlobal("fetch", fetcher);
  render(<ProjectFiles project={project} founder={founder} />);
  const link = await screen.findByRole("link", { name: "Download" });
  expect(fireEvent.click(link)).toBe(false);
  await screen.findByText("This file is no longer available.");
  expect(screen.getByRole("heading", { name: record.name })).toBeInTheDocument();
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining(founder ? "&founder=1&download=" : "&download="), { cache: "no-store" });
});

it("downloads confirmed file bytes through a temporary attachment without leaving the page", async () => {
  const create = vi.fn(() => "blob:test-file");
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
  const clicked: HTMLAnchorElement[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { clicked.push(this); });
  vi.stubGlobal("fetch", vi.fn((url: string) => url.includes("&download=") ? Promise.resolve(new Response("file bytes")) : reply({ files: [record] })));
  render(<ProjectFiles project={project} />);
  fireEvent.click(await screen.findByRole("link", { name: "Download" }));
  await waitFor(() => expect(clicked).toHaveLength(1));
  expect(create).toHaveBeenCalledWith(expect.any(Blob));
  expect(clicked[0]!.href).toBe("blob:test-file");
  expect(clicked[0]!.download).toBe(record.name);
  expect(clicked[0]!.isConnected).toBe(false);
  expect(screen.getByRole("heading", { name: record.name })).toBeInTheDocument();
});
