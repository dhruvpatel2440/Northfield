import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { CorePoster } from "./CorePoster";

// Swap-in boundary: the live scene is a separate chunk. Replace this import with a GLB
// scene later without touching pages.
const CoreScene = lazy(() => import("./CoreScene"));

class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onError(); }
  override render() { return this.state.failed ? null : this.props.children; }
}

function supportsWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

type Mode = "poster" | "live";
type TouchDrag = { id: number; startX: number; startY: number; lastX: number; rotating: boolean };

export function CoreStage({ variant = "hero", className, label }: { variant?: "hero" | "converge"; className?: string; label?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });
  const touchOrbit = useRef({ angle: 0, active: false });
  const gesture = useRef<TouchDrag | null>(null);
  const contextFailed = useRef(false);
  const [mode, setMode] = useState<Mode>("poster");
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  const [quality, setQuality] = useState<"high" | "low">("high");
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    const lowEnd = (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    const adjustQuality = () => setQuality(lowEnd || window.innerWidth < 640 ? "low" : "high");
    const w = window as Window & { requestIdleCallback?: Window["requestIdleCallback"]; cancelIdleCallback?: Window["cancelIdleCallback"] };
    let cancel = () => {};
    const adjustMotion = () => {
      cancel();
      setReduced(mq.matches);
      if (mq.matches || conn?.saveData || contextFailed.current) {
        setMode("poster");
        setReady(false);
        return;
      }
      // The server renders the poster. Check canvas support after the first paint.
      const enable = () => { if (supportsWebGL()) setMode("live"); };
      if (typeof w.requestIdleCallback === "function") {
        const handle = w.requestIdleCallback(enable, { timeout: 1200 });
        cancel = () => w.cancelIdleCallback?.(handle);
      } else {
        const handle = window.setTimeout(enable, 400);
        cancel = () => window.clearTimeout(handle);
      }
    };
    adjustQuality();
    adjustMotion();
    mq.addEventListener("change", adjustMotion);
    window.addEventListener("resize", adjustQuality);
    return () => {
      cancel();
      mq.removeEventListener("change", adjustMotion);
      window.removeEventListener("resize", adjustQuality);
    };
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = typeof IntersectionObserver === "function"
      ? new IntersectionObserver(([e]) => setInView(!!e?.isIntersecting), { rootMargin: "80px" })
      : null;
    if (io) io.observe(el);
    else setInView(true);
    const vis = () => setPageVisible(document.visibilityState === "visible");
    vis();
    document.addEventListener("visibilitychange", vis);
    let frame: number | undefined;
    const updateProgress = () => {
      if (frame !== undefined) return;
      frame = window.requestAnimationFrame(() => {
        frame = undefined;
        const geometry = el.getBoundingClientRect();
        const viewport = window.innerHeight;
        progress.current = Math.min(1, Math.max(0, (viewport - geometry.top) / (viewport + geometry.height)));
      });
    };
    const contextLost = () => {
      contextFailed.current = true;
      setMode("poster");
      setReady(false);
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    el.addEventListener("webglcontextlost", contextLost, true);
    return () => {
      io?.disconnect();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
      el.removeEventListener("webglcontextlost", contextLost, true);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, []);

  const onReady = useCallback(() => setReady(true), []);
  const live = mode === "live";
  const canInteract = live && ready && !paused;

  function startTouch(event: PointerEvent<HTMLDivElement>) {
    if (!canInteract || event.pointerType !== "touch" || !event.isPrimary) return;
    if (event.target instanceof Element && event.target.closest("button")) return;
    gesture.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, rotating: false };
    pointer.current = { x: 0, y: 0 };
  }

  function endTouch(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current?.id !== event.pointerId) return;
    gesture.current = null;
    touchOrbit.current.active = false;
  }

  function followPointer(event: PointerEvent<HTMLDivElement>) {
    if (!canInteract) return;
    if (event.pointerType === "touch") {
      const drag = gesture.current;
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.rotating) {
        const horizontal = Math.abs(event.clientX - drag.startX);
        const vertical = Math.abs(event.clientY - drag.startY);
        if (vertical > 9 && vertical > horizontal) {
          endTouch(event);
          return;
        }
        if (horizontal < 9 || horizontal < vertical * 1.25) return;
        drag.rotating = true;
        touchOrbit.current.active = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      const width = Math.max(event.currentTarget.clientWidth, 240);
      const delta = (event.clientX - drag.lastX) * 2.7 / width;
      touchOrbit.current.angle += delta;
      drag.lastX = event.clientX;
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: 2 * (event.clientX - rect.left) / rect.width - 1,
      y: 2 * (event.clientY - rect.top) / rect.height - 1,
    };
  }
  return (
    <div ref={wrap} className={cn("relative aspect-square w-full", className)} data-core-mode={live && ready ? "live" : "poster"}
      onPointerDown={startTouch} onPointerMove={followPointer} onPointerUp={endTouch} onPointerCancel={endTouch}
      onLostPointerCapture={endTouch} onPointerLeave={(event) => {
        pointer.current = { x: 0, y: 0 };
        if (!gesture.current?.rotating) endTouch(event);
      }}>
      <div className={cn("absolute inset-0 transition-opacity duration-[1200ms]", live && ready ? "opacity-0" : "opacity-100")}>
        {variant === "hero"
          ? <img className="size-full object-cover" src="/media/kit/core.webp" width={640} height={554} alt={label ?? "The Northfield Core, a lime four-point star inside chrome orbital rings"} fetchPriority="high" />
          : <CorePoster variant={variant} />}
      </div>
      {live && (inView || ready) && (
        <div className={cn("absolute inset-0 transition-opacity duration-[1200ms]", ready ? "opacity-100" : "opacity-0")}>
          <SceneBoundary onError={() => {
            contextFailed.current = true;
            setMode("poster");
            setReady(false);
          }}>
            <Suspense fallback={null}>
              <CoreScene progress={progress} pointer={pointer} touchOrbit={touchOrbit} active={inView && pageVisible && !paused} variant={variant} quality={quality} onReady={onReady} />
            </Suspense>
          </SceneBoundary>
        </div>
      )}
      {variant === "converge" && label && <span className="sr-only">{label}</span>}
      {canInteract && <span className="core-touch-hint" aria-hidden="true">Swipe to rotate</span>}
      {live && ready && !reduced && (
        <button type="button" onClick={() => setPaused((p) => !p)} className="core-control absolute bottom-3 right-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-sm border border-rule bg-background/70 text-foreground backdrop-blur-md" aria-label={paused ? "Play 3D animation" : "Pause 3D animation"} aria-pressed={paused}>
          {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
        </button>
      )}
    </div>
  );
}
