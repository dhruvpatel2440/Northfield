import { useCallback, useEffect, useRef, useState } from "react";
import { activityCategories, activityOptions, activityPage, activityTarget, type ActivityPage, type ActivityTarget } from "@/lib/activity-contract";
import { indiaUtc, meetingTime } from "@/lib/meetings-contract";
import { primaryAction, secondaryAction } from "../site/Content";
import { Panel, Status } from "./Workspace";
import { useListPreference } from "./WorkspaceLayout";

const initialFilters = { q: "", category: "", result: "", actor: "", client: "", organization: "", target: "", from: "", to: "" };
type Filters = typeof initialFilters;
type Cursor = { anchorAt?: string; anchorId?: string; beforeAt?: string; beforeId?: string };
const date = (value: string) => meetingTime(value);
export function ActivityTarget({ activity }: { activity: string }) {
  const [target, setTarget] = useState<ActivityTarget>(), [error, setError] = useState(""), [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setTarget(undefined); setError("");
    fetch("/api/activity?id=" + encodeURIComponent(activity), { cache: "no-store", signal: controller.signal }).then(async response => {
      const data = await response.json(); if (!response.ok) throw new Error(data.message); const item = activityTarget.parse(data.target);
      if (!controller.signal.aborted) { setTarget(item); if (item.available) window.dispatchEvent(new CustomEvent("northfield-notification-open", { detail: { section: item.section, id: item.id } })); }
    }).catch(error => { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "This record is unavailable."); });
    return () => controller.abort();
  }, [activity, retry]);
  return <Panel title="Activity record">{target ? <div className="grid min-w-0 gap-3"><h3 className="break-words font-semibold">{target.title}</h3><p className="text-sm">{target.available ? "Current authorised record context. Existing workspace tools are below." : "The source event is retained, but its record is deleted, unavailable or was not retained."}</p><p className="break-all text-xs text-muted-foreground">Source: {target.source} · Record: {target.id ?? "Unavailable"}</p></div> : error ? <><p role="alert">{error}</p><button type="button" className={secondaryAction + " mt-3"} onClick={() => setRetry(value => value + 1)}>Retry activity record</button></> : <p role="status">Checking record access…</p>}</Panel>;
}

