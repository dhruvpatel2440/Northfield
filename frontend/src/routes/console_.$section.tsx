import { workspaceSection } from "@/lib/workspace-sections";
import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

const sections = {
  leads: "leads", customers: "organizations", projects: "projects", design: "design",
  products: "market", orders: "orders", payments: "billing", subscriptions: "subscriptions",
  meetings: "meetings", email: "notifications", portfolio: "portfolio", settings: "settings", audit: "audit",
} as const;

export const Route = createFileRoute("/console_/$section")({
  beforeLoad: ({params}) => {
    const retired = workspaceSection(params.section, true);
    if (retired !== params.section) throw redirect({to:"/console", search:{tab: retired as "projects" | "notifications" | "audit"}});
    if (!Object.hasOwn(sections, params.section)) throw notFound();
    throw redirect({to:"/console", search:{tab:sections[params.section as keyof typeof sections]}});
  },
});
