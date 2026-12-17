import { ChevronLeft, ChevronRight } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { secondaryAction } from "@/components/site/Content";

const pageSizes = [1, 2, 4, 8, 12] as const;
type PageSize = (typeof pageSizes)[number];
type Workspace = "client" | "founder";
const PageSizeContext = createContext<{ workspace: Workspace; size: PageSize | undefined; setSize: (size: PageSize) => void } | null>(null);
export const WorkspaceScopeContext = createContext<string | null>(null);
export const WorkspaceTabContext = createContext<string | null>(null);

/** Persist only an explicitly selected list control, scoped to its workspace and tab. */
export function useListPreference<T extends string | boolean>(name: string, initial: T): [T, (value: T) => void] {
  const workspace = useContext(PageSizeContext)?.workspace;
  const tab = useContext(WorkspaceTabContext);
  const scope = useContext(WorkspaceScopeContext);
  const key = workspace && tab ? `northfield-list-filter:${workspace}:${tab}:${scope ? scope + ":" : ""}${name}` : null;
  function read(): T {
    if (!key || typeof window === "undefined") return initial;
    try {
      const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (typeof value === typeof initial && (typeof value !== "string" || value.length <= 500)) return value as T;
    } catch { /* Invalid or unavailable preferences use the default. */ }
    return initial;
  }
  const [state, setState] = useState(() => ({ key, value: read() }));
  if (state.key !== key) setState({ key, value: read() });
  function save(value: T) {
    setState({ key, value });
    if (!key) return;
    try {
      if (value === initial) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch { /* Keep the control usable in memory. */ }
  }
  return [state.key === key ? state.value : initial, save];
}

export function WorkspacePageSize({ workspace, children }: { workspace: Workspace; children: ReactNode }) {
  const key = "northfield-page-size-" + workspace;
  const [size, setSize] = useState<PageSize>();

  useEffect(() => {
    try {
      const stored = Number(localStorage.getItem(key));
      setSize(pageSizes.find(option => option === stored));
    } catch { /* Keep the workspace usable when browser storage is unavailable. */ }
  }, [key]);

  function saveSize(next: PageSize) {
    setSize(next);
    try { localStorage.setItem(key, String(next)); } catch { /* Keep the current choice in memory. */ }
  }

  return <PageSizeContext.Provider value={{ workspace, size, setSize: saveSize }}>{children}</PageSizeContext.Provider>;
}

export function WorkspaceBoard({
  tools,
  children,
  notebook = false,
}: {
  tools: ReactNode;
  children: ReactNode;
  notebook?: boolean;
}) {
  if (notebook) return <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"><div className="workspace-card-stack">{tools}</div><div className="workspace-card-stack">{children}</div></div>;
  return (
    <div className="workspace-card-stack">
      <div className="workspace-controls">{tools}</div>
      <div className="workspace-card-stack">{children}</div>
    </div>
  );
}

/** Keep visited records mounted so native inputs, edits, and review state survive paging. */
export function RecordPages<T>({
  items,
  identify,
  render,
  matches,
  filterKey = "",
  size: defaultSize = 4,
  label,
  listKey = label,
  singleColumn = false,
}: {
  items: readonly T[];
  identify: (item: T) => string;
  render: (item: T) => ReactNode;
  matches?: (item: T) => boolean;
  filterKey?: string;
  size?: PageSize;
  label: string;
  listKey?: string;
  singleColumn?: boolean;
}) {
  const preference = useContext(PageSizeContext);
  const tab = useContext(WorkspaceTabContext);
  const scope = useContext(WorkspaceScopeContext);
  const storageKey = preference && tab ? `northfield-list-position:${preference.workspace}:${tab}:${scope ? scope + ":" : ""}${listKey}` : null;
  const [localSize, setLocalSize] = useState(defaultSize);
  const size = preference?.size ?? localSize;
  const [location, setLocation] = useState({ filterKey, offset: 0, loadedKey: null as string | null });
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set());
  const matchesList = matches ? items.filter(matches) : items;
  const pageCount = Math.max(1, Math.ceil(matchesList.length / size));
  const filterChanged = location.filterKey !== filterKey;
  const page =
    !filterChanged && location.loadedKey === storageKey
      ? Math.min(Math.floor(location.offset / size), pageCount - 1)
      : 0;
  const start = page * size;
  if (filterChanged) setLocation({ ...location, filterKey, offset: 0 });
  const visibleIds = matchesList.slice(start, start + size).map(identify);
  const visible = new Set(visibleIds);
  const visibleKey = JSON.stringify(visibleIds);
  const results = useRef<HTMLParagraphElement>(null);
  const focusResults = useRef(false);

  useEffect(() => {
    if (!storageKey) return;
    let offset = 0;
    try {
      const stored = Number(localStorage.getItem(storageKey));
      if (Number.isSafeInteger(stored) && stored > 0) offset = stored;
    } catch { /* The list can still remember its page while mounted. */ }
    setLocation(previous => ({ ...previous, loadedKey: storageKey, offset }));
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || location.loadedKey !== storageKey) return;
    try {
      if (location.offset > 0) localStorage.setItem(storageKey, String(location.offset));
      else localStorage.removeItem(storageKey);
    } catch { /* Keep the position in memory if storage is unavailable. */ }
  }, [storageKey, location.loadedKey, location.offset]);

  useEffect(() => {
    const ids: string[] = JSON.parse(visibleKey);
    setVisited((previous) =>
      ids.every((id) => previous.has(id))
        ? previous
        : new Set([...previous, ...ids]),
    );
  }, [visibleKey]);

  useEffect(() => {
    if (!focusResults.current) return;
    focusResults.current = false;
    results.current?.focus();
  }, [page]);

  function navigate(next: number) {
    if (next === page) return;
    focusResults.current = true;
    setLocation({ filterKey, offset: next * size, loadedKey: storageKey });
  }

  function resize(value: string) {
    const next = pageSizes.find(option => option === Number(value));
    if (next === undefined) return;
    if (preference) preference.setSize(next);
    else setLocalSize(next);
  }

  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index)
    .filter(index => pageCount <= 5 || index === 0 || index === pageCount - 1 || Math.abs(index - page) <= 1);
  const pagination = (position: "top" | "bottom") => (
    <nav className="workspace-pagination-controls" aria-label={label + " pagination, " + position}>
      <button type="button" className={secondaryAction + " workspace-page-direction"} aria-label={"Previous " + label + " page"} disabled={page === 0} onClick={() => navigate(page - 1)}>
        <ChevronLeft size={17} aria-hidden />
        <span>Previous</span>
      </button>
      {pageNumbers.map((index, position) => (
        <span key={index} className="workspace-pagination-number">
          {position > 0 && index - pageNumbers[position - 1]! > 1 && <span aria-hidden="true">…</span>}
          <button type="button" className={secondaryAction} aria-current={index === page ? "page" : undefined} aria-label={label + ", page " + (index + 1)} onClick={() => navigate(index)}>
            {index + 1}
          </button>
        </span>
      ))}
      <button type="button" className={secondaryAction + " workspace-page-direction"} aria-label={"Next " + label + " page"} disabled={page >= pageCount - 1} onClick={() => navigate(page + 1)}>
        <span>Next</span>
        <ChevronRight size={17} aria-hidden />
      </button>
    </nav>
  );

  return (
    <div className="workspace-card-stack workspace-results" hidden={!matchesList.length}>
      {matchesList.length > 0 && (
        <div className="workspace-pagination">
          <div className="workspace-pagination-summary">
            <p ref={results} role="status" tabIndex={-1}>
              Page {page + 1} of {pageCount} · {start + 1}–{Math.min(start + size, matchesList.length)} of {matchesList.length} {label}
            </p>
            <label className="workspace-page-size">
              <span>Per page</span>
              <select aria-label={label + " per page"} value={size} onChange={event => resize(event.target.value)}>
                {pageSizes.map(option => <option key={option} value={option}>{option}</option>)}
              </select>
            </label>
          </div>
          {pagination("top")}
        </div>
      )}
      <div
        className={
          singleColumn ? "workspace-card-stack" : "workspace-card-grid"
        }
      >
        {items.map((item) => {
          const id = identify(item);
          return visible.has(id) || visited.has(id) ? (
            <div key={id} hidden={!visible.has(id)}>
              {render(item)}
            </div>
          ) : null;
        })}
      </div>
      {pageCount > 1 && <div className="workspace-pagination workspace-pagination-end">{pagination("bottom")}</div>}
    </div>
  );
}

