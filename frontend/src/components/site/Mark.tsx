import { cn } from "@/lib/utils";

/** Original Northfield mark: four-point star crossed by a tilted orbital line. */
export function Mark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("h-7 w-7", className)} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <ellipse cx="24" cy="24" rx="21" ry="8.5" transform="rotate(-24 24 24)" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.75" />
      <path d="M24 3 Q26.2 21.8 45 24 Q26.2 26.2 24 45 Q21.8 26.2 3 24 Q21.8 21.8 24 3Z" fill="currentColor" />
      <circle cx="41.2" cy="16.4" r="2.2" className="fill-primary" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-2xl font-semibold tracking-[-0.045em]", className)}>
      <Mark className="wordmark-mark" />
      <span>
        northfield<span className="text-primary">.</span>
      </span>
    </span>
  );
}

export function OrbitMark({ className }: { className?: string }) {
  return (
    <div className={cn("orbit-mark", className)} aria-hidden="true">
      <span /><span /><span />
      <span className="orbit-mark-star">✦</span>
    </div>
  );
}
