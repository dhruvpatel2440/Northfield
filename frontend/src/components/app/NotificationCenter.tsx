import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, CheckCircle2, CircleAlert, Clock3, FileText, MessageSquare, Palette, Video } from "lucide-react";
import { inboxCategories, inboxPage, inboxTarget, type InboxPage, type InboxTarget } from "@/lib/inbox-contract";
import { Panel, Status } from "./Workspace";
import { WorkspaceBoard, useListPreference } from "./WorkspaceLayout";
import { primaryAction, secondaryAction } from "../site/Content";

const endpoint = (founder: boolean) => "/api/inbox" + (founder ? "?founder=1" : "");
const changed = () => window.dispatchEvent(new Event("northfield-inbox-changed"));
const time = (value: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) + " IST";
const toneStyle = { success: "bg-emerald-100 text-emerald-950", design: "bg-violet-100 text-violet-950", meeting: "bg-sky-100 text-sky-950", pending: "bg-amber-100 text-amber-950", failure: "bg-orange-100 text-orange-950", general: "bg-stone-100 text-stone-950" };
function iconFor(category: string) { return category === "design" ? Palette : category === "meeting" ? Video : category === "support" ? MessageSquare : category === "files" ? FileText : Bell; }

export function InboxBell({ founder, onOpen }: { founder: boolean; onOpen: () => void }) {
  const [count, setCount] = useState<number>();
  useEffect(() => {
    const controller = new AbortController(); let sequence = 0;
    async function load() {
      const request = ++sequence;
      try { const response = await fetch(endpoint(founder) + (founder ? "&" : "?") + "count=1", { cache: "no-store", signal: controller.signal }); const data = await response.json();
        if (request === sequence && !controller.signal.aborted) setCount(response.ok && typeof data.unread === "number" ? data.unread : undefined);
      } catch { if (request === sequence && !controller.signal.aborted) setCount(undefined); }
    }
    void load(); window.addEventListener("northfield-inbox-changed", load); window.addEventListener("focus", load);
    return () => { controller.abort(); window.removeEventListener("northfield-inbox-changed", load); window.removeEventListener("focus", load); };
  }, [founder]);
  return <button type="button" className="corbel-icon relative shrink-0" aria-label={count === undefined ? "Open notifications" : `Open notifications · ${count} unread`} onClick={onOpen} title="Notifications">
    <Bell size={20} aria-hidden />{count !== undefined && count > 0 && <span aria-hidden className="absolute -right-1 -top-1 rounded-full border border-rule bg-[#d8fa35] px-1 text-[10px] font-bold leading-4 text-[#151710]">{count > 99 ? "99+" : count}</span>}
  </button>;
}