export type FormPage = { title: string; content: ReactNode };

export function FormPages({
  pages,
  current,
  onChange,
  footer,
}: {
  pages: readonly FormPage[];
  current: number;
  onChange: (step: number) => void;
  footer: ReactNode;
}) {
  const active = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);
  useEffect(() => {
    if (focusHeading.current) {
      heading.current?.focus();
      focusHeading.current = false;
    }
  }, [current]);

  function next(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    for (const field of active.current?.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >("input, textarea, select") ?? []) {
      if (!field.reportValidity()) return;
    }
    move(current + 1);
  }
  function move(page: number) {
    focusHeading.current = true;
    onChange(page);
  }
  return (
    <div className="workspace-form-pages">
      <ol className="workspace-form-progress" aria-label="Form steps">
        {pages.map(({ title }, index) => (
          <li key={title} aria-current={index === current ? "step" : undefined}>
            <span>{index + 1}</span>
            {title}
          </li>
        ))}
      </ol>
      {pages.map(({ title, content }, index) => (
        <div
          key={title}
          hidden={index !== current}
          ref={index === current ? active : undefined}
        >
          <div className="workspace-form-stage">
            <h3 ref={index === current ? heading : undefined} tabIndex={-1}>
              {title}
            </h3>
            {content}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {current > 0 && (
          <button
            type="button"
            className={secondaryAction}
            onClick={() => move(current - 1)}
          >
            Back
          </button>
        )}
        {current < pages.length - 1 ? (
          <button type="button" className={secondaryAction} onClick={next}>
            Continue <ChevronRight size={17} aria-hidden />
          </button>
        ) : (
          footer
        )}
      </div>
    </div>
  );
}
