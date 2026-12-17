import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { NotificationCenter, NotificationTarget, InboxBell } from "../components/app/NotificationCenter";
import { RetainedViews } from "../components/app/RetainedViews";
import { Meetings } from "../components/app/Meetings";
const id = crypto.randomUUID();
const row = { id, position: "5", title: "Meeting invitation", category: "meeting", tone: "meeting", created_at: "2026-12-17T10:00:00Z", read_at: null };
const page = { status: "ok", anchor: "5", next: null, total: 1, unread: 1, rows: [row] };
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("keeps filters and server paging in the retained center, with an explicit new snapshot", async () => {
 const urls: string[] = [];
 vi.stubGlobal("fetch", vi.fn(async (input: string) => { urls.push(input); return Response.json(input.includes("before=3") ? { ...page, next: null, rows: [{ ...row, id: crypto.randomUUID(), position: "2" }] } : { ...page, total: 24, next: "3" }); }));
 const views = { notifications: <NotificationCenter onOpen={() => {}} />, overview: <p>Overview</p> };
 const mounted = render(<RetainedViews current="notifications" views={views} />); await screen.findByRole("heading", { name: "Meeting invitation" });
 fireEvent.change(screen.getByLabelText("Search notifications"), { target: { value: "meeting" } }); fireEvent.change(screen.getByLabelText("Notification category"), { target: { value: "meeting" } });
 fireEvent.click(screen.getByRole("button", { name: "Apply notification filters" })); await waitFor(() => expect(urls.at(-1)).toContain("category=meeting"));
 fireEvent.click(screen.getByRole("button", { name: "Next notifications" })); await waitFor(() => expect(urls.at(-1)).toContain("before=3")); expect(urls.at(-1)).toContain("anchor=5");
 mounted.rerender(<RetainedViews current="overview" views={views} />); mounted.rerender(<RetainedViews current="notifications" views={views} />); expect(screen.getByLabelText("Search notifications")).toHaveValue("meeting");
 fireEvent.click(screen.getByRole("button", { name: "Refresh notifications" })); await waitFor(() => expect(urls.at(-1)).not.toContain("before=")); expect(urls.at(-1)).not.toContain("anchor=");
});
it("marks only selected/snapshot items and opens a freshly authorised record without navigation itself", async () => {
 const mutations: object[] = [], open = vi.fn();
 vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
   if (init?.method === "POST") { mutations.push(JSON.parse(String(init.body))); return Response.json({ status: "saved" }); }
   return Response.json(input.includes("id=") ? { status: "ok", target: { id, title: "Current meeting", summary: "requested", section: "meetings", href: "/space?tab=meetings&notice=" + id } } : page);
 }));
 render(<NotificationCenter onOpen={open} />); await screen.findByRole("heading", { name: "Meeting invitation" });
 fireEvent.click(screen.getByRole("button", { name: "Open notification record" })); await waitFor(() => expect(open).toHaveBeenCalledWith("meetings", id)); expect(mutations[0]).toEqual({ action: "read", id });
 fireEvent.click(screen.getByRole("button", { name: "Mark all received items as read" })); await waitFor(() => expect(mutations).toContainEqual({ action: "read_all", anchor: "5" }));
});
it("preserves loaded items on temporary failure, retries and clears them on verified denial", async () => {
 let status = 200;
 vi.stubGlobal("fetch", vi.fn(async () => Response.json(status === 200 ? page : { message: status === 403 ? "Access denied" : "Try again" }, { status })));
 render(<NotificationCenter onOpen={() => {}} />); await screen.findByRole("heading", { name: "Meeting invitation" });
 status = 503; fireEvent.click(screen.getByRole("button", { name: "Refresh notifications" })); await screen.findByRole("alert"); expect(screen.getByRole("heading", { name: "Meeting invitation" })).toBeInTheDocument();
 status = 403; fireEvent.click(screen.getByRole("button", { name: "Retry notifications" })); await waitFor(() => expect(screen.queryByRole("heading", { name: "Meeting invitation" })).not.toBeInTheDocument());
});
it("shows unavailable target and badge unknown/count distinctly, without exposing queue actions", async () => {
 vi.stubGlobal("fetch", vi.fn(async (input: string) => input.includes("count=1") ? Response.json({ status: "ok", unread: 7, anchor: "8" }) : Response.json({ message: "This record is unavailable or is no longer shared with you." }, { status: 410 })));
 const open = vi.fn(); render(<><InboxBell founder={false} onOpen={open} /><NotificationTarget notice={id} /></>);
 await screen.findByRole("alert"); fireEvent.click(await screen.findByRole("button", { name: "Open notifications · 7 unread" })); expect(open).toHaveBeenCalledOnce(); expect(screen.queryByText("Process queue")).not.toBeInTheDocument();
});
it("opening a target refreshes a retained meeting list without discarding an invitation draft", async () => {
 let reads = 0;
 vi.stubGlobal("fetch", vi.fn(async (input: string) => {
   if (input.includes("/api/inbox")) return Response.json({ status: "ok", target: { id, title: "Newly arrived call", summary: "requested", section: "meetings", href: "/space?tab=meetings&notice=" + id } });
   reads++;
   return Response.json({ status: "ok", rows: reads === 1 ? [] : [{ id, request_id: id, title: "Newly arrived call", status: "requested", requested_start_at: "2027-01-20T10:00:00Z", starts_at: null, ends_at: null, meet_url: null, contact_name: "Local participant", contact_email: "local@example.invalid", phone: "", revision: 1, shared_notes: "", private_notes: null, notes_published: false, change_request: "", proposed_start_at: null, history: [] }] });
 }));
 const mounted = render(<><Meetings /></>);
 fireEvent.click(await screen.findByRole("button", { name: "Book a call" })); fireEvent.change(await screen.findByLabelText("Meeting topic"), { target: { value: "Keep my unsaved invitation" } });
 mounted.rerender(<><Meetings /><NotificationTarget notice={id} /></>);
 await screen.findByRole("heading", { name: "Newly arrived call", level: 2 }); expect(screen.getByLabelText("Meeting topic")).toHaveValue("Keep my unsaved invitation"); expect(reads).toBeGreaterThan(1);
});
