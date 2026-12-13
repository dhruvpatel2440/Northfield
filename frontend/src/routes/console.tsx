import { AuthGate } from "@/components/app/AuthGate";
import { LiveIntake } from "@/components/app/LiveIntake";
import { createFileRoute } from "@tanstack/react-router";
import { Building2, CalendarDays, CircleHelp, CreditCard, FolderKanban, History, LayoutDashboard, Mail, Palette, Receipt, Settings, ShoppingBag, Users, Images, Package, Files } from "lucide-react";
import { pageMeta } from "@/components/site/Content";
import { Subscriptions } from "@/components/app/Subscriptions";
import { ProjectNotifications } from "@/components/app/ProjectNotifications";
import { FounderPublishing, FounderRequests, FounderSettings } from "@/components/app/FounderConsole";
import { FounderBillingLive } from "@/components/app/Billing";
import { LiveFounder } from "@/components/app/LiveFounder";
import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";
import { Meetings } from "@/components/app/Meetings";
import { RetainedViews } from "@/components/app/RetainedViews";

const tabs = [
  { key: "overview", title: "Overview", icon: LayoutDashboard },
  { key: "leads", title: "Leads", icon: Users },
  { key: "organizations", title: "Clients & organisations", icon: Building2 },
  { key: "projects", title: "Projects", icon: FolderKanban },
  { key: "files", title: "Project files", icon: Files },
  { key: "design", title: "Design requests", icon: Palette },
  { key: "support", title: "Support tickets", icon: CircleHelp },
  { key: "market", title: "Template products", icon: Package },
  { key: "orders", title: "Orders", icon: ShoppingBag },
  { key: "billing", title: "Payment verification", icon: CreditCard },
  { key: "subscriptions", title: "Plans and renewals", icon: Receipt },
  { key: "meetings", title: "Meetings", icon: CalendarDays },
  { key: "communications", title: "Email management", icon: Mail },
  { key: "portfolio", title: "Portfolio", icon: Images },
  { key: "settings", title: "Settings", icon: Settings },
  { key: "audit", title: "Activity log", icon: History },
] as const;
type ConsoleTab = typeof tabs[number]["key"];

export const Route = createFileRoute("/console")({
  validateSearch: ({ tab }): { tab?: ConsoleTab | undefined } => ({ tab: tabs.find((item) => item.key === tab)?.key }),
  head: () => pageMeta("Founder Console", "Private studio operations and client delivery.", { private: true }),
  component: Console,
});

function Console() { return <AuthGate founder><ConsoleContent /></AuthGate>; }
function ConsoleContent() {
  const tab = Route.useSearch().tab ?? "overview";
  const navigate = Route.useNavigate();
  const views = {
    overview: <LiveFounder key="overview" view="overview" />, leads: <LiveIntake kind="brief" />, organizations: <LiveFounder key="organizations" view="organizations" />, projects: <LiveFounder key="projects" view="projects" />,
    files: <LiveFounder key="files" view="files" />,
    design: <FounderRequests key="design" kind="Design" />, support: <LiveFounder key="support" view="support" />,
    market: <FounderBillingLive key="market" view="market" />, orders: <FounderBillingLive key="orders" view="orders" />, billing: <FounderBillingLive key="billing" view="billing" />, meetings: <Meetings founder />, communications: <ProjectNotifications />,
    subscriptions: <Subscriptions founder />,
    portfolio: <FounderPublishing key="portfolio" kind="portfolio" />, settings: <FounderSettings />, audit: <LiveFounder key="audit" view="audit" />,
  };
  return <CorbelDashboard tabs={tabs} current={tab} onSelect={(next) => void navigate({ search: { tab: next } })}><RetainedViews current={tab} views={views} /></CorbelDashboard>;
}


