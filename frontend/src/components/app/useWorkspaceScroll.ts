import { WorkspaceScopeContext } from "./WorkspaceLayout";
import { useContext, useEffect, useRef } from "react";

/** Store only scroll coordinates. Restore again as asynchronous tab content gains height. */
export function useWorkspaceScroll(workspace: "client" | "founder", tab: string) {
  const scope = useContext(WorkspaceScopeContext);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const key = `northfield-tab-scroll:${workspace}:${tab}${scope ? ":" + scope : ""}`;
    let target = 0;
    try {
      const value = Number(localStorage.getItem(key));
      if (Number.isFinite(value) && value >= 0) target = value;
    } catch { /* Browsers without storage can still navigate normally. */ }
    let restoring = true;
    let position = target;
    let frame = 0;
    let saveFrame = 0;
    const started = performance.now();

    function save() {
      if (restoring) return;
      try { localStorage.setItem(key, String(position)); } catch { /* Storage is optional. */ }
    }
    function restore() {
      frame = 0;
      if (!restoring) return;
      window.scrollTo({ top: target, behavior: "instant" });
      const available = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      // Wait through loading placeholders and restored list filters before accepting a shorter page.
      if (performance.now() - started >= 10000) {
        restoring = false;
        window.scrollTo({ top: Math.min(target, available), behavior: "instant" });
        position = Math.min(target, available);
      }
    }
    function scheduleRestore() {
      if (restoring && !frame) frame = requestAnimationFrame(restore);
    }
    function onScroll() {
      if (restoring) return;
      position = Math.max(0, window.scrollY);
      if (saveFrame) return;
      saveFrame = requestAnimationFrame(() => { saveFrame = 0; save(); });
    }
    function userScroll(event: Event) {
      if (event instanceof KeyboardEvent && !["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) return;
      restoring = false;
      position = Math.max(0, window.scrollY);
      save();
    }

    const observer = new ResizeObserver(scheduleRestore);
    if (main.current) observer.observe(main.current);
    // Router restoration runs during navigation too. Reapply our per-tab position after it.
    scheduleRestore();
    const settle = window.setTimeout(scheduleRestore, 0);
    const timeout = window.setTimeout(restore, 10000);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", userScroll, { passive: true });
    window.addEventListener("touchmove", userScroll, { passive: true });
    window.addEventListener("keydown", userScroll);
    window.addEventListener("pointerdown", userScroll);
    window.addEventListener("pagehide", save);
    return () => {
      save();
      observer.disconnect();
      cancelAnimationFrame(frame);
      cancelAnimationFrame(saveFrame);
      clearTimeout(settle);
      clearTimeout(timeout);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", userScroll);
      window.removeEventListener("touchmove", userScroll);
      window.removeEventListener("keydown", userScroll);
      window.removeEventListener("pointerdown", userScroll);
      window.removeEventListener("pagehide", save);
    };
  }, [workspace, tab, scope]);

  return main;
}
