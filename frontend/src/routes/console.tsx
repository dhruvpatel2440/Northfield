import { workspaceSection } from "@/lib/workspace-sections";
import { FounderActivity, ActivityTarget } from "@/components/app/FounderActivity";
import { safeActivityId } from "@/lib/activity-contract";
import { NotificationCenter, NotificationTarget } from "@/components/app/NotificationCenter";
import { noticeId } from "@/lib/inbox-contract";
import { TemplateProducts } from "@/components/app/TemplateProducts";
import { StudioOperations } from "@/components/app/StudioOperations";
import { Design } from "@/components/app/Design";
import { AuthGate } from "@/components/app/AuthGate";
import { FounderLeads } from "@/components/app/Leads";
import { createFileRoute } from "@tanstack/react-router";
import { Building2, CalendarDays, CircleHelp, CreditCard, FolderKanban, History, LayoutDashboard, Bell, Palette, Receipt, Settings, ShoppingBag, Users, Images, Package } from "lucide-react";
import { pageMeta } from "@/components/site/Content";
import { Subscriptions } from "@/components/app/Subscriptions";
import { FounderBillingLive } from "@/components/app/Billing";
import { LiveFounder } from "@/components/app/LiveFounder";
import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";
import { Meetings } from "@/components/app/Meetings";
import { RetainedViews } from "@/components/app/RetainedViews";

const tabs = [
  { key: "overview", title: "Overview", icon: LayoutDashboard },
  { key: "leads", title: "Leads", icon: Users, tone: "lavender" },
  { key: "organizations", title: "Clients & organisations", icon: Building2 },
  { key: "projects", title: "Projects", icon: FolderKanban },
  { key: "design", title: "Design requests", icon: Palette, tone: "lavender" },
  { key: "support", title: "Support tickets", icon: CircleHelp, tone: "sand" },
  { key: "market", title: "Template products", icon: Package, tone: "lavender" },
  { key: "orders", title: "Orders", icon: ShoppingBag, tone: "sand" },
  { key: "billing", title: "Payment verification", icon: CreditCard, tone: "sand" },
  { key: "subscriptions", title: "Plans and renewals", icon: Receipt, tone: "sand" },
  { key: "meetings", title: "Meetings", icon: CalendarDays, tone: "lavender" },
  { key: "notifications", title: "Notifications", icon: Bell, tone: "lavender" },
  { key: "portfolio", title: "Portfolio", icon: Images, tone: "lavender" },
  { key: "reporting", title: "Studio reporting", icon: Receipt, tone: "sand" },
  { key: "settings", title: "Settings", icon: Settings },
  { key: "audit", title: "Activity log", icon: History },
] as const;
type ConsoleTab = typeof tabs[number]["key"];

export const Route = createFileRoute("/console")({
  validateSearch: ({ tab, notice, activity }): { tab?: ConsoleTab | undefined; notice?: string | undefined; activity?: string | undefined } => ({ activity: safeActivityId(activity), tab: tabs.find((item) => item.key === workspaceSection(tab, true))?.key, notice: noticeId(notice) }),
  head: () => pageMeta("Founder Console", "Private studio operations and client delivery.", { private: true }),
  component: Console,
});

function Console() { return <AuthGate founder><ConsoleContent /></AuthGate>; }
function ConsoleContent() {
  const search = Route.useSearch();
  const tab = search.tab ?? "overview";
  const navigate = Route.useNavigate();
  const views = {
    overview: <LiveFounder key="overview" view="overview" />, leads: <FounderLeads />, organizations: <LiveFounder key="organizations" view="organizations" />, projects: <LiveFounder key="projects" view="projects" />,
    design: <Design founder />, support: <LiveFounder key="support" view="support" />,
    market: <TemplateProducts />, orders: <FounderBillingLive key="orders" view="orders" />, billing: <FounderBillingLive key="billing" view="billing" />, meetings: <Meetings founder />, notifications: <NotificationCenter founder onOpen={(section, notice) => { const target = tabs.find(item => item.key === workspaceSection(section, true)); if (target) void navigate({ search: { tab: target.key, notice } }); }} />,
    subscriptions: <Subscriptions founder />,
    portfolio: <StudioOperations view="portfolio" />, reporting: <StudioOperations view="reporting" />, settings: <StudioOperations view="settings" />, audit: <FounderActivity onOpen={(section, activity) => { const target = tabs.find(item => item.key === workspaceSection(section, true)); if (target) void navigate({ search: { tab: target.key, activity } }); }} />,
  };
  return <CorbelDashboard tabs={tabs} current={tab} onSelect={(next) => void navigate({ search: { tab: next } })}>{search.activity && <ActivityTarget activity={search.activity} />}{search.notice && <NotificationTarget founder notice={search.notice} />}<RetainedViews current={tab} views={views} /></CorbelDashboard>;
}


