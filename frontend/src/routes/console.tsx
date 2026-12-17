import { FounderActivity, ActivityTarget } from "@/components/app/FounderActivity";
import { safeActivityId } from "@/lib/activity-contract";
import { NotificationCenter, NotificationTarget } from "@/components/app/NotificationCenter";
import { noticeId } from "@/lib/inbox-contract";
import { TemplateProducts } from "@/components/app/TemplateProducts";
import { StudioOperations } from "@/components/app/StudioOperations";
import { Design } from "@/components/app/Design";
import { FounderWebsites } from "@/components/app/Websites";
import { AuthGate } from "@/components/app/AuthGate";
import { FounderLeads } from "@/components/app/Leads";
import { createFileRoute } from "@tanstack/react-router";
import { Globe, Building2, CalendarDays, CircleHelp, CreditCard, FolderKanban, History, LayoutDashboard, Bell, Mail, Palette, Receipt, Settings, ShoppingBag, Users, Images, Package, Files } from "lucide-react";
import { pageMeta } from "@/components/site/Content";
import { Subscriptions } from "@/components/app/Subscriptions";
import { ProjectNotifications } from "@/components/app/ProjectNotifications";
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
  { key: "websites", title: "Client websites", icon: Globe },
  { key: "files", title: "Project files", icon: Files },
  { key: "design", title: "Design requests", icon: Palette, tone: "lavender" },
  { key: "support", title: "Support tickets", icon: CircleHelp, tone: "sand" },
  { key: "market", title: "Template products", icon: Package, tone: "lavender" },
  { key: "orders", title: "Orders", icon: ShoppingBag, tone: "sand" },
  { key: "billing", title: "Payment verification", icon: CreditCard, tone: "sand" },
  { key: "subscriptions", title: "Plans and renewals", icon: Receipt, tone: "sand" },
  { key: "meetings", title: "Meetings", icon: CalendarDays, tone: "lavender" },
  { key: "notifications", title: "Notifications", icon: Bell, tone: "lavender" },
  { key: "communications", title: "Email management", icon: Mail, tone: "lavender" },
  { key: "portfolio", title: "Portfolio", icon: Images, tone: "lavender" },
  { key: "analytics", title: "Website analytics", icon: Globe },
  { key: "reporting", title: "Studio reporting", icon: Receipt, tone: "sand" },
  { key: "settings", title: "Settings", icon: Settings },
  { key: "audit", title: "Activity log", icon: History },
] as const;
type ConsoleTab = typeof tabs[number]["key"];

export const Route = createFileRoute("/console")({
  validateSearch: ({ tab, notice, activity }): { tab?: ConsoleTab | undefined; notice?: string | undefined; activity?: string | undefined } => ({ activity: safeActivityId(activity), tab: tabs.find((item) => item.key === tab)?.key, notice: noticeId(notice) }),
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
    websites: <FounderWebsites />,
    files: <LiveFounder key="files" view="files" />,
    design: <Design founder />, support: <LiveFounder key="support" view="support" />,
    market: <TemplateProducts />, orders: <FounderBillingLive key="orders" view="orders" />, billing: <FounderBillingLive key="billing" view="billing" />, meetings: <Meetings founder />, communications: <ProjectNotifications />, notifications: <NotificationCenter founder onOpen={(section, notice) => { const target = tabs.find(item => item.key === section); if (target) void navigate({ search: { tab: target.key, notice } }); }} />,
    subscriptions: <Subscriptions founder />,
    portfolio: <StudioOperations view="portfolio" />, analytics: <StudioOperations view="analytics" />, reporting: <StudioOperations view="reporting" />, settings: <StudioOperations view="settings" />, audit: <FounderActivity onOpen={(section, activity) => { const target = tabs.find(item => item.key === section); if (target) void navigate({ search: { tab: target.key, activity } }); }} />,
  };
  return <CorbelDashboard tabs={tabs} current={tab} onSelect={(next) => void navigate({ search: { tab: next } })}>{search.activity && <ActivityTarget activity={search.activity} />}{search.notice && <NotificationTarget founder notice={search.notice} />}<RetainedViews current={tab} views={views} /></CorbelDashboard>;
}


