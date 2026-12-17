import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { meetingAction } from "./meetings-contract";
export async function handleMeetings(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const context = authContext(request),
      user = await identity(context);
    const reply = (body: object, status = 200) =>
      Response.json(body, { status, headers: context.headers });
    if (!user) return reply({ message: "Please sign in again." }, 401);
    const url = new URL(request.url),
      founder = url.searchParams.get("founder") === "1";
    if (founder && (!user.founder || (!user.mfa && !user.localMfaBypass)))
      return reply({ message: "Founder verification is required." }, 403);
    const client = founder
      ? founderClient(request, user, context.client)
      : context.client;
    if (request.method === "GET") {
      const { data, error } = await client.rpc("meeting_workspace", {
        p_founder: founder,
      });
      if (error) throw error;
      const result = z.object({ status: z.string() }).passthrough().parse(data);
      return result.status === "ok"
        ? reply(result)
        : reply({ message: "Access denied." }, 403);
    }
    if (request.method !== "POST")
      return reply({ message: "Use GET or POST." }, 405);
    if (
      request.headers.get("origin") !==
        (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      return reply({ message: "Open Northfield directly." }, 403);
    if (
      request.headers.get("content-type")?.split(";")[0]?.trim() !==
      "application/json"
    )
      return reply({ message: "Send JSON." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing details." }, 400);
    let size = 0;
    const parts: Uint8Array[] = [];
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 24000)
          return reply({ message: "Details are too long." }, 413);
        parts.push(part.value);
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
    const { action, requestKey, ...value } = meetingAction.parse(
      JSON.parse(await new Blob(parts as BlobPart[]).text()),
    );
    if (
      !founder &&
      ![
        "request_change",
        "invite_founder",
        "invitation_accept",
        "invitation_decline",
        "propose",
        "cancel",
      ].includes(action)
    )
      return reply({ message: "Founder verification is required." }, 403);
    const { id, revision, ...body } = value as Record<string, unknown>;
    const { data, error } = await client.rpc("meeting_action", {
      p_action: action,
      p_id: id ?? null,
      p_revision: revision ?? null,
      p_request_key: requestKey,
      p_body: body,
    });
    if (error) throw error;
    const result = z.object({ status: z.string() }).passthrough().parse(data);
    if (result.status === "saved") return reply(result);
    const messages: Record<string, string> = {
      recipient: "Choose an available verified studio contact.",
      limited: "Too many new invitations. Wait a minute and retry.",
      acceptance_required:
        "The proposed time needs the recipient’s acceptance first. Propose the new time and wait for their response before confirming.",
      overlap:
        "This time overlaps another confirmed meeting. Choose another time.",
      stale:
        "This meeting changed. Your draft is preserved; refresh and review the latest details.",
      conflict: "This action is no longer available or the request changed.",
      missing: "Meeting not found.",
      denied: "Meeting access denied.",
    };
    return reply(
      {
        message:
          messages[result.status] ??
          "Check the meeting details and choose an upcoming time.",
      },
      result.status === "denied"
        ? 403
        : result.status === "missing"
          ? 404
          : result.status === "limited"
            ? 429
            : ["overlap", "stale", "conflict", "acceptance_required"].includes(
                  result.status,
                )
              ? 409
              : 400,
    );
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return Response.json(
      {
        message: invalid
          ? "Check the meeting details."
          : "Meetings could not be loaded or saved. Please retry.",
      },
      { status: invalid ? 400 : 503, headers: fallback },
    );
  }
}
