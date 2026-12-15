import { CircleCheck, FolderKanban, type LucideIcon } from "lucide-react";
import { useId, type CSSProperties, type ReactNode } from "react";
import "./finance-bento.css";

type Stage = { label: string; count: number };
type Metric = {
  label: string;
  value: number;
  icon: LucideIcon;
  tone: "lime" | "lavender" | "sand" | "neutral";
  link: ReactNode;
};

export function FinanceBento({ stages, milestones, metrics, children }: {
  stages: readonly Stage[];
  milestones: { completed: number; total: number };
  metrics: readonly Metric[];
  children: ReactNode;
}) {
  const projectsHeading = useId();
  const milestonesHeading = useId();
  const total = stages.reduce((sum, stage) => sum + stage.count, 0);
  const progress = milestones.total ? Math.round(100 * milestones.completed / milestones.total) : 0;

  return (
    <div className="finance-bento">
      <div className="finance-bento-featured">
        <section className="finance-bento-card finance-bento-projects" aria-labelledby={projectsHeading}>
          <header className="finance-bento-card-heading">
            <h2 id={projectsHeading}>Project status</h2>
            <span className="finance-bento-icon"><FolderKanban size={19} aria-hidden /></span>
          </header>
          <p className="finance-bento-total"><strong>{total}</strong> {total === 1 ? "project" : "projects"}</p>
          {total > 0 ? (
            <div className="finance-bento-stage-track" aria-hidden="true">
              {stages.map(({ label, count }, index) => count > 0 && (
                <span key={label} data-stage={index} style={{ flexGrow: count }} />
              ))}
            </div>
          ) : <p className="text-sm">Projects will appear here when available.</p>}
          <dl className="finance-bento-stage-legend">
            {stages.map(({ label, count }, index) => (
              <div key={label}>
                <dt><span data-stage={index} aria-hidden="true" />{label}</dt>
                <dd>{count}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="finance-bento-card finance-bento-milestones" aria-labelledby={milestonesHeading}>
          <header className="finance-bento-card-heading">
            <h2 id={milestonesHeading}>Milestone progress</h2>
            <span className="finance-bento-icon"><CircleCheck size={19} aria-hidden /></span>
          </header>
          <div className="finance-bento-progress">
            <div className="finance-bento-ring" style={{ "--bento-progress": progress + "%" } as CSSProperties} aria-hidden="true">
              <strong>{milestones.total ? progress + "%" : "–"}</strong>
            </div>
            <p>{milestones.total ? <><strong>{milestones.completed} of {milestones.total}</strong> completed</> : "No milestones yet"}</p>
          </div>
        </section>
      </div>
      <dl className="finance-bento-metrics">
        {metrics.map(({ label, value, icon: Icon, tone, link }) => (
          <div key={label} className="finance-bento-card finance-bento-metric" data-tone={tone}>
            <dt><span className="finance-bento-icon"><Icon size={17} aria-hidden /></span>{label}</dt>
            <dd><strong>{value}</strong>{link}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

