import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { leadAction } from "./leads-contract";
export async function handleLeads(request: Request) {
  try {
    const context = authContext(request),
      user = await identity(context);
    const reply = (body: object, status = 200) =>
      Response.json(body, { status, headers: context.headers });
    if (!user) return reply({ message: "Please sign in again." }, 401);
    if (!user.founder || (!user.mfa && !user.localMfaBypass))
      return reply({ message: "Founder verification is required." }, 403);
    const studio = founderClient(request, user, context.client),
      url = new URL(request.url);
    if (request.method === "GET") {
      const { data, error } = await studio.rpc("lead_workspace");
      if (error) throw error;
      const payload = z
        .object({ status: z.string() })
        .passthrough()
        .parse(data);
      return payload.status === "ok"
        ? reply(payload)
        : reply({ message: "Lead access denied." }, 403);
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
    if (!reader) return reply({ message: "Missing lead details." }, 400);
    let size = 0;
    const parts: Uint8Array[] = [];
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 24000)
          return reply({ message: "Lead details are too long." }, 413);
        parts.push(part.value);
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
    const { action, id, revision, requestKey, ...body } = leadAction.parse(
      JSON.parse(await new Blob(parts as BlobPart[]).text()),
    );
    const { data, error } = await studio.rpc("lead_action", {
      p_action: action,
      p_id: id,
      p_revision: revision,
      p_body: body,
      p_request_key: requestKey,
    });
    if (error) throw error;
    const payload = z.object({ status: z.string() }).passthrough().parse(data);
    if (payload.status === "saved") return reply(payload);
    const messages: Record<string, string> = {
      denied: "Founder verification is required.",
      missing: "Lead or organisation unavailable.",
      stale:
        "This lead changed. Your draft is preserved. Refresh and review the latest record.",
      transition:
        "This stage change is unavailable. Only accepted proposals can be converted.",
      conflict:
        "The lead or contact changed. Refresh and review it. If this email is already a client, choose its existing organisation.",
    };
    return reply(
      {
        message:
          messages[payload.status] ??
          "Check the lead details, dates and required confirmations.",
      },
      payload.status === "denied"
        ? 403
        : payload.status === "missing"
          ? 404
          : ["stale", "transition", "conflict"].includes(payload.status)
            ? 409
            : 400,
    );
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return Response.json(
      {
        message: invalid
          ? "Check the lead details and required confirmations."
          : "Lead management is unavailable. Check that the lead database migration is applied, then retry.",
      },
      {
        status: invalid ? 400 : 503,
        headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
      },
    );
  }
}
