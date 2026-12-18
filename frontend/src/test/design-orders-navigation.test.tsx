import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Palette, ShoppingBag } from "lucide-react";
import { useState, type ReactNode } from "react";
import CorbelDashboard from "@/components/ui/corbel-sales-dashboard";
import { RetainedViews } from "@/components/app/RetainedViews";

vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
vi.mock("@/components/app/FounderActivity", () => ({ RecentActivity: () => null }));
vi.mock("@/components/app/NotificationCenter", () => ({ InboxBell: () => null }));
vi.mock("@/components/app/AuthGate", () => ({ signOut: vi.fn() }));
vi.mock("@/components/app/useWorkspaceScroll", () => ({ useWorkspaceScroll: () => null }));
afterEach(cleanup);

const tabs = [
  { key: "design", title: "Design requests", icon: Palette },
  { key: "orders", title: "Orders", icon: ShoppingBag },
] as const;

function Workspace({ workspace }: { workspace: "client" | "founder" }) {
  const [current, select] = useState<"design" | "orders">("design");
  return <CorbelDashboard workspace={workspace} tabs={tabs} current={current} onSelect={select}>
    <RetainedViews current={current} views={{ design: <input aria-label="Brief" />, orders: <p>Order history</p> }} />
  </CorbelDashboard>;
}

it.each(["client", "founder"] as const)("keeps the %s design draft while switching within one primary section", workspace => {
  render(<Workspace workspace={workspace} />);
  const primary = within(screen.getByRole("navigation", { name: /Primary/ }));
  expect(primary.getAllByRole("button")).toHaveLength(1);
  expect(primary.getByRole("button", { name: "Design & orders" })).toHaveAttribute("aria-current", "page");
  fireEvent.change(screen.getByLabelText("Brief"), { target: { value: "Logo" } });
  fireEvent.click(screen.getByRole("button", { name: "Template orders" }));
  expect(screen.getByText("Order history")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Design requests" }));
  expect(screen.getByLabelText("Brief")).toHaveValue("Logo");
});
