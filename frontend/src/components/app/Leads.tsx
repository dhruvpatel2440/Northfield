import { useListPreference } from "./WorkspaceLayout";
import { RecordPages, WorkspaceBoard } from "./WorkspaceLayout";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import {
  leadAction,
  leadStages,
  leadTransitions,
  type LeadRecord,
  type LeadsData,
} from "@/lib/leads-contract";
import { studioDate } from "@/lib/intake-contract";
import { meetingTime } from "@/lib/meetings-contract";
import { Panel, Status } from "./Workspace";
function LeadForm({
  lead,
  organizations,
  convert = false,
  saved,
}: {
  lead: LeadRecord;
  organizations: LeadsData["organizations"];
  convert?: boolean;
  saved: () => Promise<void>;
}) {
  const [review, setReview] = useState<Record<string, unknown>>(),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false),
    [baseRevision, setBaseRevision] = useState<number>();
  const formRef = useRef<HTMLFormElement>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!review) {
      if (!form.reportValidity()) return;
      if (baseRevision !== undefined && baseRevision !== lead.revision) {
        setMessage(
          "This lead changed while you were editing. Your draft is preserved; load the latest values before continuing.",
        );
        return;
      }
      const fields = new FormData(form),
        text = (key: string) => String(fields.get(key) ?? ""),
        base = {
          id: lead.id,
          revision: lead.revision,
          requestKey: crypto.randomUUID(),
        };
      const value = convert
        ? {
            ...base,
            action: "convert",
            organization: text("organization") || null,
            client_name: text("client_name"),
            company: text("company"),
            project_title: text("project_title"),
            scope: text("scope"),
            due_date: text("due_date"),
            milestone: text("milestone"),
            reason: text("reason"),
            access_confirmed: fields.has("access_confirmed"),
          }
        : {
            ...base,
            action: "update",
            stage: text("stage"),
            notes: text("notes"),
            follow_up_date: text("follow_up_date"),
            reason: text("reason"),
          };
      const parsed = leadAction.safeParse(value);
      if (!parsed.success) {
        setMessage(parsed.error.issues[0]?.message ?? "Check lead details.");
        return;
      }
      if (
        !convert &&
        text("stage") !== lead.stage &&
        text("reason").trim().length < 5
      ) {
        setMessage(
          "Add a reason of at least five characters for the stage change.",
        );
        return;
      }
      setReview(parsed.data);
      setMessage("");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(review),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      setReview(undefined);
      setBaseRevision(undefined);
      await saved();
      setMessage(
        convert
          ? "Lead converted. The project is a private draft; no invitation was sent."
          : "Lead saved. Private follow-up details are up to date.",
      );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not confirm the result. Retry the same request.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      ref={formRef}
      className="mt-4 grid min-w-0 gap-4"
      onSubmit={submit}
      onChange={() => {
        if (baseRevision === undefined) setBaseRevision(lead.revision);
      }}
      noValidate
    >
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        <div hidden={!!review} className="grid min-w-0 gap-4">
          {convert ? (
            <>
              <p className="break-words text-sm">
                Contact email: <strong>{lead.payload.email}</strong>. Conversion
                uses the original brief email; it cannot be replaced here.
              </p>
              <label className="field">
                Client organisation
                <select name="organization" defaultValue="">
                  <option value="">Create a new organisation</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="field">
                  Client name
                  <input
                    name="client_name"
                    required
                    minLength={2}
                    maxLength={100}
                    defaultValue={lead.payload.name}
                  />
                </label>
                <label className="field">
                  Business / new organisation name
                  <input
                    name="company"
                    required
                    minLength={2}
                    maxLength={100}
                    defaultValue={lead.payload.business}
                  />
                </label>
              </div>
              <label className="field">
                Draft project title
                <input
                  name="project_title"
                  required
                  minLength={2}
                  maxLength={160}
                  defaultValue={lead.payload.business + " project"}
                />
              </label>
              <label className="field">
                Agreed project scope
                <textarea
                  className="min-h-28"
                  name="scope"
                  maxLength={10000}
                  defaultValue={lead.payload.details}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="field">
                  Project due date
                  <input
                    name="due_date"
                    type="date"
                    defaultValue={lead.payload.targetDate ?? ""}
                  />
                </label>
                <label className="field">
                  First milestone (optional)
                  <input name="milestone" minLength={2} maxLength={160} />
                </label>
              </div>
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  name="access_confirmed"
                  required
                  className="mt-1 size-4 shrink-0"
                />
                I reviewed the accepted proposal, email and organisation. A new
                contact receives organisation owner access after email
                verification. Existing contact access stays unchanged. The
                project starts private; no invitation email is sent.
              </label>
            </>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="field">
                  Lead stage
                  <select name="stage" defaultValue={lead.stage}>
                    {[lead.stage, ...leadTransitions[lead.stage]].map(
                      (stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <label className="field">
                  Next follow-up (IST date)
                  <input
                    name="follow_up_date"
                    type="date"
                    defaultValue={lead.follow_up_date ?? ""}
                  />
                </label>
              </div>
              <label className="field">
                Private studio notes
                <textarea
                  name="notes"
                  maxLength={5000}
                  className="min-h-28"
                  defaultValue={lead.notes}
                />
              </label>
            </>
          )}
          <label className="field">
            {convert
              ? "Conversion reason / accepted proposal reference"
              : "Reason for stage change"}
            <textarea
              name="reason"
              required={convert}
              minLength={5}
              maxLength={500}
            />
          </label>
        </div>
        {review && (
          <div className="workspace-inset border p-4 text-sm">
            <h3 className="mb-3 font-semibold">
              {convert ? "Review client conversion" : "Review lead changes"}
            </h3>
            {convert && (
              <p className="mb-3 break-words">
                Contact: {lead.payload.email} · Organisation:{" "}
                {organizations.find((org) => org.id === review["organization"])
                  ?.name ?? "New organisation: " + String(review["company"])}
              </p>
            )}
            {Object.entries(review)
              .filter(
                ([key]) =>
                  ![
                    "id",
                    "revision",
                    "requestKey",
                    "action",
                    "organization",
                  ].includes(key),
              )
              .map(([key, value]) => (
                <p key={key} className="mb-2 whitespace-pre-wrap break-words">
                  <strong>{key.replaceAll("_", " ")}: </strong>
                  {typeof value === "boolean"
                    ? value
                      ? "Confirmed"
                      : "Not confirmed"
                    : String(value || "Not set")}
                </p>
              ))}
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className={primaryAction}>
            {pending
              ? "Saving…"
              : review
                ? convert
                  ? "Confirm client conversion"
                  : "Confirm lead changes"
                : convert
                  ? "Review conversion"
                  : "Review lead changes"}
          </button>
          {review && (
            <button
              type="button"
              className={secondaryAction}
              onClick={() => setReview(undefined)}
            >
              Edit details
            </button>
          )}
        </div>
      </fieldset>
      {message && (
        <p role="status" className="break-words text-sm">
          {message}
        </p>
      )}
      {baseRevision !== undefined && baseRevision !== lead.revision && (
        <button
          type="button"
          className={secondaryAction}
          onClick={() => {
            formRef.current?.reset();
            setReview(undefined);
            setBaseRevision(undefined);
            setMessage("Latest lead values loaded.");
          }}
        >
          Discard draft and load latest lead
        </button>
      )}
    </form>
  );
}
export function FounderLeads() {
  const [data, setData] = useState<LeadsData>(),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [query, setQuery] = useListPreference<string>("leads-search", ""),
    [stage, setStage] = useListPreference<string>("leads-stage", ""),
    [overdue, setOverdue] = useListPreference<boolean>("leads-overdue", false);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setLoading(true);
    try {
      const response = await fetch("/api/leads", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) {
        if ([401, 403].includes(response.status)) setData(undefined);
        throw new Error(result.message);
      }
      if (current === sequence.current) {
        setData(result);
        setMessage("");
      }
    } catch (error) {
      if (current === sequence.current)
        setMessage(
          error instanceof Error ? error.message : "Could not load leads.",
        );
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
    return () => {
      ++sequence.current;
    };
  }, [load]);
  const today = studioDate();
  const isOverdue = (lead: LeadRecord) =>
    !!lead.follow_up_date &&
    lead.follow_up_date < today &&
    !["closed", "converted"].includes(lead.stage);
  const rows =
    data?.rows.filter(
      (lead) =>
        (!stage || lead.stage === stage) &&
        (!overdue || isOverdue(lead)) &&
        [
          lead.payload.name,
          lead.payload.email,
          lead.payload.business,
          lead.payload.service,
        ]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    ) ?? [];
  return (
    <WorkspaceBoard
      tools={
        <Panel title="Lead filters" accent>
          <p className="text-muted-foreground">
            Follow up on project briefs, record proposal decisions and turn
            accepted work into a client project.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <label className="field">
              Search leads
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <label className="field">
              Filter lead stage
              <select
                value={stage}
                onChange={(event) => setStage(event.target.value)}
              >
                <option value="">All stages</option>
                {leadStages.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="mt-4 flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={overdue}
              onChange={(event) => setOverdue(event.target.checked)}
            />
            Only overdue follow-ups
          </label>
          <button
            type="button"
            className={secondaryAction + " mt-4"}
            disabled={loading}
            onClick={() => void load()}
          >
            {loading ? "Refreshing…" : "Refresh leads"}
          </button>
          {data && (
            <p className="mt-3 text-xs text-muted-foreground">
              Latest {data.rows.length} of {data.total} briefs · Newest first ·
              Dates in IST · Notes stay private.
            </p>
          )}
          {message && (
            <p role="alert" className="mt-3">
              {message}
            </p>
          )}
        </Panel>
      }
    >
      {data && !rows.length && (
        <Panel title="No leads in this view">
          <p>
            {data.rows.length
              ? "Adjust the search, stage or follow-up filter."
              : "New Start a project briefs will appear here."}
          </p>
        </Panel>
      )}
      {data && (
        <RecordPages
          label="leads"

          items={data.rows}
          identify={(lead) => lead.id}
          matches={(lead) => rows.includes(lead)}
          filterKey={JSON.stringify([query, stage, overdue])}
          render={(lead) => (
            <Panel title={lead.payload.business || lead.payload.name}>
              <div className="flex flex-wrap gap-3">
                <Status>{lead.stage}</Status>
                {isOverdue(lead) && (
                  <Status tone="warn">Follow-up overdue</Status>
                )}
                <span className="text-xs text-muted-foreground">
                  Revision {lead.revision}
                </span>
              </div>
              <p className="mt-4 break-words">
                {lead.payload.name} · {lead.payload.email}
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {lead.payload.service} · Budget:{" "}
                {lead.payload.budget || "To discuss"} · Received{" "}
                {meetingTime(lead.created_at)}
              </p>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm">
                {lead.payload.details}
              </p>
              {lead.follow_up_date && (
                <p className="mt-3 text-sm">
                  Next follow-up: {lead.follow_up_date} · IST
                </p>
              )}
              <dl className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                <div>
                  <dt>Qualified</dt>
                  <dd>
                    {lead.qualified_at
                      ? meetingTime(lead.qualified_at)
                      : "Not recorded"}
                  </dd>
                </div>
                <div>
                  <dt>Proposal accepted</dt>
                  <dd>
                    {lead.accepted_at
                      ? meetingTime(lead.accepted_at)
                      : "Not recorded"}
                  </dd>
                </div>
                <div>
                  <dt>First verified payment</dt>
                  <dd>
                    {lead.first_paid_at
                      ? meetingTime(lead.first_paid_at)
                      : "Not recorded"}
                  </dd>
                </div>
              </dl>
              <details className="mt-5">
                <summary className="cursor-pointer font-semibold">
                  Manage lead and private follow-up
                </summary>
                <LeadForm
                  lead={lead}
                  organizations={data!.organizations}
                  saved={load}
                />
              </details>
              {lead.stage === "accepted" && (
                <details className="mt-5">
                  <summary className="cursor-pointer font-semibold">
                    Convert accepted proposal to a client project
                  </summary>
                  <LeadForm
                    lead={lead}
                    organizations={data!.organizations}
                    convert
                    saved={load}
                  />
                </details>
              )}
              {lead.project_id && (
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    to="/console"
                    search={{ tab: "projects" }}
                    className={primaryAction}
                  >
                    Open projects ↗
                  </Link>
                  <Link
                    to="/console"
                    search={{ tab: "organizations" }}
                    className={secondaryAction}
                  >
                    Client organisation ↗
                  </Link>
                  <p className="w-full break-all text-xs text-muted-foreground">
                    Project reference: {lead.project_id}
                  </p>
                </div>
              )}
              {!!lead.history.length && (
                <details className="mt-5 text-sm">
                  <summary className="cursor-pointer text-muted-foreground">
                    Lead history
                  </summary>
                  <ol className="mt-3 grid gap-3">
                    {lead.history.map((item, index) => (
                      <li key={index} className="border-l border-rule pl-3">
                        <p>
                          {item.action.replaceAll("_", " ")} ·{" "}
                          {meetingTime(item.created_at)}
                        </p>
                        {item.details.to_stage && (
                          <p>
                            {item.details.from_stage} → {item.details.to_stage}
                          </p>
                        )}
                        {item.details.reason && (
                          <p className="whitespace-pre-wrap break-words text-muted-foreground">
                            {item.details.reason}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </Panel>
          )}
        />
      )}
    </WorkspaceBoard>
  );
}
