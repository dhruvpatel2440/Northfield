import { useNotificationRefresh } from "@/lib/use-notification-refresh";
import { useListPreference } from "./WorkspaceLayout";
import { RecordPages, WorkspaceBoard } from "./WorkspaceLayout";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  designAction,
  type DesignAction,
  type DesignData,
  type DesignRequest,
} from "@/lib/design-contract";
import { parseRupees } from "@/lib/billing-contract";
import { meetingTime } from "@/lib/meetings-contract";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import { Panel, Status } from "./Workspace";
import { ProjectFiles } from "./ProjectFiles";
import type { ProjectFile } from "@/lib/project-files-contract";

function SharedDesignFile({
  project,
  label,
}: {
  project: string;
  label: string;
}) {
  const [files, setFiles] = useState<ProjectFile[]>([]),
    [selected, setSelected] = useState(""),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const response = await fetch(
          "/api/project-files?founder=1&project=" + encodeURIComponent(project),
          { cache: "no-store", signal: signal ?? null },
        );
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        if (!signal?.aborted) {
          setFiles(
            (data.files ?? []).filter(
              (file: ProjectFile) =>
                file.kind === "deliverable" && file.published,
            ),
          );
          setMessage("");
        }
      } catch (error) {
        if (!signal?.aborted)
          setMessage(
            error instanceof Error
              ? error.message
              : "Shared files could not load.",
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [project],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  return (
    <div className="grid gap-2">
      <label className="field">
        {label}
        <select
          name="file"
          required
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          <option value="" disabled>
            {loading
              ? "Loading shared files…"
              : "Choose an explicitly shared deliverable"}
          </option>
          {selected && !files.some((file) => file.id === selected) && (
            <option value={selected} disabled>
              Previously selected file is unavailable
            </option>
          )}
          {files.map((file) => (
            <option key={file.id} value={file.id}>
              {file.name} · project revision {file.revision}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className={secondaryAction}
        disabled={loading}
        onClick={() => void load()}
      >
        Refresh shared files
      </button>
      <p role="status" className="text-sm">
        {message ||
          (!loading && !files.length
            ? "Upload and share a deliverable in Project assets and deliverables below, then refresh this list."
            : "")}
      </p>
    </div>
  );
}

const money = (value: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(
    value / 100,
  );
const textField = (
  label: string,
  name: string,
  value = "",
  maxLength = 4000,
  minLength = 5,
) => (
  <label className="field">
    {label}
    <textarea
      name={name}
      required
      minLength={minLength}
      maxLength={maxLength}
      defaultValue={value}
      rows={4}
    />
  </label>
);

function DesignForm({
  title,
  endpoint,
  organization,
  record,
  build,
  children,
  saved,
  created,
  projectLabel,
}: {
  title: string;
  endpoint: string;
  organization: string;
  record?: DesignRequest;
  build: (fields: FormData) => Record<string, unknown>;
  children: ReactNode;
  saved: () => Promise<void>;
  created?: (result: { id: string; project_id?: string }) => void;
  projectLabel?: string | undefined;
}) {
  const [review, setReview] = useState<DesignAction>(),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false);
  const [baseRevision, setBaseRevision] = useState<number>();
  const form = useRef<HTMLFormElement>(null);
  const stale =
    record && baseRevision !== undefined && baseRevision !== record.revision;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (stale) {
      setMessage(
        "This request changed. Your draft is preserved. Review the history and load the latest values before continuing.",
      );
      return;
    }
    if (!review) {
      if (!event.currentTarget.reportValidity()) return;
      const result = designAction.safeParse({
        ...(endpoint.includes("founder=1") ? { organization } : {}),
        requestKey: crypto.randomUUID(),
        ...(record ? { id: record.id, revision: record.revision } : {}),
        ...build(new FormData(event.currentTarget)),
      });
      if (!result.success) {
        setMessage(result.error.issues[0]?.message ?? "Check the details.");
        return;
      }
      setReview(result.data);
      setBaseRevision(record?.revision);
      setMessage("");
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(review),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(
          data.message ?? "Could not save. Retry the same request.",
        );
      setReview(undefined);
      setBaseRevision(undefined);
      form.current?.reset();
      created?.(data);
      await saved();
      setMessage("Saved. The current status and history are shown above.");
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
      ref={form}
      onSubmit={submit}
      onChange={() => {
        if (baseRevision === undefined) setBaseRevision(record?.revision);
      }}
      className="mt-4 grid min-w-0 gap-3"
      noValidate
    >
      <fieldset disabled={pending} className="grid min-w-0 gap-3">
        <div hidden={!!review} className="grid min-w-0 gap-3">
          {children}
        </div>
        {review && (
          <div className="rounded-xl border border-rule p-4">
            <h4 className="font-semibold">Review · {title}</h4>
            <dl className="mt-3 grid gap-3 text-sm">
              {Object.entries(review)
                .filter(
                  ([key]) =>
                    !["requestKey", "organization", "id", "revision"].includes(
                      key,
                    ),
                )
                .map(([key, value]) => (
                  <div key={key}>
                    <dt className="capitalize text-muted-foreground">
                      {key === "mode"
                        ? "Request type"
                        : key.replaceAll("_", " ")}
                    </dt>
                    <dd className="whitespace-pre-wrap break-words">
                      {key === "amount_paise"
                        ? money(Number(value))
                        : key === "mode"
                          ? value === "standalone"
                            ? "New design request"
                            : "Existing shared project"
                          : key === "project"
                            ? (projectLabel ?? "Selected shared project")
                            : String(value)}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        )}
        {stale && (
          <div role="status" className="grid gap-2 text-sm">
            <p>
              A newer request version is available. Your draft is preserved.
            </p>
            <button
              type="button"
              className={secondaryAction}
              onClick={() => {
                form.current?.reset();
                setReview(undefined);
                setBaseRevision(undefined);
                setMessage(
                  "Latest form values loaded. Review before submitting.",
                );
              }}
            >
              Discard this draft and load latest values
            </button>
          </div>
        )}
        <p role="status" className="break-words text-sm">
          {message}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            className={primaryAction}
            disabled={pending || !!stale}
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
      </fieldset>
    </form>
  );
}

function RequestCard({
  record,
  founder,
  owner,
  endpoint,
  saved,
  openAssets = false,
}: {
  record: DesignRequest;
  founder: boolean;
  owner: boolean;
  endpoint: string;
  saved: () => Promise<void>;
  openAssets?: boolean;
}) {
  const [openFiles, setOpenFiles] = useState(false);
  const fileDisclosure = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (openAssets) {
      setOpenFiles(true);
      if (fileDisclosure.current) fileDisclosure.current.open = true;
    }
  }, [openAssets]);
  const common = {
    endpoint,
    organization: record.organization_id,
    record,
    saved,
  };
  const active = !["cancelled", "closed"].includes(record.status);
  const actions: {
    title: string;
    action: DesignAction["action"];
    visible: boolean;
    fields?: ReactNode;
    build: (fields: FormData) => Record<string, unknown>;
  }[] = [
    {
      title: "Offer scope and quote",
      action: "quote",
      visible:
        founder &&
        [
          "requested",
          "scope_confirmed",
          "in_progress",
          "revision_requested",
          "awaiting_review",
        ].includes(record.status),
      fields: (
        <>
          <p className="text-sm">
            Describe formats, dimensions, rights, source files, copy/stock
            inclusions and delivery. This amount is a new charge for this scope
            offer. For extra work after an accepted offer, quote only the
            additional charge. Previous accepted invoices remain in billing
            history. Zero means no new payment.
          </p>
          {textField("Versioned scope", "scope", record.scope, 10000, 20)}
          {textField(
            "Rights, source delivery, cancellation and payment terms",
            "terms",
            record.terms,
            4000,
            20,
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field">
              New charge (INR)
              <input
                name="amount"
                type="number"
                min="0"
                step="0.01"
                required
                defaultValue={
                  record.accepted_at ? undefined : record.amount_paise / 100
                }
              />
            </label>
            <label className="field">
              Included revision rounds
              <input
                name="revisions"
                type="number"
                min="0"
                max="30"
                required
                defaultValue={record.included_revisions}
              />
            </label>
            <label className="field sm:col-span-2">
              Delivery date (IST)
              <input
                name="deadline"
                type="date"
                required
                defaultValue={record.deadline}
              />
            </label>
          </div>
        </>
      ),
      build: (f) => ({
        action: "quote",
        scope: String(f.get("scope")),
        terms: String(f.get("terms")),
        amount_paise: parseRupees(String(f.get("amount"))),
        revisions: Number(f.get("revisions")),
        deadline: String(f.get("deadline")),
      }),
    },
    {
      title: "Accept current scope",
      action: "accept",
      visible: !founder && owner && record.status === "scope_confirmed",
      fields: (
        <label className="flex items-start gap-3 text-sm">
          <input
            name="confirmed"
            type="checkbox"
            required
            className="mt-1 size-4 shrink-0"
          />
          I accept scope version {record.scope_version}, its delivery, rights,
          revision allowance and new charge of {money(record.amount_paise)}.{" "}
          {record.amount_paise > 0
            ? "Acceptance creates an invoice; work starts after independent payment approval."
            : "No payment is required for this scope."}
        </label>
      ),
      build: (f) => ({ action: "accept", confirmed: f.has("confirmed") }),
    },
    {
      title: "Start paid work",
      action: "start",
      visible: founder && record.status === "awaiting_payment",
      fields: (
        <p className="text-sm">
          The server checks the actual verified invoice and independent bank
          credit. Evidence submission alone does not unlock work.
        </p>
      ),
      build: () => ({ action: "start" }),
    },
    {
      title: "Share next draft",
      action: "draft",
      visible:
        founder &&
        ["in_progress", "revision_requested"].includes(record.status),
      fields: (
        <>
          <p className="text-sm">
            Upload and explicitly share the file in Project files below. Choose
            the shared deliverable by name. This binds a new immutable design
            version to that file.
          </p>
          <SharedDesignFile
            key={record.draft_version}
            project={record.project_id}
            label="Shared draft file"
          />
          {textField("Draft notes and changes", "body")}
        </>
      ),
      build: (f) => ({
        action: "draft",
        file: String(f.get("file")),
        body: String(f.get("body")),
      }),
    },
    {
      title: "Request revision",
      action: "revise",
      visible: !founder && owner && record.status === "awaiting_review",
      fields: (
        <>
          <p className="text-sm">
            This uses one agreed revision round for draft {record.draft_version}
            . {Math.max(0, record.included_revisions - record.used_revisions)}{" "}
            rounds remain. Additional work requires a new accepted scope.
          </p>
          {textField("Changes requested for this version", "body")}
        </>
      ),
      build: (f) => ({
        action: "revise",
        version: record.draft_version,
        body: String(f.get("body")),
      }),
    },
    {
      title: "Approve current draft",
      action: "approve",
      visible: !founder && owner && record.status === "awaiting_review",
      fields: (
        <label className="flex items-start gap-3 text-sm">
          <input
            name="confirmed"
            type="checkbox"
            required
            className="mt-1 size-4 shrink-0"
          />
          I reviewed draft {record.draft_version} and approve this exact version
          for delivery.
        </label>
      ),
      build: (f) => ({
        action: "approve",
        version: record.draft_version,
        confirmed: f.has("confirmed"),
      }),
    },
    {
      title: "Deliver final files",
      action: "deliver",
      visible: founder && record.status === "approved",
      fields: (
        <>
          <p className="text-sm">
            Upload and share the approved exports and agreed source files. A ZIP
            can group multiple deliverables.
          </p>
          <SharedDesignFile
            project={record.project_id}
            label="Shared final files"
          />
          {textField("Delivery notes", "body")}
        </>
      ),
      build: (f) => ({
        action: "deliver",
        file: String(f.get("file")),
        body: String(f.get("body")),
      }),
    },
    {
      title: "Close delivered request",
      action: "close",
      visible: founder && record.status === "delivered",
      build: () => ({ action: "close" }),
    },
    {
      title: "Cancel request",
      action: "cancel",
      visible:
        active &&
        (founder || owner) &&
        !["approved", "delivered"].includes(record.status),
      fields: (
        <>
          {textField(
            "Cancellation reason and agreed financial follow-up",
            "body",
          )}
          <label className="flex items-start gap-3 text-sm">
            <input
              name="confirmed"
              type="checkbox"
              required
              className="mt-1 size-4 shrink-0"
            />
            I understand cancellation does not refund, void or mark invoices
            paid. Any bank refund or outstanding balance needs separate
            reconciliation in Billing.
          </label>
        </>
      ),
      build: (f) => ({
        action: "cancel",
        body: String(f.get("body")),
        confirmed: f.has("confirmed"),
      }),
    },
  ];
  const visited = useRef(new Set<string>());
  actions
    .filter((action) => action.visible)
    .forEach((action) => visited.current.add(action.action));
  return (
    <Panel title={record.title}>
      <span id={"design-request-" + record.id} />
      {record.request_mode === "standalone" && (
        <p className="mb-3 text-sm text-muted-foreground">
          Independent design request
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Status>{record.status.replaceAll("_", " ")}</Status>
        <span className="text-sm">
          Scope {record.scope_version} · Draft {record.draft_version} · Due{" "}
          {record.deadline}
        </span>
      </div>
      <p className="mt-4 whitespace-pre-wrap break-words text-sm">
        {record.brief}
      </p>
      {record.scope_version > 0 && (
        <div className="mt-4 rounded-xl border border-rule p-4">
          <h3 className="font-semibold">
            Current scope · {money(record.amount_paise)}
          </h3>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm">
            {record.scope}
          </p>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm">
            {record.terms}
          </p>
          <p className="mt-3 text-sm">
            Revision rounds: {record.used_revisions} used /{" "}
            {record.included_revisions} included
            {record.accepted_at
              ? " · Accepted " + meetingTime(record.accepted_at)
              : " · Awaiting owner acceptance"}
          </p>
        </div>
      )}
      {record.invoice_id && (
        <div className="mt-4 text-sm">
          <p>Invoice status: {record.invoice_status ?? "Loading"}</p>
          <Link
            to={founder ? "/console" : "/space"}
            search={{ tab: "billing" }}
            className={secondaryAction + " mt-2"}
          >
            Open billing
          </Link>
        </div>
      )}
      {record.history
        .filter((item) => item.file_id)
        .map((item) => (
          <div className="mt-3 grid gap-1 text-sm" key={item.id}>
            <a
              className="underline"
              href={`/api/project-files?project=${record.project_id}&download=${item.file_id}${founder ? "&founder=1" : ""}`}
            >
              {item.action === "deliver"
                ? "Download final delivery"
                : "Download draft " + item.draft_version}
            </a>
          </div>
        ))}
      {actions
        .filter((action) => visited.current.has(action.action))
        .map((action) => (
          <details
            key={action.action}
            hidden={!action.visible}
            className="mt-5"
          >
            <summary className="cursor-pointer font-semibold">
              {action.title}
            </summary>
            <DesignForm {...common} title={action.title} build={action.build}>
              {action.fields}
            </DesignForm>
          </details>
        ))}
      <details
        ref={fileDisclosure}
        className="mt-5"
        onToggle={(event) => {
          if (event.currentTarget.open) setOpenFiles(true);
        }}
      >
        <summary className="cursor-pointer font-semibold">
          Project assets and deliverables
        </summary>
        {openFiles && (
          <div className="mt-3">
            <ProjectFiles
              project={{
                id: record.project_id,
                title: record.title,
                published: true,
              }}
              founder={founder}
            />
          </div>
        )}
      </details>
      <details className="mt-5">
        <summary className="cursor-pointer font-semibold">
          Scope, version and review history
        </summary>
        <ol className="mt-4 grid gap-4">
          {record.history.map((item) => (
            <li key={item.id} className="border-l border-rule pl-3 text-sm">
              <p className="font-medium">
                {item.action} · Scope {item.scope_version} · Draft{" "}
                {item.draft_version}
              </p>
              <p className="text-xs text-muted-foreground">
                {meetingTime(item.created_at)}
              </p>
              <p className="mt-2 whitespace-pre-wrap break-words">
                {item.body}
              </p>
              {["quote", "accept"].includes(item.action) && (
                <div className="mt-2 grid gap-2">
                  <p className="whitespace-pre-wrap break-words">
                    {String(item.snapshot["scope"] ?? "")}
                  </p>
                  <p className="whitespace-pre-wrap break-words">
                    {String(item.snapshot["terms"] ?? "")}
                  </p>
                  <p>
                    {money(Number(item.snapshot["amount_paise"] ?? 0))} ·{" "}
                    {String(item.snapshot["included_revisions"] ?? 0)} rounds ·
                    Due {String(item.snapshot["deadline"] ?? "")}
                  </p>
                </div>
              )}
            </li>
          ))}
        </ol>
      </details>
    </Panel>
  );
}

function DesignBrief({
  org,
  founder,
  data,
  endpoint,
  saved,
  onAssets,
}: {
  org: string;
  founder: boolean;
  data: DesignData;
  endpoint: string;
  saved: () => Promise<void>;
  onAssets: (id: string) => void;
}) {
  const projects = data.projects.filter(
    (item) => item.organization_id === org && item.published,
  );
  const [mode, setMode] = useState<"existing" | "standalone">(
    projects.length ? "existing" : "standalone",
  );
  const [project, setProject] = useState("");
  const [created, setCreated] = useState("");
  return (
    <Panel title="Submit a design brief">
      <DesignForm
        title="Design request"
        endpoint={endpoint}
        organization={org}
        saved={saved}
        projectLabel={projects.find((item) => item.id === project)?.title}
        created={(result) => setCreated(result.id)}
        build={(fields) => ({
          action: "request",
          mode,
          ...(mode === "existing" ? { project } : {}),
          title: String(fields.get("title")),
          brief: String(fields.get("brief")),
          deadline: String(fields.get("deadline")),
        })}
      >
        <label className="field">
          Request type
          <select
            value={mode}
            onChange={(event) =>
              setMode(event.target.value as "existing" | "standalone")
            }
          >
            <option value="existing">Existing shared project</option>
            <option value="standalone">New design request</option>
          </select>
        </label>
        <div hidden={mode !== "existing"}>
          <label className="field">
            Shared project
            <select
              name="project"
              value={project}
              required={mode === "existing"}
              disabled={mode !== "existing"}
              onChange={(event) => setProject(event.target.value)}
            >
              <option value="" disabled>
                Choose project
              </option>
              {project && !projects.some((item) => item.id === project) && (
                <option value={project} disabled>
                  Previously selected project is unavailable
                </option>
              )}
              {projects.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          {!projects.length && (
            <p className="mt-2 text-sm">
              No shared projects are available. Choose New design request to
              submit independently.
            </p>
          )}
        </div>
        {mode === "standalone" && (
          <p className="text-sm">
            Request a poster, logo, social creative or another design without an
            existing project. A dedicated design workspace is saved with your
            brief.
          </p>
        )}
        <label className="field">
          Request title
          <input name="title" required minLength={3} maxLength={160} />
        </label>
        <label className="field">
          Objective, audience, formats/dimensions, copy and reference assets
          <textarea name="brief" required rows={8} />
        </label>
        <p className="text-xs text-muted-foreground">
          Long briefs and pasted text are supported. Technical limit: 100,000
          characters and 1,250,000 request bytes. Larger supporting documents
          can be uploaded after saving; your text is never silently shortened.
        </p>
        <label className="field">
          Requested deadline (IST)
          <input name="deadline" type="date" required />
        </label>
        <p className="text-sm">
          Save the brief first, then add reference and brand files through
          Project assets and deliverables on its request card. Uploads can be
          retried later without submitting another brief. The deadline remains
          subject to accepted scope.
          {founder
            ? " Client owners still accept the scope and any payment commitment."
            : ""}
        </p>
      </DesignForm>
      {created && (
        <div className="workspace-inset mt-4 border p-4">
          <p role="status">
            Your brief is saved. You can add supporting assets now or return to
            its request card later.
          </p>
          <button
            type="button"
            className={secondaryAction + " mt-3"}
            onClick={() => onAssets(created)}
          >
            Add reference assets to saved request
          </button>
        </div>
      )}
    </Panel>
  );
}

export function Design({
  founder = false,
  organization,
}: {
  founder?: boolean;
  organization?: string | null;
}) {
  const [data, setData] = useState<DesignData>(),
    [message, setMessage] = useState(""),
    [loading, setLoading] = useState(true);
  const [selectedOrg, setSelectedOrg] = useListPreference<string>(
      "design-organisation",
      "",
    ),
    [query, setQuery] = useListPreference<string>("design-search", "");
  const [assetRequest, setAssetRequest] = useState("");
  const endpoint = "/api/design" + (founder ? "?founder=1" : "");
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const response = await fetch(endpoint, {
          cache: "no-store",
          signal: signal ?? null,
        });
        const value = await response.json();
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
              : "Design requests could not load.",
          );
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [endpoint],
  );
  useNotificationRefresh("design", load);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);
  const org = founder ? selectedOrg : (data?.organization ?? organization);
  const rows =
    data?.rows.filter(
      (row) =>
        (!org || row.organization_id === org) &&
        [row.title, row.status, row.brief].some((text) =>
          text.toLowerCase().includes(query.toLowerCase()),
        ),
    ) ?? [];
  return (
    <WorkspaceBoard
      notebook
      tools={
        <div className="workspace-card-stack">
          <Panel title="Custom design requests" accent>
            <p className="text-sm text-muted-foreground">
              Agree the scope, payment and revision allowance, review the exact
              draft, then receive the approved files.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {founder && (
                <label className="field">
                  Organisation
                  <select
                    value={selectedOrg}
                    onChange={(event) => setSelectedOrg(event.target.value)}
                  >
                    <option value="">All organisations</option>
                    {data?.organizations.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                Search requests
                <input
                  type="search"
                  maxLength={100}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            </div>
            <button
              className={secondaryAction + " mt-3"}
              disabled={loading}
              onClick={() => void load()}
            >
              {loading ? "Loading…" : "Refresh requests"}
            </button>
            <p role="status" className="mt-3 break-words text-sm">
              {message}
            </p>
            {data && (
              <p className="mt-2 text-xs text-muted-foreground">
                Showing {data.rows.length} of {data.total} requests, newest
                first.
              </p>
            )}
          </Panel>
          {data && org && (
            <DesignBrief
              key={org}
              org={org}
              founder={founder}
              data={data}
              endpoint={endpoint}
              saved={load}
              onAssets={(id) => {
                setQuery("");
                setAssetRequest(id);
                void load();
              }}
            />
          )}
          {data && !org && (
            <Panel
              title={
                founder ? "Choose a client" : "Workspace assignment required"
              }
            >
              <p>
                {founder
                  ? "Select an organisation to create a brief. Existing requests are listed below."
                  : "Complete your profile or contact the studio to confirm your primary workspace before submitting a brief."}
              </p>
            </Panel>
          )}
        </div>
      }
    >
      {data && !rows.length && (
        <Panel title="No requests in this view">
          <p>
            Adjust the filters or submit a brief for an existing project or a
            new independent design.
          </p>
        </Panel>
      )}
      {data && (
        <RecordPages
          singleColumn
          label="requests"

          items={data.rows}
          identify={(row) => row.id}
          matches={(row) => rows.includes(row)}
          filterKey={JSON.stringify([org, query, assetRequest])}
          render={(row) => (
            <RequestCard
              record={row}
              founder={founder}
              owner={data.owner}
              endpoint={endpoint}
              saved={load}
              openAssets={assetRequest === row.id}
            />
          )}
        />
      )}
    </WorkspaceBoard>
  );
}
