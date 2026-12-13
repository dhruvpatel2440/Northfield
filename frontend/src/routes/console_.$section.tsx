import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

const sections = {
  leads: "leads", customers: "organizations", projects: "projects", design: "design",
  products: "market", orders: "orders", payments: "billing", subscriptions: "subscriptions",
  meetings: "meetings", email: "communications", portfolio: "portfolio", settings: "settings", audit: "audit",
} as const;

export const Route = createFileRoute("/console_/$section")({
  beforeLoad: ({params}) => {
    if (!Object.hasOwn(sections, params.section)) throw notFound();
    throw redirect({to:"/console", search:{tab:sections[params.section as keyof typeof sections]}});
  },
});
