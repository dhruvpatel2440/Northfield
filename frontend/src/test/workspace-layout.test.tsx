import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { FormPages, RecordPages, WorkspacePageSize, useListPreference } from "@/components/app/WorkspaceLayout";
import { RetainedViews } from "@/components/app/RetainedViews";

afterEach(() => {
  cleanup();
  localStorage.removeItem("northfield-page-size-client");
  localStorage.removeItem("northfield-page-size-founder");
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("northfield-list-position:") || key.startsWith("northfield-list-filter:")) localStorage.removeItem(key);
  }
});

it("restores searches and checkbox filters independently for each tab and workspace", () => {
  function Controls() {
    const [search, setSearch] = useListPreference<string>("search", "");
    const [overdue, setOverdue] = useListPreference<boolean>("overdue", false);
    return <><input aria-label="Search" value={search} onChange={event => setSearch(event.target.value)} />
      <input aria-label="Overdue" type="checkbox" checked={overdue} onChange={event => setOverdue(event.target.checked)} /></>;
  }
  const workspace = (kind: "client" | "founder", tab: string) => <WorkspacePageSize key={kind} workspace={kind}>
    <RetainedViews current={tab} views={{ projects: <Controls />, files: <Controls /> }} />
  </WorkspacePageSize>;
  const view = render(workspace("founder", "projects"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Brand launch" } });
  fireEvent.click(screen.getByRole("checkbox"));
  view.rerender(workspace("founder", "files"));
  expect(screen.getByRole("textbox")).toHaveValue("");
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Logo" } });
  view.rerender(workspace("founder", "projects"));
  expect(screen.getByRole("textbox")).toHaveValue("Brand launch");
  expect(screen.getByRole("checkbox")).toBeChecked();
  view.unmount();
  const refreshed = render(workspace("founder", "files"));
  expect(screen.getByRole("textbox")).toHaveValue("Logo");
  refreshed.rerender(workspace("client", "files"));
  expect(screen.getByRole("textbox")).toHaveValue("");
});

it("preserves a record's draft and native file input after paging and filtering", () => {
  const items = ["alpha", "beta", "gamma"];
  const view = (query: string) => (
    <RecordPages label="projects" items={items} identify={item => item} size={1}
      filterKey={query} matches={item => item.includes(query)}
      render={item => <><input aria-label={item + " draft"} /><input aria-label={item + " file"} type="file" /></>} />
  );
  const { rerender } = render(view(""));
  const draft = screen.getByLabelText("alpha draft");
  const input = screen.getByLabelText<HTMLInputElement>("alpha file");
  const file = new File(["sample"], "asset.png");
  fireEvent.change(draft, { target: { value: "Unsent changes" } });
  fireEvent.change(input, { target: { files: [file] } });
  const bottom = screen.getByRole("navigation", { name: "projects pagination, bottom" });
  fireEvent.click(within(bottom).getByRole("button", { name: "Next projects page" }));
  expect(draft).not.toBeVisible();
  expect(screen.getByLabelText("beta draft")).toBeVisible();
  expect(screen.getByRole("status")).toHaveFocus();
  expect(within(bottom).getByRole("button", { name: "projects, page 2" })).toHaveAttribute("aria-current", "page");
  rerender(view("gamma"));
  expect(screen.getByLabelText("gamma draft")).toBeVisible();
  expect(screen.queryByRole("navigation", { name: "projects pagination, bottom" })).not.toBeInTheDocument();
  rerender(view(""));
  expect(draft).toBeVisible();
  expect(draft).toHaveValue("Unsent changes");
  expect(screen.getByLabelText("alpha file")).toBe(input);
  expect(input.files?.[0]).toBe(file);
});

it("shows pagination for short lists and lets users put each record on its own page", () => {
  render(<RecordPages label="clients" items={["A", "B"]} identify={item => item} render={item => <article>Client {item}</article>} />);
  const pagination = screen.getByRole("navigation", { name: "clients pagination, top" });
  expect(screen.getByRole("status")).toHaveTextContent("Page 1 of 1");
  expect(within(pagination).getByRole("button", { name: "Next clients page" })).toBeDisabled();
  fireEvent.change(screen.getByRole("combobox", { name: "clients per page" }), { target: { value: "1" } });
  expect(screen.getByRole("status")).toHaveTextContent("Page 1 of 2");
  expect(screen.getByText("Client B")).not.toBeVisible();
  fireEvent.click(within(pagination).getByRole("button", { name: "clients, page 2" }));
  expect(screen.getByRole("status")).toHaveTextContent("Page 2 of 2");
  expect(screen.getByText("Client B")).toBeVisible();
  expect(screen.getByText("Client A")).not.toBeVisible();
  fireEvent.change(screen.getByRole("combobox", { name: "clients per page" }), { target: { value: "2" } });
  expect(screen.getByRole("status")).toHaveTextContent("Page 1 of 1");
  expect(screen.getByText("Client B")).toBeVisible();
});

it("shares a page size across workspace tabs and restores each workspace's choice after remounting", () => {
  const items = ["A", "B", "C"];
  const list = (label: string) => <RecordPages items={items} label={label} identify={item => item} render={item => <article>{item}</article>} />;
  const views = { projects: list("projects"), files: list("files") };
  function workspace(kind: "client" | "founder", tab: keyof typeof views) {
    return <WorkspacePageSize key={kind} workspace={kind}><RetainedViews current={tab} views={views} /></WorkspacePageSize>;
  }

  const client = render(workspace("client", "projects"));
  fireEvent.change(screen.getByRole("combobox", { name: "projects per page" }), { target: { value: "1" } });
  client.rerender(workspace("client", "files"));
  expect(screen.getByRole("combobox", { name: "files per page" })).toHaveValue("1");
  fireEvent.change(screen.getByRole("combobox", { name: "files per page" }), { target: { value: "2" } });
  client.rerender(workspace("client", "projects"));
  expect(screen.getByRole("combobox", { name: "projects per page" })).toHaveValue("2");
  client.unmount();

  const founder = render(workspace("founder", "projects"));
  expect(screen.getByRole("combobox", { name: "projects per page" })).toHaveValue("4");
  fireEvent.change(screen.getByRole("combobox", { name: "projects per page" }), { target: { value: "8" } });
  founder.unmount();

  const refreshed = render(workspace("client", "files"));
  expect(screen.getByRole("combobox", { name: "files per page" })).toHaveValue("2");
  refreshed.rerender(workspace("founder", "files"));
  expect(screen.getByRole("combobox", { name: "files per page" })).toHaveValue("8");
});

it("restores separate list positions across tabs, refreshes, and workspaces", () => {
  const items = ["A", "B", "C", "D"];
  function workspace(kind: "client" | "founder", tab: "billing" | "orders", records = items) {
    const invoices = <RecordPages items={records} size={1} label="invoices" identify={item => item} render={item => <article>{item}</article>} />;
    return <WorkspacePageSize key={kind} workspace={kind}>
      <RetainedViews current={tab} views={{ billing: invoices, orders: invoices }} />
    </WorkspacePageSize>;
  }

  function goToPage(page: number) {
    const nav = screen.getByRole("navigation", { name: "invoices pagination, top" });
    fireEvent.click(within(nav).getByRole("button", { name: "invoices, page " + page }));
  }

  const view = render(workspace("founder", "billing"));
  goToPage(3);
  view.rerender(workspace("founder", "orders"));
  expect(screen.getByRole("status")).toHaveTextContent("Page 1 of 4");
  goToPage(2);
  view.rerender(workspace("founder", "billing"));
  expect(screen.getByRole("status")).toHaveTextContent("Page 3 of 4");
  view.unmount();

  const refreshed = render(workspace("founder", "billing", []));
  refreshed.rerender(workspace("founder", "billing"));
  expect(screen.getByRole("status")).toHaveTextContent("Page 3 of 4");
  refreshed.rerender(workspace("founder", "orders"));
  expect(screen.getByRole("status")).toHaveTextContent("Page 2 of 4");
  refreshed.rerender(workspace("founder", "billing", ["A", "B"]));
  expect(screen.getByRole("status")).toHaveTextContent("Page 2 of 2");
  refreshed.rerender(workspace("client", "billing"));
  expect(screen.getByRole("status")).toHaveTextContent("Page 1 of 4");
  goToPage(4);
  refreshed.unmount();

  render(workspace("client", "billing"));
  expect(screen.getByRole("status")).toHaveTextContent("Page 4 of 4");
});

it("validates a step before advancing and includes all steps in the final form payload", () => {
  const submit = vi.fn();
  function Example() {
    const [current, setCurrent] = useState(0);
    return <form onSubmit={event => { event.preventDefault(); submit(Object.fromEntries(new FormData(event.currentTarget))); }}>
      <FormPages current={current} onChange={setCurrent} footer={<button type="submit">Review</button>} pages={[
        { title: "Details", content: <label>Name<input name="name" required /></label> },
        { title: "Scope", content: <label>Scope<input name="scope" /></label> },
      ]} />
    </form>;
  }
  render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText("Scope")).not.toBeVisible();
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Studio website" } });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Scope"), { target: { value: "Landing and contact pages" } });
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText("Name")).toHaveValue("Studio website");
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.click(screen.getByRole("button", { name: "Review" }));
  expect(submit).toHaveBeenCalledWith({ name: "Studio website", scope: "Landing and contact pages" });
});
