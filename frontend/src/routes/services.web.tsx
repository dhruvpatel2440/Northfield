import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/components/site/Content";
import { ServicePage } from "@/components/site/ServicePage";

export const Route = createFileRoute("/services/web")({
  head: () => pageMeta("Northfield Web", "Websites, landing pages, digital menus, catalogues and maintenance for small businesses."),
  component: () => <ServicePage kind="web" />,
});
