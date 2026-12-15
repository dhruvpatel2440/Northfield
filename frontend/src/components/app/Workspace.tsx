import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/lib/mock/types";

export type NavTab<T extends string> = {
  key: T;
  title: string;
  icon: LucideIcon;
  tone?: "lavender" | "sand";
};

export const billingLabels: Record<InvoiceStatus, string> = {
  pending: "Pending payment",
  submitted: "Awaiting review",
  verified: "Verified",
  rejected: "Reference rejected",
};

export function Status({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" }) {
  return <span className={cn("status-pill", "status-" + tone)}><span aria-hidden="true" />{children}</span>;
}

export function BillingStatus({ status }: { status: InvoiceStatus }) {
  return <Status tone={{ pending: "neutral", submitted: "warn", verified: "good", rejected: "bad" }[status] as "neutral" | "good" | "warn" | "bad"}>{billingLabels[status]}</Status>;
}

export function Panel({ title, children, className, accent }: { title: string; children: ReactNode; className?: string; accent?: boolean }) {
  return <section className={cn("workspace-panel", className)} data-accent={accent}><h2 className="workspace-panel-title font-display text-xl font-medium">{title}</h2><div className="mt-4">{children}</div></section>;
}

export function Stat({ label, value, detail }: { label: string; value: ReactNode; detail?: string }) {
  return (
    <div className="workspace-panel workspace-stat">
      <dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-2 font-display text-3xl font-medium tabular-nums">{value}</dd>
      {detail && <dd className="mt-2 text-xs text-muted-foreground">{detail}</dd>}
    </div>
  );
}
