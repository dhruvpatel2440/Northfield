import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Building2, CircleHelp, ClipboardCheck, FolderKanban } from "lucide-react";
import { FinanceBento } from "@/components/ui/finance-bento";
import type { FounderData } from "@/lib/founder-contract";
import type { SpaceData } from "@/lib/space-contract";
import { Panel } from "./Workspace";

const projectStages = [
  { status: "planning", label: "Planning" },
  { status: "in_progress", label: "In progress" },
  { status: "review", label: "In review" },
  { status: "complete", label: "Complete" },
] as const;

const dueDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

type OverviewProps = { workspace: "founder"; data: FounderData } | { workspace: "client"; data: SpaceData };

export function WorkspaceOverview(props: OverviewProps) {
  const { data, workspace } = props;
  const to = workspace === "founder" ? "/console" : "/space";
  const active = data.projects.filter(project => project.status !== "complete");
  const awaitingReview = active.filter(project =>
    project.status === "review" &&
    (!("published" in project) || project.published) &&
    !data.approvals.some(approval => approval.project_id === project.id && approval.revision === project.revision),
  );
  const openTickets = data.tickets.filter(ticket => ticket.status === "open" || ticket.status === "in_progress");
  const upcoming = active.filter(project => project.due_date)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
    .slice(0, 3);

  return (
    <FinanceBento
      stages={projectStages.map(({ status, label }) => ({ label, count: data.projects.filter(project => project.status === status).length }))}
      milestones={{ completed: data.milestones.filter(milestone => milestone.completed).length, total: data.milestones.length }}
      metrics={[
        {
          label: "Active projects", value: active.length, icon: FolderKanban, tone: "lime",
          link: <Link to={to} search={{ tab: "projects" }} className="finance-bento-link" aria-label="Open active projects"><ArrowUpRight size={18} aria-hidden /></Link>,
        },
        {
          label: "Awaiting approval", value: awaitingReview.length, icon: ClipboardCheck, tone: "lavender",
          link: <Link to={to} search={{ tab: "projects" }} className="finance-bento-link" aria-label="Open projects to see approvals"><ArrowUpRight size={18} aria-hidden /></Link>,
        },
        {
          label: "Open support tickets", value: openTickets.length, icon: CircleHelp, tone: "sand",
          link: <Link to={to} search={{ tab: "support" }} className="finance-bento-link" aria-label="Open support tickets"><ArrowUpRight size={18} aria-hidden /></Link>,
        },
        props.workspace === "founder" ? {
          label: "Organisations", value: props.data.organizations.length, icon: Building2, tone: "neutral",
          link: <Link to="/console" search={{ tab: "organizations" }} className="finance-bento-link" aria-label="Open organisations"><ArrowUpRight size={18} aria-hidden /></Link>,
        } : {
          label: "Completed projects", value: props.data.projects.filter(project => project.status === "complete").length, icon: ClipboardCheck, tone: "neutral",
          link: <Link to="/space" search={{ tab: "projects" }} className="finance-bento-link" aria-label="Open completed projects"><ArrowUpRight size={18} aria-hidden /></Link>,
        },
      ]}
    >
      <div className="finance-bento-details">
        {props.workspace === "client" && props.data.summary && <Panel title="Billing and care"><p className="text-sm">{props.data.summary.payableInvoices === null ? "Billing summary is temporarily unavailable." : "Invoices awaiting payment or verification in latest billing records · " + props.data.summary.payableInvoices}</p>{props.data.summary.plans === null ? <p className="mt-3 text-sm">Care summary is temporarily unavailable.</p> : props.data.summary.plans.length ? props.data.summary.plans.map((plan, index) => <p key={plan.name + index} className="mt-3 text-sm">{plan.name} · {plan.status}{plan.paidThrough ? " · Paid through " + dueDate.format(new Date(plan.paidThrough)) : ""}</p>) : <p className="mt-3 text-sm">No care plan assigned.</p>}</Panel>}

        <Panel title="Next steps">
          <div className="finance-bento-list">
            {awaitingReview.length > 0 && (
              <Link to={to} search={{ tab: "projects" }}>
                <span>{workspace === "founder" ? "Track client approvals" : "Review shared revisions"}</span>
                <ArrowUpRight size={17} aria-hidden />
              </Link>
            )}
            {workspace === "founder"
              ? <Link to="/console" search={{ tab: "organizations" }}><span>Manage clients and access</span><ArrowUpRight size={17} aria-hidden /></Link>
              : <Link to="/space" search={{ tab: "projects" }}><span>View projects and deliverables</span><ArrowUpRight size={17} aria-hidden /></Link>}
            <Link to={to} search={{ tab: "billing" }}>
              <span>{workspace === "founder" ? "Review payment submissions" : "View billing and invoices"}</span>
              <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
        </Panel>
        <Panel title="Project deadlines">
          {upcoming.length ? (
            <ul className="finance-bento-list">
              {upcoming.map(project => (
                <li key={project.id}>
                  <span>{project.title}</span>
                  <time dateTime={project.due_date!}>{dueDate.format(new Date(project.due_date!))}</time>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">No deadlines for active projects yet.</p>}
        </Panel>
      </div>
    </FinanceBento>
  );
}
