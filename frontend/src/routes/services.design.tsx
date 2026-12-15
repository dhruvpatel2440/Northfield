import { getPublishedPortfolio } from "@/lib/portfolio";
import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/components/site/Content";
import { ServicePage } from "@/components/site/ServicePage";

export const Route = createFileRoute("/services/design")({
  head: () => pageMeta("Northfield Design", "Custom graphics, invitations, event campaigns and monthly creative packages."),
  loader: () => getPublishedPortfolio(),
  staleTime: 0,
  component: Service,
});

function Service() { return <ServicePage kind="design" portfolio={Route.useLoaderData()} />; }
