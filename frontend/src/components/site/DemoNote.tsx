import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

/** Visible marker for anything that is a demonstration (forms, checkout, prices, concept work). */
export function DemoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p role="note" className={cn("flex items-start gap-2 rounded-md border border-dashed border-primary/50 bg-primary/5 px-3 py-2 text-sm text-foreground", className)}>
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function ConceptTag({ className, children = "Concept work" }: { className?: string; children?: React.ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-rule bg-background/80 px-2.5 py-1 text-[0.7rem] font-medium uppercase tracking-[0.12em] text-foreground", className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />
      {children}
    </span>
  );
}
