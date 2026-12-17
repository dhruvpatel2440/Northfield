import { createFileRoute } from "@tanstack/react-router";
import { pageMeta } from "@/components/site/Content";
import { RequestLayout } from "@/components/site/RequestLayout";
import { PublicActionHandoff } from "@/components/site/PublicActionHandoff";
import { listPlans } from "@/lib/mock/adapter";
const services = [
  { value: "web" },
  { value: "design" },
  { value: "both" },
] as const;
type Service = (typeof services)[number]["value"];
export const Route = createFileRoute("/start")({
  validateSearch: ({
    service,
    plan,
  }): { service?: Service | undefined; plan?: string | undefined } => ({
    service: services.find((item) => item.value === service)?.value,
    plan: listPlans().find((item) => item.id === plan)?.id,
  }),
  head: () =>
    pageMeta(
      "Start a project brief",
      "Share your project goals, service needs, timeframe and budget.",
    ),
  component: Brief,
});

function Brief() {
  const { service, plan } = Route.useSearch();
  const search = new URLSearchParams({ tab: "projects", action: "brief" });
  if (service) search.set("service", service);
  if (plan) search.set("plan", plan);
  return (
    <RequestLayout kind="brief">
      <PublicActionHandoff
        destination={"/space?" + search}
        label="Continue your project brief"
      />
    </RequestLayout>
  );
}
