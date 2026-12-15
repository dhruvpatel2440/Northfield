import { useListPreference } from "./WorkspaceLayout";
import {
  FormPages,
  RecordPages,
  WorkspaceBoard,
  type FormPage,
} from "./WorkspaceLayout";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  studioAction,
  type PortfolioRecord,
  type StudioData,
  type SiteMetric,
} from "@/lib/studio-contract";
import { Panel, Stat, Status } from "./Workspace";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import { meetingTime } from "@/lib/meetings-contract";
const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    value / 100,
  );
const text = (fields: FormData, key: string) => String(fields.get(key) ?? "");
const lines = (fields: FormData, key: string) =>
  text(fields, key)
    .split("\n")
    .map((value) => value.trim())
    .filter(Boolean);
const field = (
  label: string,
  name: string,
  value = "",
  maxLength = 4000,
  minLength = 20,
) => (
  <label className="field">
    {label}
    <textarea
      name={name}
      required
      minLength={minLength}
      maxLength={maxLength}
      rows={4}
      defaultValue={value}
    />
  </label>
);

function ReviewedForm({
  revision,
  title,
  children,
  pages,
  build,
  saved,
}: {
  revision: number;
  title: string;
  children?: ReactNode;
  pages?: readonly FormPage[];
  build: (fields: FormData) => Record<string, unknown>;
  saved: () => Promise<void>;
}) {
  const form = useRef<HTMLFormElement>(null),
    [base, setBase] = useState<number>(),
    [review, setReview] = useState<Record<string, unknown>>(),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [step, setStep] = useState(0);
  const stale = base !== undefined && base !== revision;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || stale) return;
    if (!review) {
      if (
        (pages && step < pages.length - 1) ||
        !event.currentTarget.reportValidity()
      )
        return;
      const parsed = studioAction.safeParse({
        ...build(new FormData(event.currentTarget)),
        revision,
        requestKey: crypto.randomUUID(),
      });
      if (!parsed.success) {
        setMessage(parsed.error.issues[0]?.message ?? "Check the form.");
        return;
      }
      setReview(parsed.data);
      setBase(revision);
      setMessage("");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(review),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setReview(undefined);
      setBase(undefined);
      await saved();
      setMessage("Saved. The current record is shown above.");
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
  const entries: [string, unknown][] = review
    ? Object.entries(review).flatMap(([key, value]) =>
        key === "content" && value && typeof value === "object"
          ? Object.entries(value).filter(
              ([name]) => !["palette", "motif"].includes(name),
            )
          : [[key, value] as [string, unknown]],
      )
    : [];
  return (
    <form
      ref={form}
      className="mt-4 grid min-w-0 gap-3"
      onSubmit={submit}
      onChange={() => {
        if (base === undefined) setBase(revision);
      }}
      noValidate
    >
      <fieldset disabled={pending} className="grid min-w-0 gap-3">
        <div hidden={!!review} className="grid min-w-0 gap-3">
          {pages ? (
            <FormPages
              pages={pages}
              current={step}
              onChange={setStep}
              footer={
                <button
                  className={primaryAction}
                  disabled={stale}
                  type="submit"
                >
                  Review {title.toLowerCase()}
                </button>
              }
            />
          ) : (
            children
          )}
        </div>
        {review && (
          <div className="rounded-xl border border-rule p-4">
            <h3 className="font-semibold">Review {title.toLowerCase()}</h3>
            <dl className="mt-4 grid gap-3 text-sm">
              {entries
                .filter(
                  ([key]) =>
                    !["requestKey", "revision", "action"].includes(key),
                )
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="capitalize text-muted-foreground">
                      {key.replaceAll("_", " ")}
                    </dt>
                    <dd className="whitespace-pre-wrap break-words">
                      {Array.isArray(value) ? value.join("\n") : String(value)}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        )}
        {stale && (
          <div className="grid gap-2 text-sm">
            <p role="status">
              This record changed. Your draft is preserved; review the current
              record before continuing.
            </p>
            <button
              type="button"
              className={secondaryAction}
              onClick={() => {
                form.current?.reset();
                setStep(0);
                setReview(undefined);
                setBase(undefined);
                setMessage("");
              }}
            >
              Discard this draft and load latest values
            </button>
          </div>
        )}
        <p role="status" className="break-words text-sm">
          {message}
        </p>
        {(!pages || review) && (
          <div className="flex flex-wrap gap-3">
            <button
              className={primaryAction}
              disabled={pending || stale}
              type="submit"
            >
              {pending
                ? "Saving…"
                : review
                  ? "Confirm " + title.toLowerCase()
                  : "Review " + title.toLowerCase()}
            </button>
            {review && (
              <button
                type="button"
                disabled={pending}
                className={secondaryAction}
                onClick={() => setReview(undefined)}
              >
                Edit details
              </button>
            )}
          </div>
        )}
      </fieldset>
    </form>
  );
}

function PortfolioEditor({
  record,
  saved,
}: {
  record?: PortfolioRecord;
  saved: () => Promise<void>;
}) {
  const c = record?.content;
  return (
    <ReviewedForm
      revision={record?.revision ?? 0}
      title={record ? "Case study changes" : "New case study"}
      saved={saved}
      build={(f) => ({
        action: "portfolio",
        published: f.has("published"),
        rights_note: text(f, "rights_note"),
        content: {
          slug: c?.slug ?? text(f, "slug"),
          title: text(f, "title"),
          discipline: text(f, "discipline"),
          sector: text(f, "sector"),
          label: text(f, "label"),
          summary: text(f, "summary"),
          scope: lines(f, "scope"),
          challenge: text(f, "challenge"),
          approach: lines(f, "approach"),
          outcome: text(f, "outcome"),
          motif: c?.motif ?? "type",
          palette: c?.palette ?? {
            bg: "#ece6dc",
            ink: "#213b30",
            accent: "#d1fe17",
            soft: "#b9ad9b",
          },
          cover_url: text(f, "cover_url"),
        },
      })}
      pages={[
        {
          title: "Case details",
          content: (
            <>
              {!record && (
                <label className="field">
                  Permanent URL name
                  <input
                    name="slug"
                    required
                    pattern="[a-z0-9][a-z0-9-]{1,79}"
                    maxLength={80}
                    placeholder="cafe-launch-campaign"
                  />
                </label>
              )}
              <label className="field">
                Title
                <input
                  name="title"
                  required
                  minLength={3}
                  maxLength={160}
                  defaultValue={c?.title}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="field">
                  Discipline
                  <select
                    name="discipline"
                    defaultValue={c?.discipline ?? "Web"}
                  >
                    <option>Web</option>
                    <option>Design</option>
                  </select>
                </label>
                <label className="field">
                  Sector
                  <select name="sector" defaultValue={c?.sector ?? "Café"}>
                    {[
                      "Café",
                      "Retail",
                      "Salon",
                      "Gym",
                      "Restaurant",
                      "Student org",
                    ].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Work classification
                  <select
                    name="label"
                    defaultValue={c?.label ?? "Concept work"}
                  >
                    {["Concept work", "Personal work", "Client work"].map(
                      (value) => (
                        <option key={value}>{value}</option>
                      ),
                    )}
                  </select>
                </label>
              </div>
            </>
          ),
        },
        {
          title: "Case study story",
          content: (
            <>
              {field("Summary", "summary", c?.summary, 1000)}
              {field(
                "Scope (one item per line)",
                "scope",
                c?.scope.join("\n"),
                10000,
                1,
              )}
              {field("The challenge", "challenge", c?.challenge)}
              {field(
                "Approach (one item per line)",
                "approach",
                c?.approach.join("\n"),
                10000,
                1,
              )}
              {field(
                "Documented outcome or concept demonstration",
                "outcome",
                c?.outcome,
              )}
            </>
          ),
        },
        {
          title: "Artwork and publication",
          content: (
            <>
              <label className="field">
                Public cover image
                <input
                  name="cover_url"
                  maxLength={2048}
                  defaultValue={c?.cover_url}
                  placeholder="/media/example.webp or approved HTTPS image"
                />
              </label>
              <p className="text-xs text-muted-foreground">
                Use cleared public artwork. Leave the cover blank to retain
                existing artwork or the studio fallback. Private client links
                and access tokens must stay out of this field.
              </p>
              <label className="field">
                Rights, attribution and client publication permission
                <textarea
                  name="rights_note"
                  maxLength={4000}
                  defaultValue={record?.rights_note}
                  rows={3}
                />
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input
                  name="published"
                  type="checkbox"
                  defaultChecked={record?.published ?? false}
                  className="mt-1 size-4 shrink-0"
                />
                Publish this case study. I have reviewed its facts,
                classification, public assets, rights and client permission
                where required.
              </label>
            </>
          ),
        },
      ]}
    />
  );
}

function MeasurementEditor({
  site,
  record,
  saved,
}: {
  site: StudioData["websites"][number];
  record?: StudioData["analytics"][number] | undefined;
  saved: () => Promise<void>;
}) {
  return (
    <ReviewedForm
      revision={record?.revision ?? 0}
      title="Website measurement"
      saved={saved}
      build={(f) => ({
        action: "analytics",
        website: site.id,
        organization: site.organization_id,
        source: text(f, "source"),
        permission: text(f, "permission"),
        starts_on: text(f, "starts_on"),
        ends_on: text(f, "ends_on"),
        visitors: Number(f.get("visitors")),
        pageviews: Number(f.get("pageviews")),
        published: f.has("published"),
      })}
    >
      <p className="text-sm">
        Import aggregate counts from the client's authorised analytics report.
        Record the actual source and elapsed dates. No tracking code, personal
        visitor data or provider credentials are collected here.
      </p>
      <label className="field">
        Measurement source
        <input
          name="source"
          required
          minLength={3}
          maxLength={160}
          defaultValue={record?.source}
          placeholder="Plausible approved aggregate export"
        />
      </label>
      {field(
        "Client permission and source evidence reference (private)",
        "permission",
        record?.permission,
        1000,
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="field">
          Range start (inclusive, IST)
          <input
            name="starts_on"
            type="date"
            required
            defaultValue={record?.starts_on}
          />
        </label>
        <label className="field">
          Range end (inclusive, IST)
          <input
            name="ends_on"
            type="date"
            required
            defaultValue={record?.ends_on}
          />
        </label>
        <label className="field">
          Visitors
          <input
            name="visitors"
            type="number"
            required
            min="0"
            max="2147483647"
            defaultValue={record?.visitors}
          />
        </label>
        <label className="field">
          Pageviews
          <input
            name="pageviews"
            type="number"
            required
            min="0"
            max="2147483647"
            defaultValue={record?.pageviews}
          />
        </label>
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input
          name="published"
          type="checkbox"
          defaultChecked={record?.published ?? false}
          className="mt-1 size-4 shrink-0"
        />
        Share these aggregate measurements with this website's organisation. The
        website must also be shared.
      </label>
    </ReviewedForm>
  );
}

export function StudioOperations({
  view,
}: {
  view: "portfolio" | "settings" | "analytics" | "reporting";
}) {
  const [data, setData] = useState<StudioData>(),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true),
    [query, setQuery] = useListPreference<string>("portfolio-search", "");
  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const response = await fetch("/api/studio", {
          cache: "no-store",
          signal: signal ?? null,
        }),
        value = await response.json();
      if (signal?.aborted) return;
      if (!response.ok) {
        if ([401, 403].includes(response.status)) setData(undefined);
        throw new Error(value.message);
      }
      setData(value);
      setMessage("");
    } catch (error) {
      if (!signal?.aborted)
        setMessage(
          error instanceof Error
            ? error.message
            : "Studio operations could not load.",
        );
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  return (
    <WorkspaceBoard
      tools={
        <div className="workspace-card-stack">
          <Panel
            accent
            title={
              view === "reporting"
                ? "Studio reporting"
                : view === "analytics"
                  ? "Website measurements"
                  : view === "settings"
                    ? "Studio settings"
                    : "Case study publishing"
            }
          >
            <button
              type="button"
              className={secondaryAction}
              disabled={loading}
              onClick={() => void load()}
            >
              {loading ? "Loading…" : "Refresh " + view}
            </button>
            <p role="status" className="mt-3 break-words text-sm">
              {message}
            </p>
            {view === "portfolio" && (
              <label className="field mt-3">
                Search case studies
                <input
                  type="search"
                  maxLength={100}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            )}
          </Panel>
          {data && view === "portfolio" && (
            <Panel title="New case study">
              <details className="workspace-disclosure">
                <summary className="cursor-pointer font-semibold">
                  Create a draft
                </summary>
                <PortfolioEditor saved={load} />
              </details>
            </Panel>
          )}
        </div>
      }
    >
      {data &&
        view === "portfolio" &&
        !data.portfolio.some((record) =>
          record.content.title.toLowerCase().includes(query.toLowerCase()),
        ) && (
          <Panel title="No matching case studies">
            <p>
              {query
                ? "Try a different search."
                : "Create a draft to add your first case study."}
            </p>
          </Panel>
        )}
      {data && view === "portfolio" && (
        <RecordPages
          label="case studies"
          items={data.portfolio}
          identify={(record) => record.content.slug}
          matches={(record) =>
            record.content.title.toLowerCase().includes(query.toLowerCase())
          }
          filterKey={query}

          render={(record) => (
            <Panel title={record.content.title}>
              <Status>
                {record.published ? "Published" : "Private draft"}
              </Status>
              <p className="mt-2 text-sm">
                {record.content.label} · /work/{record.content.slug}
              </p>
              <details className="mt-3">
                <summary className="cursor-pointer font-semibold">
                  Edit content and publication
                </summary>
                <PortfolioEditor record={record} saved={load} />
              </details>
            </Panel>
          )}
        />
      )}
      {data && view === "settings" && (
        <Panel title="Project brief intake">
          <p>
            Pausing intake stops new project briefs on the server. Previously
            saved retries remain accessible. Meeting requests continue
            independently.
          </p>
          <ReviewedForm
            revision={data.settings.revision}
            title="Intake setting"
            saved={load}
            build={(f) => ({
              action: "settings",
              accepting_briefs: f.has("accepting_briefs"),
              reason: text(f, "reason"),
            })}
          >
            <label className="flex items-start gap-3 text-sm">
              <input
                name="accepting_briefs"
                type="checkbox"
                defaultChecked={data.settings.accepting_briefs}
                className="mt-1 size-4 shrink-0"
              />
              Accept new project briefs
            </label>
            {field("Reason for this change", "reason", "", 500, 5)}
          </ReviewedForm>
        </Panel>
      )}
      {data && view === "analytics" && (
        <>
          {!data.websites.length && (
            <Panel title="No websites yet">
              <p>Add a client website before importing its analytics.</p>
            </Panel>
          )}
          <RecordPages
            label="website measurements"
            items={data.websites}
            identify={(site) => site.id}

            render={(site) => (
              <Panel title={site.title}>
                <Status>
                  {site.published ? "Shared website" : "Private website"}
                </Status>
                <p className="mt-2 text-sm">
                  {
                    data.organizations.find(
                      (org) => org.id === site.organization_id,
                    )?.name
                  }
                </p>
                <MeasurementEditor
                  site={site}
                  record={data.analytics.find(
                    (item) => item.website_id === site.id,
                  )}
                  saved={load}
                />
              </Panel>
            )}
          />
        </>
      )}
      {data && view === "reporting" && (
        <>
          <dl className="grid gap-4 sm:grid-cols-3">
            <Stat
              label="Active delivery clients"
              value={data.reporting.active_clients}
            />
            <Stat label="Open sales leads" value={data.reporting.open_leads} />
            <Stat
              label="Pending payable invoices"
              value={data.reporting.pending_invoices}
            />
          </dl>
          <Panel title="Revenue and cash">
            <dl className="grid gap-4 sm:grid-cols-3">
              <div>
                <dt>Active paid-term MRR</dt>
                <dd className="font-display text-2xl">
                  {money(data.reporting.mrr_paise)}
                </dd>
              </div>
              <div>
                <dt>Verified credits · last 30 days</dt>
                <dd className="font-display text-2xl">
                  {money(data.reporting.verified_cash_30d_paise)}
                </dd>
              </div>
              <div>
                <dt>Recorded refunds · last 30 days</dt>
                <dd className="font-display text-2xl">
                  {money(data.reporting.refunds_30d_paise)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-muted-foreground">
              As of {meetingTime(data.reporting.as_of)} IST. MRR uses active
              paid terms at monthly equivalent and excludes grace/expired
              periods. Credits and refunds use their recorded reconciliation
              timestamps over the preceding rolling 30 days; these are separate
              from earned revenue. Active clients have at least one unfinished
              project. Pending invoices are unexpired pending/submitted/rejected
              invoices.
            </p>
          </Panel>
        </>
      )}
    </WorkspaceBoard>
  );
}

type SharedMeasurement = Omit<
  SiteMetric,
  "website_id" | "organization_id" | "published" | "revision"
>;
export function ClientAnalytics({ organization }: { organization: string }) {
  const [rows, setRows] = useState<
      {
        website_id: string;
        title: string;
        measurement: SharedMeasurement | null;
      }[]
    >(),
    [message, setMessage] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void fetch(
      "/api/site-metrics?organization=" + encodeURIComponent(organization),
      { cache: "no-store", signal: controller.signal },
    )
      .then(async (response) => {
        const value = await response.json();
        if (!response.ok) throw new Error(value.message);
        if (!controller.signal.aborted) {
          setRows(value.rows);
          setMessage("");
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setRows(undefined);
          setMessage(
            error instanceof Error
              ? error.message
              : "Analytics could not load.",
          );
        }
      });
    return () => controller.abort();
  }, [organization]);
  return (
    <div className="grid min-w-0 gap-5">
      {message && (
        <Panel title="Website analytics">
          <p role="status">{message}</p>
        </Panel>
      )}
      {!rows && !message && (
        <Panel title="Website analytics">
          <p role="status">Loading measurements…</p>
        </Panel>
      )}
      {rows?.length === 0 && (
        <Panel title="Website analytics">
          <p>Analytics are not configured for a shared website yet.</p>
        </Panel>
      )}
      {rows && (
        <RecordPages
          label="website analytics"
          items={rows}
          identify={(site) => site.website_id}
          render={(site) => (
            <Panel title={site.title}>
              {site.measurement ? (
                <>
                  <dl className="grid gap-4 sm:grid-cols-2">
                    <Stat label="Visitors" value={site.measurement.visitors} />
                    <Stat
                      label="Pageviews"
                      value={site.measurement.pageviews}
                    />
                  </dl>
                  <p className="mt-4 break-words text-sm">
                    {site.measurement.source} · {site.measurement.starts_on} to{" "}
                    {site.measurement.ends_on}, inclusive · IST
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Aggregate report imported by the studio. Last updated{" "}
                    {meetingTime(site.measurement.updated_at)} IST.
                  </p>
                </>
              ) : (
                <p>
                  No approved measurements have been shared for this website
                  yet.
                </p>
              )}
            </Panel>
          )}
        />
      )}
    </div>
  );
}
