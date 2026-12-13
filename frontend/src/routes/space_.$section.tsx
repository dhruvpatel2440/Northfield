import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

const sections = {
  profile: "profile",
  websites: "websites", projects: "projects", design: "design", library: "library",
  meetings: "meetings", files: "files", communications: "communications",
  subscription: "subscription", billing: "billing", support: "support", analytics: "analytics", orders: "orders",
} as const;

export const Route = createFileRoute("/space_/$section")({
  beforeLoad: ({params}) => {
    if (!Object.hasOwn(sections, params.section)) throw notFound();
    throw redirect({to:"/space", search:{tab:sections[params.section as keyof typeof sections]}});
  },
});
