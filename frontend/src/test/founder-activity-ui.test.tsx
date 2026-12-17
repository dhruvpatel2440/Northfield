import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FounderActivity, ActivityTarget, RecentActivity } from "../components/app/FounderActivity";
import { RetainedViews } from "../components/app/RetainedViews";
const id = crypto.randomUUID(), eventId = "founder:" + id;
const row = { event_id: eventId, occurred_at: "2026-12-17T10:00:00Z", actor_id: id, actor_role: "founder", organization_id: null, category: "projects", action: "save_project", target_kind: "project", target_id: id, result: "saved", correlation_id: id, changes: {}, source: "founder_audit" };
const page = { status: "ok", rows: [row], total: 24, anchor: { at: row.occurred_at, id: eventId }, next: { at: row.occurred_at, id: eventId }, coverage: { historical: "Retained histories only", future: "Future gap capture" } };
const options = { status: "ok", organizations: [{ id, name: "Local workspace" }], actors: [{ id, name: "Local founder" }] };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("keeps existing panel style, server filters/cursors, IST and retained filter drafts", async () => {
 const urls: string[] = []; vi.stubGlobal("fetch", vi.fn(async (url: string) => { urls.push(url); return Response.json(url.includes("options=1") ? options : page); }));
 const views = { audit: <FounderActivity onOpen={() => {}} />, overview: <p>Overview</p> }, mounted = render(<RetainedViews views={views} current="audit" />);
 await screen.findByRole("heading", { name: "Recorded events" }); expect(screen.getByText(/17 Dec 2026, 3:30 pm IST/)).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText("Search activity"), { target: { value: "project" } }); fireEvent.change(screen.getByLabelText("Activity category"), { target: { value: "projects" } }); fireEvent.click(screen.getByRole("button", { name: "Apply activity filters" })); await waitFor(() => expect(urls.at(-1)).toContain("category=projects"));
 fireEvent.click(screen.getByRole("button", { name: "Next activity" })); await waitFor(() => expect(urls.at(-1)).toContain("beforeId=")); expect(urls.at(-1)).toContain("anchorAt=");
 mounted.rerender(<RetainedViews views={views} current="overview" />); mounted.rerender(<RetainedViews views={views} current="audit" />); expect(screen.getByLabelText("Search activity")).toHaveValue("project");
 fireEvent.click(screen.getByRole("button", { name: "Refresh activity" })); await waitFor(() => expect(urls.at(-1)).not.toContain("beforeId="));
});
it("opens a currently resolved record and never offers log editing/deletion", async () => {
 const open = vi.fn(); vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(url.includes("options=1") ? options : url.includes("?id=") ? { status: "ok", target: { available: true, title: "Local project", section: "projects", id, event_id: eventId, source: "founder_audit" } } : page)));
 render(<FounderActivity onOpen={open} />); fireEvent.click(await screen.findByRole("button", { name: "Open activity record" })); await waitFor(() => expect(open).toHaveBeenCalledWith("projects", eventId)); expect(screen.queryByRole("button", { name: /Delete|Edit event/ })).not.toBeInTheDocument();
});
it("preserves filters/rows on transient failure, retries and clears protected state on denial", async () => {
 let status = 200; vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(url.includes("options=1") ? options : status === 200 ? page : { message: "Activity unavailable" }, { status: url.includes("options=1") ? 200 : status })));
 render(<FounderActivity onOpen={() => {}} />); await screen.findByRole("heading", { name: "Recorded events" }); fireEvent.change(screen.getByLabelText("Target ID or product slug"), { target: { value: "retained draft" } }); status = 503;
 fireEvent.click(screen.getByRole("button", { name: "Refresh activity" })); await screen.findByRole("alert"); expect(screen.getByLabelText("Target ID or product slug")).toHaveValue("retained draft"); expect(screen.getByRole("heading", { name: "Recorded events" })).toBeInTheDocument(); status = 403; fireEvent.click(screen.getByRole("button", { name: "Retry activity" })); await waitFor(() => expect(screen.queryByRole("heading", { name: "Recorded events" })).not.toBeInTheDocument());
});
it("shows unavailable source context and real recent events instead of demo activity", async () => {
 vi.stubGlobal("fetch", vi.fn(async (url: string) => Response.json(url.includes("?id=") ? { status: "ok", target: { available: false, title: "Record unavailable", section: "projects", id: null, event_id: eventId, source: "founder_audit" } } : page)));
 render(<><ActivityTarget activity={eventId} /><RecentActivity onView={() => {}} /></>); await screen.findByRole("heading", { name: "Record unavailable" }); expect(await screen.findByText("save project")).toBeInTheDocument(); expect(screen.getByText(/source event is retained/)).toBeInTheDocument();
});

it("late filter options cannot restore protected metadata after access denial",async()=>{
 let resolveOptions:(response:Response)=>void=()=>{};const delayed=new Promise<Response>(resolve=>{resolveOptions=resolve;});let status=200;
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>url.includes('options=1')?delayed:Response.json(status===200?page:{message:'Access denied'},{status})));
 render(<FounderActivity onOpen={()=>{}}/>);await screen.findByRole('heading',{name:'Recorded events'});status=403;fireEvent.click(screen.getByRole('button',{name:'Refresh activity'}));await screen.findByRole('alert');await act(async()=>{resolveOptions(Response.json(options));await delayed;});expect(screen.queryByRole('option',{name:'Local workspace'})).not.toBeInTheDocument();
});
