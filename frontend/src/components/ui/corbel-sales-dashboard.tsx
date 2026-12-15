import { signOut } from "@/components/app/AuthGate";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Bell, Menu, Moon, Sun, X } from "lucide-react";
import { MotionConfig, animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { NavTab } from "@/components/app/Workspace";
import { WorkspacePageSize } from "@/components/app/WorkspaceLayout";
import { useWorkspaceScroll } from "@/components/app/useWorkspaceScroll";
import { Wordmark } from "@/components/site/Mark";
import { useDemoData } from "@/lib/demo-session";

/** Northfield adaptation of Code and Chill's Corbel dashboard shell and animation primitives. */
const ease = [0.16, 1, 0.3, 1] as const;
const workspaces = {
  founder: {
    title: "Founder Console",
    sectionsLabel: "Console sections",
    primary: ["overview", "organizations", "projects", "orders", "billing"],
    dockStart: ["overview", "orders"],
    dockEnd: ["settings"],
    themeKey: "northfield-console-theme",
  },
  client: {
    title: "Client Space",
    sectionsLabel: "Client Space sections",
    primary: ["overview", "websites", "projects", "billing", "library"],
    dockStart: ["overview", "projects"],
    dockEnd: ["library", "billing"],
    themeKey: "northfield-client-theme",
  },
} as const;
type Theme = "light" | "dark";
type Tool = "menu" | "activity";

export function CorbelSheet({ open, title, onClose, children }: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return <dialog ref={dialog} className="corbel-sheet" aria-labelledby={titleId}
    onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="corbel-sheet-inner">
      <header className="corbel-sheet-header">
        <h2 id={titleId} className="font-display text-xl font-bold">{title}</h2>
        <button type="button" className="corbel-icon" aria-label="Close panel" onClick={onClose}><X size={20} aria-hidden /></button>
      </header>
      <div className="corbel-sheet-body">{open && children}</div>
    </div>
  </dialog>;
}

function RiseTitle({ title }: {title: string}) {
  return <h1 aria-label={title} className="corbel-title">
    {title.split(" ").map((word, index) => <span key={index} className="corbel-title-clip" aria-hidden>
      <span className="corbel-title-word" style={{ animationDelay: `${index * 50}ms` }}>{word}</span>
    </span>)}
  </h1>;
}

export function Count({ value, format = Math.round }: {value: number; format?: (value: number) => string | number}) {
  const reduced = useReducedMotion();
  const amount = useMotionValue(value);
  const text = useTransform(amount, (next) => String(format(Math.round(next))));
  const first = useRef(true);
  useEffect(() => {
    if (reduced) { amount.set(value); first.current = false; return; }
    if (first.current) { amount.set(0); first.current = false; }
    const animation = animate(amount, value, { duration: .78, ease });
    return () => animation.stop();
  }, [amount, reduced, value]);
  return <><span className="sr-only">{format(value)}</span><motion.span aria-hidden>{text}</motion.span></>;
}

type DashboardProps<T extends string> = {
  workspace?: keyof typeof workspaces;
  caption?: string;
  tabs: readonly NavTab<T>[];
  current: T;
  onSelect: (tab: T) => void;
  children: ReactNode;
};

export default function CorbelDashboard<T extends string>({ workspace = "founder", caption, tabs, current, onSelect, children }: DashboardProps<T>) {
  const scrollMain = useWorkspaceScroll(workspace, current);
  const config = workspaces[workspace];
  const hasActivity = workspace === "founder";
  const [theme, setTheme] = useState<Theme>("light");
  const [tool, setTool] = useState<Tool | null>(null);
  const [lastSeen, setLastSeen] = useState<string>();
  const { audit } = useDemoData();
  const latest = hasActivity ? audit[0]?.id : undefined;
  const unread = latest !== undefined && latest !== lastSeen;
  const tabsFor = (keys: readonly string[]) => keys.flatMap((key) => tabs.filter((tab) => tab.key === key));
  const primary = tabsFor(config.primary);
  const selected = tabs.find((tab) => tab.key === current);
  const SectionIcon = current === "overview" ? undefined : selected?.icon;
  const inDock = tabsFor([...config.dockStart, ...config.dockEnd]).some((tab) => tab.key === current);
  const detail = tool === "activity";

  useEffect(() => {
    try { setTheme(localStorage.getItem(config.themeKey) === "dark" ? "dark" : "light"); } catch { /* Theme still works in memory. */ }
  }, [config.themeKey]);

  function toggleTheme() {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    try { localStorage.setItem(config.themeKey, next); } catch { /* Theme still works in memory. */ }
  }

  function selectByKey(key: string) {
    const match = tabs.find((tab) => tab.key === key);
    if (match) onSelect(match.key);
  }

  function dockLinks(keys: readonly string[]) {
    return tabsFor(keys).map(({ key, title, icon: Icon }) => (
      <button key={key} type="button" className="corbel-icon" aria-current={current === key ? "page" : undefined}
        aria-label={title} title={title} onClick={() => onSelect(key)}><Icon size={20} aria-hidden /></button>
    ));
  }

  return <MotionConfig reducedMotion="user">
    <div className="corbel-console workspace-view" data-workspace={workspace} data-console-theme={theme} data-section-tone={selected?.tone}>
      <a href="#workspace-main" className="skip-link">Skip to workspace content</a>
      <header className="corbel-header">
        <Link to="/" className="corbel-home" aria-label="Northfield Studio home"><Wordmark /></Link>
        <nav className="corbel-tabs" aria-label={workspace === "founder" ? "Primary console sections" : "Primary client sections"}>
          {primary.map(({key,title}) => <button type="button" key={key} onClick={() => onSelect(key)}
            aria-current={current === key ? "page" : undefined} className="corbel-tab">
            {current === key && <motion.span layoutId="corbel-active-tab" className="corbel-tab-highlight" transition={{type:"spring",stiffness:420,damping:40}} />}
            <span>{title}</span>
          </button>)}
        </nav>
        <button type="button" className="corbel-role inline-link" onClick={() => void signOut()}>Sign out <ArrowUpRight size={15} aria-hidden /></button>
      </header>
      <div className="corbel-layout">
        <nav className="corbel-dock" aria-label={workspace === "founder" ? "Console navigation and tools" : "Client Space navigation and tools"}>
          {dockLinks(config.dockStart)}
          <button type="button" className="corbel-icon" data-section-selected={workspace === "client" && !inDock}
            aria-label={workspace === "founder" ? "All console sections" : "All client sections"} aria-haspopup="dialog" aria-expanded={tool === "menu"}
            onClick={() => setTool("menu")} title="All sections"><Menu size={21} aria-hidden /></button>
          {dockLinks(config.dockEnd)}
          {hasActivity && <button type="button" className="corbel-icon" aria-label="Recent activity" aria-haspopup="dialog" aria-expanded={detail}
            onClick={() => { setLastSeen(latest); setTool("activity"); }} title="Recent activity">
            <Bell size={20} aria-hidden />{unread && <span className="corbel-notice-dot" aria-hidden />}
          </button>}
          <button type="button" className="corbel-icon" aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
            onClick={toggleTheme} title={theme === "light" ? "Dark theme" : "Light theme"}>
            {theme === "light" ? <Moon size={20} aria-hidden /> : <Sun size={20} aria-hidden />}
          </button>
        </nav>
        <main ref={scrollMain} id="workspace-main" tabIndex={-1} className="corbel-main">
          <header className={SectionIcon ? "corbel-page-heading corbel-section-heading" : "corbel-page-heading"}>
            <div className="min-w-0">
              <p className="eyebrow mb-2">{caption ?? config.title}</p>
              <RiseTitle key={current} title={selected?.title ?? "Overview"} />
            </div>
            {SectionIcon && <span className="corbel-section-icon"><SectionIcon size={24} aria-hidden /></span>}
          </header>
          <WorkspacePageSize key={workspace} workspace={workspace}>{children}</WorkspacePageSize>
        </main>
      </div>
      <CorbelSheet open={tool !== null} title={detail ? "Recent activity" : config.sectionsLabel} onClose={() => setTool(null)}>
        {detail ? <>
          <ul className="divide-y divide-rule">{audit.slice(0,6).map((entry) => <li key={entry.id} className="py-3">
            <p className="break-words text-sm font-semibold">{entry.action}</p>
            <p className="mt-1 text-xs text-muted-foreground">{entry.actor} · {entry.when}</p>
          </li>)}</ul>
          {audit.length === 0 && <p className="text-sm text-muted-foreground">No activity recorded yet.</p>}
          <button type="button" className="inline-link" onClick={() => {setTool(null); selectByKey("audit");}}>View activity log <ArrowUpRight size={16} aria-hidden /></button>
        </> : <nav aria-label={config.sectionsLabel} className="corbel-section-grid">
          {tabs.map(({key,title,icon:Icon}) => <button key={key} type="button" aria-current={current === key ? "page" : undefined}
            onClick={() => { setTool(null); onSelect(key); }}>
            <Icon size={17} aria-hidden /><span>{title}</span>
          </button>)}
        </nav>}
      </CorbelSheet>
    </div>
  </MotionConfig>;
}

