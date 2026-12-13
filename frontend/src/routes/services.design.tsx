import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/components/site/Content";
import { ServicePage } from "@/components/site/ServicePage";

export const Route = createFileRoute("/services/design")({
  head: () => pageMeta("Northfield Design", "Custom graphics, invitations, event campaigns and monthly creative packages."),
  component: () => <ServicePage kind="design" />,
});
