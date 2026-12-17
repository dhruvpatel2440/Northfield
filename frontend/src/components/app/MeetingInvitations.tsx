import { useRef, useState, type ReactNode } from "react";
import { BillingForm, fieldText } from "./Billing";
import { Panel } from "./Workspace";
import { secondaryAction } from "../site/Content";
import {
  indiaInput,
  indiaUtc,
  meetingAction,
  meetingTime,
  type Meeting,
  type MeetingData,
} from "@/lib/meetings-contract";

function timeFields(fields: FormData) {
  const start = indiaUtc(fieldText(fields, "starts_at"));
  return {
    starts_at: start,
    ends_at: new Date(
      Date.parse(start) + Number(fields.get("duration")) * 60000,
    ).toISOString(),
  };
}
function timeControls(start = "", minutes = "30") {
  return (
    <div className="grid min-w-0 gap-3">
      <label className="field">
        Proposed start (IST)
        <input
          className="meeting-input min-w-0"
          type="datetime-local"
          name="starts_at"
          required
          defaultValue={start}
        />
      </label>
      <label className="field">
        Duration
        <select
          className="meeting-input"
          name="duration"
          defaultValue={minutes}
        >
          {[15, 30, 45, 60, 90, 120].map((value) => (
            <option key={value} value={value}>
              {value} minutes
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
function validateBuild(
  build: (fields: FormData) => Record<string, unknown>,
  fields: FormData,
) {
  try {
    const result = meetingAction.safeParse({
      ...build(fields),
      requestKey: crypto.randomUUID(),
    });
    return result.success
      ? undefined
      : (result.error.issues[0]?.message ?? "Review the invitation details.");
  } catch {
    return "Choose a valid date and time in India Standard Time.";
  }
}

export function MeetingInviteForm({
  data,
  founder,
  saved,
}: {
  data: MeetingData;
  founder: boolean;
  saved: () => Promise<void>;
}) {
  const [organization, setOrganization] = useState(""),
    [recipient, setRecipient] = useState(
      founder ? "" : (data.founders?.[0]?.id ?? ""),
    ),
    [project, setProject] = useState("");
  const choices = founder
    ? (data.recipients ?? []).filter(
        (person) => person.organization_id === organization,
      )
    : (data.founders ?? []);
  const projects = (data.projects ?? []).filter(
    (item) =>
      item.organization_id === (founder ? organization : data.organization),
  );
  const build = (fields: FormData) => ({
    action: founder ? "invite_client" : "invite_founder",
    title: fieldText(fields, "title"),
    agenda: fieldText(fields, "agenda"),
    ...timeFields(fields),
    ...(recipient ? { recipient } : {}),
    ...(founder ? { organization } : {}),
    ...(project ? { project } : {}),
    confirmed: fields.has("confirmed"),
  });
  return (
    <Panel title={founder ? "Invite a client" : "Book a call"}>
      {!founder && (
        <p className="mb-3 break-words text-sm">
          {data.profile?.full_name || "Your verified account"} ·{" "}
          {data.profile?.email}
          {data.profile?.business_name
            ? " · " + data.profile.business_name
            : ""}
          <br />
          Your verified account supplies the participant identity. You can
          update contact details in My profile.
        </p>
      )}
      <BillingForm
        title={founder ? "Client invitation" : "Meeting invitation"}
        endpoint={"/api/meetings" + (founder ? "?founder=1" : "")}
        build={build}
        validate={(fields) => validateBuild(build, fields)}
        reviewHidden={[
          "recipient",
          "organization",
          "project",
          "starts_at",
          "ends_at",
        ]}
        reviewSummary={(details) => (
          <p className="mb-3 break-words">
            To{" "}
            {choices.find((person) => person.id === recipient)?.name ||
              "the verified studio contact"}
            {project
              ? " · " + projects.find((item) => item.id === project)?.title
              : ""}
            . Acceptance is followed by separate studio confirmation; this does
            not reserve a slot. Proposed:{" "}
            {meetingTime(String(details["starts_at"]))} to{" "}
            {meetingTime(String(details["ends_at"]))}.
          </p>
        )}
        onSaved={saved}
        successMessage="Invitation saved. It is pending the recipient’s response and separate schedule confirmation."
      >
        {founder && (
          <label className="field">
            Client workspace
            <select
              required
              value={organization}
              onChange={(event) => {
                setOrganization(event.target.value);
                setRecipient("");
                setProject("");
              }}
            >
              <option value="" disabled>
                Choose a workspace
              </option>
              {data.organizations?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          {founder ? "Verified client" : "Studio contact"}
          <select
            required
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
          >
            <option value="" disabled>
              Choose an existing verified participant
            </option>
            {recipient &&
              !choices.some((person) => person.id === recipient) && (
                <option value={recipient} disabled>
                  Previously selected participant is unavailable
                </option>
              )}
            {choices.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Meeting topic
          <input name="title" required minLength={3} maxLength={160} />
        </label>
        {timeControls()}
        <label className="field">
          Agenda
          <textarea name="agenda" maxLength={4000} rows={4} />
        </label>
        <label className="field">
          Related project · optional
          <select
            value={project}
            onChange={(event) => setProject(event.target.value)}
          >
            <option value="">No project</option>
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
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="confirmed"
            required
            className="mt-1 size-4 shrink-0"
          />
          Send this invitation to the selected verified participant. The time is
          pending acceptance and studio confirmation. Google Meet is provided
          manually.
        </label>
      </BillingForm>
    </Panel>
  );
}

function ResponseForm({
  m,
  founder,
  title,
  build,
  saved,
  children,
}: {
  m: Meeting;
  founder: boolean;
  title: string;
  build: (fields: FormData) => Record<string, unknown>;
  saved: () => Promise<void>;
  children?: ReactNode;
}) {
  const [base, setBase] = useState<number>(),
    [discard, setDiscard] = useState(0);
  const [reviewWindow, setReviewWindow] = useState<{
    start: string;
    end: string;
  }>();
  const root = useRef<HTMLDivElement>(null);
  const stale = base !== undefined && base !== m.revision;
  return (
    <div
      ref={root}
      onChange={() => {
        if (base === undefined) setBase(m.revision);
      }}
    >
      <BillingForm
        key={discard}
        title={title}
        endpoint={"/api/meetings" + (founder ? "?founder=1" : "")}
        build={(fields) => ({
          ...build(fields),
          id: m.id,
          revision: m.revision,
        })}
        validate={(fields) => {
          if (stale)
            return "This meeting changed. Your draft is preserved; discard it explicitly to review the latest version.";
          const payload = build(fields),
            error = validateBuild(
              () => ({ ...payload, id: m.id, revision: m.revision }),
              fields,
            );
          if (!error) {
            setBase(m.revision);
            setReviewWindow({
              start: String(payload["starts_at"] ?? m.requested_start_at),
              end: String(
                payload["ends_at"] ??
                  m.requested_end_at ??
                  m.requested_start_at,
              ),
            });
          }
          return error;
        }}
        reviewHidden={["starts_at", "ends_at"]}
        reviewSummary={() =>
          reviewWindow && (
            <p className="mb-3 text-sm">
              Reviewed proposal: {meetingTime(reviewWindow.start)} to{" "}
              {meetingTime(reviewWindow.end)}.
            </p>
          )
        }
        onSaved={async () => {
          setBase(undefined);
          await saved();
        }}
        successMessage="Response saved. Review the current meeting status; acceptance alone does not confirm a slot."
      >
        {children}
      </BillingForm>
      {stale && (
        <button
          type="button"
          className={secondaryAction + " mt-3"}
          onClick={() => {
            setBase(undefined);
            setReviewWindow(undefined);
            setDiscard((value) => value + 1);
          }}
        >
          Discard response draft and load latest version
        </button>
      )}
    </div>
  );
}

export function MeetingInvitationActions({
  meeting: m,
  actor,
  founder,
  saved,
}: {
  meeting: Meeting;
  actor: string | undefined;
  founder: boolean;
  saved: () => Promise<void>;
}) {
  if (
    !m.client_id ||
    !actor ||
    ![m.initiator_id, m.recipient_id].includes(actor) ||
    !["requested", "confirmed"].includes(m.status)
  )
    return null;
  const due = m.response_due_id === actor && m.invitation_state === "pending";
  return (
    <div className="mt-4 grid min-w-0 gap-3">
      <p className="text-sm">
        {m.invitation_state === "pending"
          ? due
            ? "Your response is needed."
            : "Waiting for the other participant’s response."
          : "The proposed time was accepted. The studio confirms it separately with a valid Meet link."}{" "}
        {m.requested_end_at &&
          "Proposed: " +
            meetingTime(m.requested_start_at) +
            " to " +
            meetingTime(m.requested_end_at)}
        {m.status === "confirmed" &&
          " Your current confirmed schedule stays in place until a new accepted time is confirmed."}
      </p>
      <div hidden={!due}>
        <details>
          <summary className="cursor-pointer font-semibold">
            Respond to invitation
          </summary>
          <ResponseForm
            m={m}
            founder={founder}
            title="Accept invitation"
            build={() => ({ action: "invitation_accept" })}
            saved={saved}
          >
            <p className="text-sm">
              Accept this exact proposed time. This is not automatic schedule
              confirmation.
            </p>
          </ResponseForm>
          <ResponseForm
            m={m}
            founder={founder}
            title="Decline invitation"
            build={(fields) => ({
              action: "invitation_decline",
              reason: fieldText(fields, "reason"),
            })}
            saved={saved}
          >
            <label className="field">
              Reason for declining
              <textarea name="reason" required minLength={3} maxLength={1000} />
            </label>
            <p className="text-sm">
              Declining an initial invitation closes it. Declining a proposed
              reschedule keeps the current confirmed time.
            </p>
          </ResponseForm>
        </details>
      </div>
      <details>
        <summary className="cursor-pointer font-semibold">
          Propose another time
        </summary>
        <ResponseForm
          m={m}
          founder={founder}
          title="Time proposal"
          build={(fields) => ({
            action: "propose",
            ...timeFields(fields),
            reason: fieldText(fields, "reason"),
          })}
          saved={saved}
        >
          {timeControls(
            indiaInput(m.requested_start_at),
            m.requested_end_at
              ? String(
                  (Date.parse(m.requested_end_at) -
                    Date.parse(m.requested_start_at)) /
                    60000,
                )
              : "30",
          )}
          <label className="field">
            Reason for the proposed time
            <textarea name="reason" required minLength={3} maxLength={1000} />
          </label>
          <p className="text-sm">
            The other participant must accept this proposal before the studio
            can confirm it.
          </p>
        </ResponseForm>
      </details>
      {!founder && (
        <details>
          <summary className="cursor-pointer font-semibold">
            Cancel meeting
          </summary>
          <ResponseForm
            m={m}
            founder={false}
            title="Meeting cancellation"
            build={(fields) => ({
              action: "cancel",
              reason: fieldText(fields, "reason"),
            })}
            saved={saved}
          >
            <label className="field">
              Cancellation reason
              <textarea name="reason" required minLength={3} maxLength={1000} />
            </label>
            <p className="text-sm">
              Either participant can cancel an active invitation or meeting. The
              join link closes; cancellation does not move money.
            </p>
          </ResponseForm>
        </details>
      )}
    </div>
  );
}
