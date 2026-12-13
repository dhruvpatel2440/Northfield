import { AuthGate } from "@/components/app/AuthGate";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ChartNoAxesColumn, CircleHelp, CreditCard, Files, FolderKanban, Globe, LayoutDashboard, Library, MessageSquare, Palette, Receipt, ShoppingBag, UserRound } from "lucide-react";
import { pageMeta } from "@/components/site/Content";
import LiveClientSpace from "@/components/app/LiveClientSpace";

const tabs = [
  { key: "profile", title: "My profile", icon: UserRound },
  { key: "overview", title: "Overview", icon: LayoutDashboard },
  { key: "websites", title: "Websites", icon: Globe },
  { key: "projects", title: "Projects", icon: FolderKanban },
  { key: "design", title: "Design requests", icon: Palette },
  { key: "meetings", title: "Meetings and notes", icon: CalendarDays },
  { key: "files", title: "Files", icon: Files },
  { key: "communications", title: "Communications", icon: MessageSquare },
  { key: "subscription", title: "Subscription", icon: Receipt },
  { key: "billing", title: "Billing", icon: CreditCard },
  { key: "support", title: "Support", icon: CircleHelp },
  { key: "analytics", title: "Website analytics", icon: ChartNoAxesColumn },
  { key: "orders", title: "Template orders", icon: ShoppingBag },
  { key: "library", title: "My Library", icon: Library },
] as const;
type SpaceTab = typeof tabs[number]["key"];

export const Route = createFileRoute("/space")({
  validateSearch: ({ tab }): { tab?: SpaceTab | undefined } => ({ tab: tabs.find((item) => item.key === tab)?.key }),
  head: () => pageMeta("Client Space", "Your Northfield projects and studio support.", { private: true }),
  component: Space,
});

function Space() { return <AuthGate><SpaceContent /></AuthGate>; }
function SpaceContent() {
  const tab = Route.useSearch().tab ?? "overview";
  const navigate = Route.useNavigate();
  return <LiveClientSpace tabs={tabs} current={tab} onSelect={(next) => void navigate({ search: { tab: next } })} />;
}

