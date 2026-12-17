import { useNotificationRefresh } from "@/lib/use-notification-refresh";
import { useListPreference } from "./WorkspaceLayout";
import { RecordPages, WorkspaceBoard } from "./WorkspaceLayout";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  MeetingInviteForm,
  MeetingInvitationActions,
} from "./MeetingInvitations";
import { CalendarDays, Clock3, Video } from "lucide-react";
import { primaryAction, secondaryAction } from "@/components/site/Content";
import {
  indiaInput,
  indiaUtc,
  meetingTime,
  type Meeting,
  type MeetingData,
} from "@/lib/meetings-contract";
import { Panel, Status } from "./Workspace";

function MeetingEditor({
  meeting: m,
  founder,
  saved,
}: {
  meeting: Meeting;
  founder: boolean;
  saved: () => Promise<void>;
}) {
  const [action, setAction] = useState(
    founder
      ? m.status === "requested"
        ? "confirm"
        : m.status === "confirmed"
          ? "reschedule"
          : "notes"
      : "request_change",
  );
  const [review, setReview] = useState<Record<string, unknown>>();
  const [pending, setPending] = useState(false),
    [message, setMessage] = useState("");
  const [draftRevision, setDraftRevision] = useState<number>();
  const formRef = useRef<HTMLFormElement>(null);
  const active = ["requested", "confirmed"].includes(m.status),
    scheduling = ["confirm", "reschedule"].includes(action);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!review) {
      if (!form.reportValidity()) return;
      if (draftRevision !== undefined && draftRevision !== m.revision) {
        setMessage(
          "This meeting changed while you were editing. Your draft is preserved. Reload the latest values before saving.",
        );
        return;
      }
      const fields = new FormData(form),
        value = (name: string) => String(fields.get(name) ?? "");
      try {
        const body = scheduling
          ? {
              title: value("title"),
              starts_at: indiaUtc(value("starts_at")),
              ends_at: new Date(
                Date.parse(indiaUtc(value("starts_at"))) +
                  Number(value("duration")) * 60000,
              ).toISOString(),
              meet_url: value("meet_url").trim(),
            }
          : action === "notes"
            ? {
                private_notes: value("private_notes"),
                shared_notes: value("shared_notes"),
                notes_published: fields.get("notes_published") === "on",
              }
            : action === "cancel" && m.client_id
              ? { reason: value("cancel_reason") }
              : action === "request_change"
                ? {
                    reason: value("reason"),
                    proposed_start_at: indiaUtc(value("proposed_start_at")),
                  }
                : {};
        setReview({
          ...body,
          action,
          id: m.id,
          revision: m.revision,
          requestKey: crypto.randomUUID(),
        });
        setMessage("");
      } catch {
        setMessage("Choose a valid time in India Standard Time.");
      }
      return;
    }
    setPending(true);
    setMessage("");
    try {
      const response = await fetch(
        "/api/meetings" + (founder ? "?founder=1" : ""),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(review),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.message);
      setReview(undefined);
      setDraftRevision(undefined);
      setMessage(
        action === "notes"
          ? "Meeting notes saved."
          : action === "request_change"
            ? "Change request sent. Your current meeting time stays unchanged until the studio confirms."
            : "Meeting saved. The relevant email is queued for delivery.",
      );
      if (
        founder &&
        ["confirm", "reschedule", "cancel", "complete"].includes(action)
      )
        setAction("notes");
      await saved();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not save the meeting.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onChange={() => {
        if (draftRevision === undefined) setDraftRevision(m.revision);
      }}
      className="mt-5 grid min-w-0 gap-4"
      noValidate
    >
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        <div hidden={!!review} className="grid min-w-0 gap-4">
          {founder && (
            <label className="field">
              Meeting action
              <select
                className="meeting-input"
                value={action}
                onChange={(event) => setAction(event.target.value)}
              >
                {m.status === "requested" && (
                  <option value="confirm">Confirm meeting</option>
                )}
                {m.status === "confirmed" && (
                  <option value="reschedule">Reschedule meeting</option>
                )}
                <option value="notes">Private and shared notes</option>
                {active && <option value="cancel">Cancel meeting</option>}
                {m.status === "confirmed" && (
                  <option value="complete">Mark complete</option>
                )}
              </select>
            </label>
          )}
          <div hidden={!scheduling} className="grid min-w-0 gap-4">
            <label className="field">
              Meeting title
              <input
                className="meeting-input"
                name="title"
                defaultValue={m.title}
                required={scheduling}
                disabled={!scheduling}
                minLength={3}
                maxLength={160}
              />
            </label>
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <label className="field">
                Start time (IST)
                <input
                  className="meeting-input min-w-0"
                  type="datetime-local"
                  name="starts_at"
                  defaultValue={indiaInput(
                    m.client_id
                      ? m.requested_start_at
                      : (m.proposed_start_at ??
                          m.starts_at ??
                          m.requested_start_at),
                  )}
                  required={scheduling}
                  disabled={!scheduling}
                />
              </label>
              <label className="field">
                Duration
                <select
                  className="meeting-input"
                  name="duration"
                  defaultValue={
                    m.client_id && m.requested_end_at
                      ? String(
                          (Date.parse(m.requested_end_at) -
                            Date.parse(m.requested_start_at)) /
                            60000,
                        )
                      : m.ends_at && m.starts_at
                        ? String(
                            (Date.parse(m.ends_at) - Date.parse(m.starts_at)) /
                              60000,
                          )
                        : "30"
                  }
                  disabled={!scheduling}
                >
                  {[15, 30, 45, 60, 90, 120].map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes} minutes
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              Google Meet link
              <input
                className="meeting-input"
                type="url"
                name="meet_url"
                placeholder="https://meet.google.com/abc-defg-hij"
                defaultValue={m.meet_url ?? ""}
                pattern="https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}"
                required={scheduling}
                disabled={!scheduling}
              />
            </label>
            <p className="text-xs text-muted-foreground">
              Create the meeting in Google Meet and paste its link. All times
              here use India Standard Time.
            </p>
          </div>
          {founder && (
            <div hidden={action !== "notes"} className="grid gap-4">
              <label className="field">
                Private studio notes
                <textarea
                  className="meeting-input min-h-24"
                  name="private_notes"
                  defaultValue={m.private_notes ?? ""}
                  maxLength={5000}
                  disabled={action !== "notes"}
                />
              </label>
              <label className="field">
                Client summary and action items
                <textarea
                  className="meeting-input min-h-24"
                  name="shared_notes"
                  defaultValue={m.shared_notes}
                  maxLength={5000}
                  disabled={action !== "notes"}
                />
              </label>
              <label className="flex items-start gap-3 text-sm">
                <input
                  className="mt-1 size-4"
                  type="checkbox"
                  name="notes_published"
                  defaultChecked={m.notes_published}
                  disabled={action !== "notes"}
                />
                Publish the client summary in Client Space. Private studio notes
                stay private.
              </label>
            </div>
          )}
          {!founder && (
            <>
              <label className="field">
                Proposed time (IST)
                <input
                  className="meeting-input min-w-0"
                  name="proposed_start_at"
                  type="datetime-local"
                  required
                />
              </label>
              <label className="field">
                What would you like to change?
                <textarea
                  className="meeting-input min-h-24"
                  name="reason"
                  required
                  minLength={3}
                  maxLength={1000}
                />
              </label>
              <p className="text-sm text-muted-foreground">
                This sends a request to the studio. It does not change your
                confirmed time.
              </p>
            </>
          )}
          {scheduling && m.client_id && m.invitation_state !== "accepted" && (
            <p className="text-sm">
              Accept the current invitation or wait for the required recipient
              response before confirming this time. To change it, use Propose
              another time below.
            </p>
          )}
          {action === "cancel" && m.client_id && (
            <label className="field">
              Cancellation reason
              <textarea
                name="cancel_reason"
                required
                minLength={3}
                maxLength={1000}
              />
            </label>
          )}
          {action === "cancel" && (
            <p className="text-sm">
              Cancellation will remove the join link from Client Space and
              notify the participant.
            </p>
          )}
          {action === "complete" && (
            <p className="text-sm">
              Only meetings whose start time has passed can be marked complete.
            </p>
          )}
        </div>
        {review && (
          <div className="workspace-inset border p-4 text-sm">
            <h4 className="mb-3 font-semibold">
              Review {action.replaceAll("_", " ")}
            </h4>
            {Object.entries(review)
              .filter(
                ([key]) =>
                  !["id", "revision", "requestKey", "action"].includes(key),
              )
              .map(([key, value]) => (
                <p key={key} className="mb-2 whitespace-pre-wrap break-words">
                  <strong>{key.replaceAll("_", " ")}: </strong>
                  {key.endsWith("_at")
                    ? meetingTime(String(value))
                    : String(value)}
                </p>
              ))}
            {scheduling && (
              <p>
                The accepted time is confirmed separately. Its notification is
                queued subject to recipient eligibility.
              </p>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            className={primaryAction}
            disabled={
              !!(scheduling && m.client_id && m.invitation_state !== "accepted")
            }
          >
            {pending
              ? "Saving…"
              : review
                ? "Confirm and save meeting"
                : founder
                  ? "Review meeting changes"
                  : "Review change request"}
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
      {draftRevision !== undefined && draftRevision !== m.revision && (
        <button
          type="button"
          className={secondaryAction}
          onClick={() => {
            formRef.current?.reset();
            setDraftRevision(undefined);
            setReview(undefined);
            setMessage("Latest meeting values loaded.");
          }}
        >
          Discard draft and reload latest values
        </button>
      )}
    </form>
  );
}

export function Meetings({
  founder = false,
  initialBooking = false,
}: {
  founder?: boolean;
  initialBooking?: boolean;
}) {
  const [data, setData] = useState<MeetingData>();
  const [bookingOpen, setBookingOpen] = useState(initialBooking);
  const bookButton = useRef<HTMLButtonElement>(null),
    formArea = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (initialBooking) setBookingOpen(true);
  }, [initialBooking]);
  const formReady = !!data;
  useEffect(() => {
    if (bookingOpen && formReady)
      formArea.current
        ?.querySelector<HTMLInputElement>('input[name="title"]')
        ?.focus({ preventScroll: true });
  }, [bookingOpen, formReady]);
  const [rows, setRows] = useState<Meeting[]>([]),
    [loading, setLoading] = useState(true),
    [message, setMessage] = useState("");
  const [query, setQuery] = useListPreference<string>("meetings-search", ""),
    [status, setStatus] = useListPreference<string>("meetings-status", "");
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const current = ++sequence.current;
    setLoading(true);
    try {
      const response = await fetch(
        "/api/meetings" + (founder ? "?founder=1" : ""),
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok) {
        if ([401, 403].includes(response.status)) {
          setRows([]);
          setData(undefined);
        }
        throw new Error(result.message);
      }
      if (current === sequence.current) {
        setRows(result.rows);
        setData(result);
        setMessage("");
      }
    } catch (error) {
      if (current === sequence.current)
        setMessage(
          error instanceof Error ? error.message : "Could not load meetings.",
        );
    } finally {
      if (current === sequence.current) setLoading(false);
    }
  }, [founder]);
  useEffect(() => {
    void load();
    return () => {
      ++sequence.current;
    };
  }, [load]);
  useNotificationRefresh("meetings", load);
  const filtered = rows.filter(
    (row) =>
      (!status ||
        row.status === status ||
        (status === "pending" && row.invitation_state === "pending") ||
        (status === "declined" && row.invitation_state === "declined")) &&
      [row.title, row.contact_name, row.contact_email]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <WorkspaceBoard
      tools={
        <div className="workspace-card-stack">
          <Panel
            accent
            title={
              founder ? "Conversations, considered." : "Your next conversation."
            }
          >
            <p className="text-muted-foreground">
              {founder
                ? "Confirm booking requests, manage your schedule and share the notes that matter."
                : "Your requests, confirmed calls and shared meeting notes, together. Times are shown in IST."}
            </p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="field">
                Search meetings
                <input
                  className="meeting-input"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <label className="field">
                Meeting status
                <select
                  className="meeting-input"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value="">All meetings</option>
                  {[
                    "requested",
                    "pending",
                    "confirmed",
                    "complete",
                    "cancelled",
                    "declined",
                  ].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                className={secondaryAction}
                onClick={() => void load()}
                disabled={loading}
              >
                {loading ? "Refreshing…" : "Refresh meetings"}
              </button>
              <button
                type="button"
                ref={bookButton}
                className={primaryAction}
                aria-expanded={bookingOpen}
                onClick={() => setBookingOpen(true)}
              >
                {founder ? "Invite client" : "Book a call"}
              </button>
            </div>
            {message && (
              <p role="alert" className="mt-3">
                {message}
              </p>
            )}
          </Panel>
          {data && (
            <div ref={formArea} hidden={!bookingOpen}>
              <button
                type="button"
                className={secondaryAction + " mb-3"}
                onClick={() => {
                  setBookingOpen(false);
                  bookButton.current?.focus();
                }}
              >
                Close invitation form
              </button>
              <MeetingInviteForm data={data} founder={founder} saved={load} />
            </div>
          )}
        </div>
      }
    >
      {!loading && !rows.length && (
        <Panel title="Room for a conversation">
          <p>
            {founder
              ? "New requests from Book a call will appear here automatically."
              : "No meetings yet. Book a call here using your verified account; no workspace navigation is required."}
          </p>
        </Panel>
      )}
      {!loading && !!rows.length && !filtered.length && (
        <p role="status">No meetings match these filters.</p>
      )}
      <RecordPages
        label="meetings"
        items={rows}
        identify={(m) => m.id}
        matches={(m) => filtered.includes(m)}
        filterKey={JSON.stringify([query, status])}
        render={(m) => (
          <Panel title={m.title}>
            <div className="flex flex-wrap items-center gap-3">
              <Status>
                {m.invitation_state === "declined" ? "declined" : m.status}
              </Status>
              <span className="text-xs text-muted-foreground">
                Reference {m.request_id.slice(0, 8).toUpperCase()}
              </span>
            </div>
            {founder && (
              <p className="mt-3 break-words text-sm">
                {m.contact_name} · {m.contact_email}
                <br />
                {m.phone}
              </p>
            )}
            <p className="mt-4 flex items-start gap-2">
              <CalendarDays className="mt-1 size-4 shrink-0" />
              {m.status === "requested"
                ? "Preferred, awaiting confirmation: "
                : "Meeting time: "}
              {meetingTime(m.starts_at ?? m.requested_start_at)}
            </p>
            {m.ends_at && (
              <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <Clock3 className="size-4" />
                Ends {meetingTime(m.ends_at)}
              </p>
            )}
            {m.status === "confirmed" &&
              m.meet_url &&
              /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(
                m.meet_url,
              ) && (
                <a
                  className={primaryAction + " mt-4"}
                  href={m.meet_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Video className="size-4" />
                  Join Google Meet ↗
                </a>
              )}
            {m.agenda && (
              <p className="mt-4 whitespace-pre-wrap break-words text-sm">
                {m.agenda}
              </p>
            )}
            <MeetingInvitationActions
              meeting={m}
              actor={data?.actor_id}
              founder={founder}
              saved={load}
            />
            {m.shared_notes && (founder || m.notes_published) && (
              <div className="mt-5 rounded-2xl border border-rule bg-background/50 p-4">
                <h4 className="font-semibold">
                  {m.notes_published
                    ? "Shared meeting notes"
                    : "Unpublished client summary"}
                </h4>
                <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                  {m.shared_notes}
                </p>
              </div>
            )}
            {m.change_request && (
              <div className="mt-5 rounded-2xl border border-rule p-4 text-sm">
                <h4 className="font-semibold">Change requested</h4>
                <p className="mt-2 whitespace-pre-wrap break-words">
                  {m.change_request}
                </p>
                {m.proposed_start_at && (
                  <p className="mt-2">
                    Proposed: {meetingTime(m.proposed_start_at)}
                  </p>
                )}
              </div>
            )}
            {(founder ||
              (!m.client_id &&
                ["requested", "confirmed"].includes(m.status) &&
                !m.change_request)) && (
              <details className="mt-5">
                <summary className="cursor-pointer font-semibold marker:text-primary">
                  {founder ? "Manage meeting" : "Request a different time"}
                </summary>
                <MeetingEditor meeting={m} founder={founder} saved={load} />
              </details>
            )}
            {!!m.history.length && (
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer text-muted-foreground">
                  Meeting history
                </summary>
                <ol className="mt-3 grid gap-2">
                  {m.history.map((item) => (
                    <li
                      key={item.revision}
                      className="border-l border-rule pl-3"
                    >
                      {item.action.replaceAll("_", " ")} ·{" "}
                      {meetingTime(item.created_at)}
                      {item.details.starts_at && (
                        <p className="text-muted-foreground">
                          {meetingTime(item.details.starts_at)}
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
    </WorkspaceBoard>
  );
}
