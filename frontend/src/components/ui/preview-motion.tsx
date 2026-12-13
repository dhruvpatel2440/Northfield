import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Tilt only on precise pointers; never intercept taps, scrolling or child controls. */
export function PreviewMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const reset = () => {
      cancelAnimationFrame(frame); frame = 0;
      element.style.setProperty("--preview-rx", "0deg");
      element.style.setProperty("--preview-ry", "0deg");
    };
    const move = (event: PointerEvent) => {
      if (paused || reduced.matches || event.pointerType !== "mouse") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = element.getBoundingClientRect();
        const x = Math.max(-.5, Math.min(.5, (event.clientX - box.left) / box.width - .5));
        const y = Math.max(-.5, Math.min(.5, (event.clientY - box.top) / box.height - .5));
        element.style.setProperty("--preview-rx", `${-y * 4}deg`);
        element.style.setProperty("--preview-ry", `${x * 6}deg`);
      });
    };
    const observer = new IntersectionObserver(([entry]) => {
      element.dataset["visible"] = String(!!entry?.isIntersecting);
      if (!entry?.isIntersecting) reset();
    });
    observer.observe(element);
    element.addEventListener("pointermove", move, { passive: true });
    element.addEventListener("pointerleave", reset);
    reduced.addEventListener("change", reset);
    reset();
    return () => {
      reset(); observer.disconnect();
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", reset);
      reduced.removeEventListener("change", reset);
    };
  }, [paused]);
  return <div ref={ref} className="sky-preview-motion" data-paused={paused}>
    <div className="sky-preview-depth" aria-hidden="true" />
    {children}
    <button type="button" className="sky-motion-toggle" aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
      {paused ? <Play size={13} aria-hidden /> : <Pause size={13} aria-hidden />}
      {paused ? "Resume motion" : "Pause motion"}
    </button>
  </div>;
}