export function NotificationTarget({ notice, founder = false }: { notice: string; founder?: boolean }) {
  const [target, setTarget] = useState<InboxTarget>(), [error, setError] = useState(""), [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setTarget(undefined); setError("");
    fetch(endpoint(founder) + (founder ? "&" : "?") + "id=" + encodeURIComponent(notice), { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json(); if (!response.ok) throw new Error(data.message); const result = inboxTarget.parse(data.target); if (!controller.signal.aborted) { setTarget(result); window.dispatchEvent(new CustomEvent("northfield-notification-open", { detail: { section: result.section, id: result.id } })); }
    }).catch(error => { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "This record is unavailable."); });
    return () => controller.abort();
  }, [notice, founder, revision]);
  return <Panel title="Notification record"><div tabIndex={-1} className="grid min-w-0 gap-3" aria-live="polite">
    {target ? <><h3 className="break-words font-semibold">{target.title}</h3><p className="break-words text-sm">Current status: {target.summary.replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">Record {target.id}. The authorised workspace tools are below. This view checks current access each time it opens.</p></> : error ? <><p role="alert">{error}</p><button type="button" className={secondaryAction} onClick={() => setRevision(value => value + 1)}>Retry record</button></> : <p role="status">Checking record access…</p>}
  </div></Panel>;
}

export function NotificationCenter({ founder = false, onOpen }: { founder?: boolean; onOpen: (section: string, notice: string) => void }) {
  const [query, setQuery] = useListPreference<string>("inbox-search", ""), [category, setCategory] = useListPreference<string>("inbox-category", ""), [read, setRead] = useListPreference<string>("inbox-read", "");
  const [applied, setApplied] = useState({ q: query, category, read });
  const [page, setPage] = useState<InboxPage>(), [loading, setLoading] = useState(true), [pending, setPending] = useState(false), [message, setMessage] = useState("");
  const [cursor, setCursor] = useState<{ anchor?: string; before?: string }>({}), [previous, setPrevious] = useState<Array<{ anchor?: string; before?: string }>>([]);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current; setLoading(true); setMessage("");
    try {
      const params = new URLSearchParams({ ...applied, ...cursor, limit: "20", ...(founder ? { founder: "1" } : {}) });
      const response = await fetch("/api/inbox?" + params, { cache: "no-store" }), data = await response.json();
      if (request !== sequence.current) return;
      if (!response.ok) { if ([401, 403].includes(response.status)) setPage(undefined); throw new Error(data.message); }
      setPage(inboxPage.parse(data)); changed();
    } catch (error) { if (request === sequence.current) setMessage(error instanceof Error ? error.message : "Could not load notifications. Please retry."); }
    finally { if (request === sequence.current) setLoading(false); }
  }, [applied, cursor, founder]);
  useEffect(() => { void load(); return () => { ++sequence.current; }; }, [load]);
  function refresh() { setPrevious([]); setCursor({}); }
  async function mutate(body: object) {
    const response = await fetch(endpoint(founder), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), result = await response.json();
    if (!response.ok) { if ([401, 403].includes(response.status)) setPage(undefined); throw new Error(result.message); }
    changed();
  }
  async function action(id?: string, open = false) {
    if (!page || pending) return; setPending(true); setMessage("");
    try {
      let target: InboxTarget | undefined;
      if (id && open) {
        const response = await fetch(endpoint(founder) + (founder ? "&" : "?") + "id=" + id, { cache: "no-store" }), data = await response.json();
        if (!response.ok) { if ([401, 403].includes(response.status)) setPage(undefined); throw new Error(data.message); }
        target = inboxTarget.parse(data.target);
      }
      await mutate(id ? { action: "read", id } : { action: "read_all", anchor: page.anchor });
      await load(); if (target && id) onOpen(target.section, id);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save the read state. Retry safely."); }
    finally { setPending(false); }
  }
  return <WorkspaceBoard tools={<Panel title="Your notifications" accent>
    <div className="flex flex-wrap items-center gap-3"><Bell size={20} aria-hidden /><Status>{page ? `${page.unread} unread` : "Inbox"}</Status></div>
    <p className="mt-3 text-sm text-muted-foreground">Updates intended for your account. Reading an item is separate from email delivery. History begins when the notification inbox is activated.</p>
    <form className="mt-5 grid min-w-0 gap-3" onSubmit={event => { event.preventDefault(); setApplied({ q: query.trim(), category, read }); refresh(); }}>
      <label className="field">Search notifications<input type="search" value={query} maxLength={120} onChange={event => setQuery(event.target.value)} /></label>
      <label className="field">Notification category<select value={category} onChange={event => setCategory(event.target.value)}><option value="">All categories</option>{inboxCategories.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="field">Read state<select value={read} onChange={event => setRead(event.target.value)}><option value="">All items</option><option value="unread">Unread</option><option value="read">Read</option></select></label>
      <button type="submit" className={primaryAction}>Apply notification filters</button>
    </form>
    <div className="mt-4 flex flex-wrap gap-3"><button type="button" className={secondaryAction} disabled={loading || pending} onClick={refresh}>Refresh notifications</button><button type="button" className={secondaryAction} disabled={!page?.unread || loading || pending} onClick={() => void action()}>Mark all received items as read</button></div>
    <p className="mt-3 text-xs text-muted-foreground">Mark all applies to your accessible inbox up to this page's snapshot, across categories. Newer arrivals remain unread. Refresh starts a new snapshot.</p>
    {message && <p role="alert" className="mt-4 break-words">{message}</p>}{message && <button type="button" className={secondaryAction + " mt-3"} onClick={() => void load()}>Retry notifications</button>}
  </Panel>}>
    {loading && <p role="status">Loading notifications…</p>}
    {page && <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">{page.total} matching notifications · {page.rows.length} on this page</p><div className="flex flex-wrap gap-2"><button type="button" className={secondaryAction} disabled={!previous.length || loading || pending} onClick={() => { setCursor(previous[previous.length - 1]!); setPrevious(value => value.slice(0, -1)); }}>Previous notifications</button><button type="button" className={secondaryAction} disabled={!page.next || loading || pending} onClick={() => { setPrevious(value => [...value, cursor]); setCursor({ anchor: page.anchor, before: page.next! }); }}>Next notifications</button></div></div>}
    {!loading && page && !page.rows.length && <Panel title="No notifications to show"><p>There are no accessible notifications matching these filters. Try another category or refresh.</p></Panel>}
    {page?.rows.map(item => { const Icon = iconFor(item.category); return <Panel key={item.id} title={item.title}>
      <div className="flex flex-wrap items-center gap-3"><span className={"inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold " + toneStyle[item.tone]}><Icon size={15} aria-hidden />{item.category}</span><Status tone={item.read_at ? "neutral" : "warn"}>{item.read_at ? "Read" : "Unread"}</Status>{item.tone === "success" ? <CheckCircle2 size={17} aria-label="Successful update" /> : item.tone === "failure" ? <CircleAlert size={17} aria-label="Attention required" /> : item.tone === "pending" ? <Clock3 size={17} aria-label="Pending or expiring" /> : null}</div>
      <p className="mt-3 text-xs text-muted-foreground">{time(item.created_at)}</p>
      <div className="mt-4 flex flex-wrap gap-3"><button type="button" className={primaryAction} disabled={pending} onClick={() => void action(item.id, true)}>Open notification record</button>{!item.read_at && <button type="button" className={secondaryAction} disabled={pending} onClick={() => void action(item.id)}>Mark as read</button>}</div>
    </Panel>; })}
  </WorkspaceBoard>;
}