export function FounderActivity({ onOpen }: { onOpen: (section: string, event: string) => void }) {
  const [stored, setStored] = useListPreference<string>("activity-filters", JSON.stringify(initialFilters));
  function readFilters(): Filters { try { const data: unknown = JSON.parse(stored); return Object.fromEntries(Object.entries(initialFilters).map(([key, fallback]) => [key, data && typeof data === "object" && key in data && typeof Reflect.get(data, key) === "string" ? Reflect.get(data, key) : fallback])) as Filters; } catch { return initialFilters; } }
  const [draft, setDraft] = useState(readFilters), [filters, setFilters] = useState<Filters>(readFilters);
  const [page, setPage] = useState<ActivityPage>(), [options, setOptions] = useState<ReturnType<typeof activityOptions.parse>>(), [cursor, setCursor] = useState<Cursor>({}), [previous, setPrevious] = useState<Cursor[]>([]);
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [pending, setPending] = useState(false); const sequence = useRef(0), denied = useRef(false);
  const load = useCallback(async () => {
    const current = ++sequence.current; setLoading(true); setError("");
    try { const query = new URLSearchParams({ ...filters, ...cursor, limit: "20", from: filters.from ? indiaUtc(filters.from) : "", to: filters.to ? indiaUtc(filters.to) : "" });
      const response = await fetch("/api/activity?" + query, { cache: "no-store" }), data = await response.json(); if (current !== sequence.current) return;
      if (!response.ok) { if ([401, 403].includes(response.status)) { denied.current = true; setPage(undefined); setOptions(undefined); } throw new Error(data.message); } denied.current = false; setPage(activityPage.parse(data));
    } catch (error) { if (current === sequence.current) setError(error instanceof Error ? error.message : "Activity could not load. Please retry."); } finally { if (current === sequence.current) setLoading(false); }
  }, [filters, cursor]);
  useEffect(() => { void load(); return () => { ++sequence.current; }; }, [load]);
  useEffect(() => { const controller = new AbortController(); fetch("/api/activity?options=1", { cache: "no-store", signal: controller.signal }).then(async response => { if (!response.ok) return; const result = activityOptions.parse(await response.json()); if (!controller.signal.aborted && !denied.current) setOptions(result); }).catch(() => {}); return () => controller.abort(); }, []);
  function change(name: keyof Filters, value: string) { const next = { ...draft, [name]: value }; setDraft(next); setStored(JSON.stringify(next)); }
  async function open(id: string) {
    setPending(true); setError("");
    try { const response = await fetch("/api/activity?id=" + encodeURIComponent(id), { cache: "no-store" }), data = await response.json(); if (!response.ok) { if ([401, 403].includes(response.status)) { denied.current = true; setPage(undefined); setOptions(undefined); } throw new Error(data.message); } const target = activityTarget.parse(data.target); onOpen(target.available ? target.section : "audit", id);
    } catch (error) { setError(error instanceof Error ? error.message : "This record is unavailable."); } finally { setPending(false); }
  }
  return <div className="workspace-card-stack"><Panel title="Studio activity">
    <p className="text-sm text-muted-foreground">Meaningful business and account activity from retained source histories. Private content and credentials stay outside this list.</p>
    <form className="mt-5 grid min-w-0 gap-3 sm:grid-cols-2" onSubmit={event => { event.preventDefault(); setFilters({ ...draft }); setPrevious([]); setCursor({}); }}>
      <label className="field">Search activity<input type="search" maxLength={120} value={draft.q} onChange={event => change("q", event.target.value)} /></label>
      <label className="field">Activity category<select value={draft.category} onChange={event => change("category", event.target.value)}><option value="">All categories</option>{activityCategories.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="field">Operation result<select value={draft.result} onChange={event => change("result", event.target.value)}><option value="">All results</option>{["saved", "accepted", "rejected", "error"].map(value => <option key={value}>{value}</option>)}</select></label>
      <label className="field">Organisation<select value={draft.organization} onChange={event => change("organization", event.target.value)}><option value="">All organisations</option>{draft.organization && !options?.organizations.some(org => org.id === draft.organization) && <option value={draft.organization}>{draft.organization}</option>}{options?.organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
      <label className="field">Actor ID<input list="activity-actors" value={draft.actor} onChange={event => change("actor", event.target.value)} placeholder="Any actor" /></label>
      <label className="field">Client account ID<input list="activity-actors" value={draft.client} onChange={event => change("client", event.target.value)} placeholder="Any client" /></label>
      <datalist id="activity-actors">{options?.actors.map(actor => <option key={actor.id} value={actor.id}>{actor.name}</option>)}</datalist>
      <label className="field">Target ID or product slug<input value={draft.target} maxLength={160} onChange={event => change("target", event.target.value)} /></label>
      <label className="field">Organisation ID · optional<input value={draft.organization} onChange={event => change("organization", event.target.value)} placeholder="Use an ID if absent from the list" /></label>
      <label className="field">From (IST)<input className="min-w-0" type="datetime-local" value={draft.from} onChange={event => change("from", event.target.value)} /></label>
      <label className="field">Through (IST)<input className="min-w-0" type="datetime-local" value={draft.to} onChange={event => change("to", event.target.value)} /></label>
      <div className="flex flex-wrap gap-3 sm:col-span-2"><button type="submit" className={primaryAction}>Apply activity filters</button><button type="button" className={secondaryAction} disabled={loading || pending} onClick={() => { setPrevious([]); setCursor({}); }}>Refresh activity</button></div>
    </form>
    {page && <details className="mt-5 text-sm"><summary className="cursor-pointer font-semibold">History coverage and limitations</summary><p className="mt-3">{page.coverage.historical}</p><p className="mt-3">{page.coverage.future}</p><p className="mt-3">Options list up to 100 accounts/workspaces; IDs on events can filter older or additional records. Client matching uses current memberships, not a reconstructed historical roster. Pagination excludes normal newer arrivals; permission/source changes and late commits may change matches. Refresh starts a new page snapshot.</p></details>}
    {error && <p role="alert" className="mt-4 break-words">{error}</p>}{error && <button type="button" className={secondaryAction + " mt-3"} onClick={() => void load()}>Retry activity</button>}
  </Panel>
    {loading && <p role="status">Loading studio activity…</p>}
    {page && <div className="flex flex-wrap justify-between gap-3"><p className="text-sm">{page.total} matching events · {page.rows.length} on this page</p><div className="flex flex-wrap gap-2"><button type="button" className={secondaryAction} disabled={!previous.length || loading || pending} onClick={() => { setCursor(previous[previous.length - 1]!); setPrevious(value => value.slice(0, -1)); }}>Previous activity</button><button type="button" className={secondaryAction} disabled={!page.next || !page.anchor || loading || pending} onClick={() => { setPrevious(value => [...value, cursor]); setCursor({ anchorAt: page.anchor!.at, anchorId: page.anchor!.id, beforeAt: page.next!.at, beforeId: page.next!.id }); }}>Next activity</button></div></div>}
    {page && !loading && !page.rows.length && <Panel title="No matching activity"><p>No retained events match these filters.</p></Panel>}
    {page && <Panel title="Recorded events"><div className="divide-y divide-rule">{page.rows.map(event => <article key={event.event_id} className="grid min-w-0 gap-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="min-w-0 break-words font-medium capitalize">{event.action.replaceAll("_", " ")}</h3><Status tone={event.result === "error" || event.result === "rejected" ? "warn" : "neutral"}>{event.result}</Status></div>
      <p className="text-sm">{event.category} · {date(event.occurred_at)}</p><p className="break-all text-xs text-muted-foreground">Actor: {event.actor_id ?? (event.actor_role === "system" ? "System" : "Not retained / unattributed")} · Role: {event.actor_role}<br />Organisation: {event.organization_id ?? "Not applicable / not retained"}<br />Target: {event.target_kind} · {event.target_id ?? "Not retained"}<br />Correlation: {event.correlation_id ?? "Not retained"}<br />Source: {event.source} · Event: {event.event_id}</p>
      {Object.keys(event.changes).length > 0 && <p className="break-words text-sm">{Object.entries(event.changes).map(([key, value]) => `${key}: ${String(value)}`).join(" · ")}</p>}
      <button type="button" className={secondaryAction + " justify-self-start"} disabled={pending} onClick={() => void open(event.event_id)}>Open activity record</button>
    </article>)}</div></Panel>}
  </div>;
}

export function RecentActivity({ onView }: { onView: () => void }) {
  const [page, setPage] = useState<ActivityPage>(), [error, setError] = useState("");
  useEffect(() => { const controller = new AbortController(); fetch("/api/activity?limit=6", { cache: "no-store", signal: controller.signal }).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.message); if (!controller.signal.aborted) setPage(activityPage.parse(data)); }).catch(error => { if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Activity unavailable."); }); return () => controller.abort(); }, []);
  return <>{error ? <p role="alert">{error}</p> : page ? <ul className="divide-y divide-rule">{page.rows.map(event => <li key={event.event_id} className="py-3"><p className="break-words text-sm font-semibold">{event.action.replaceAll("_", " ")}</p><p className="mt-1 text-xs text-muted-foreground">{event.category} · {date(event.occurred_at)}</p></li>)}{!page.rows.length && <li>No activity recorded yet.</li>}</ul> : <p role="status">Loading activity…</p>}<button type="button" className="inline-link mt-3" onClick={onView}>View activity log ↗</button></>;
}
