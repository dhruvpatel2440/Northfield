import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { designAction, DESIGN_REQUEST_BYTES } from "./design-contract";

export async function handleDesign(request: Request) {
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
      const org = url.searchParams.get("organization");
      if (org) z.uuid().parse(org);
      const { data, error } = await client.rpc("design_workspace", {
        p_org: org,
        p_founder: founder,
      });
      if (error) throw error;
      const result = z.object({ status: z.string() }).passthrough().parse(data);
      return result.status === "ok"
        ? reply(result)
        : reply(
            { message: "Design work is unavailable for this account." },
            403,
          );
    }
    if (request.method !== "POST")
      return reply({ message: "Use GET or POST." }, 405);
    if (
      request.headers.get("origin") !==
        (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      return reply({ message: "Open your workspace directly." }, 403);
    if (
      request.headers.get("content-type")?.split(";")[0]?.trim() !==
      "application/json"
    )
      return reply({ message: "Send JSON." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing request details." }, 400);
    let size = 0;
    const parts: Uint8Array[] = [];
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > DESIGN_REQUEST_BYTES)
          return reply(
            {
              message:
                "Request exceeds the 1,250,000-byte technical limit. Your draft is preserved; shorten it or attach a supporting document.",
            },
            413,
          );
        parts.push(part.value);
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
    const raw: unknown = JSON.parse(await new Blob(parts as BlobPart[]).text());
    if (
      (typeof raw !== "object" ||
        raw === null ||
        Reflect.get(raw, "action") !== "request") &&
      size > 24000
    )
      return reply(
        {
          message:
            "These action details exceed the 24,000-byte technical limit. Your draft is preserved.",
        },
        413,
      );
    const parsed = designAction.parse(raw);
    const { action, organization, requestKey, ...body } = parsed;
    if (founder && !organization)
      return reply(
        { message: "Choose the client organisation for this action." },
        400,
      );
    const { data, error } = await client.rpc("design_action", {
      p_action: action,
      p_org: organization ?? null,
      p_body: body,
      p_request_key: requestKey,
      p_founder: founder,
    });
    if (error) throw error;
    const result = z.object({ status: z.string() }).passthrough().parse(data);
    if (result.status === "saved") return reply(result);
    const messages: Record<string, string> = {
      denied: "You do not have permission for this design action.",
      missing: "This design request or shared file is unavailable.",
      stale:
        "This request changed. Your draft is preserved. Refresh and review the current version.",
      conflict:
        "The retry details changed. Review the latest request before continuing.",
      transition: "This action is unavailable at the current stage.",
      payment:
        "The design invoice needs independent payment approval before work can begin.",
      allowance:
        "The included revision rounds are used. Ask the studio for a revised scope and quote before requesting more work.",
      limited: "Too many requests. Wait a minute and retry.",
    };
    return reply(
      { message: messages[result.status] ?? "Check the design details." },
      result.status === "denied"
        ? 403
        : result.status === "missing"
          ? 404
          : result.status === "limited"
            ? 429
            : [
                  "stale",
                  "conflict",
                  "transition",
                  "payment",
                  "allowance",
                ].includes(result.status)
              ? 409
              : 400,
    );
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return Response.json(
      {
        message: invalid
          ? "Check the design details and confirmations."
          : "Design services are unavailable. Please retry after the database setup is verified.",
      },
      { status: invalid ? 400 : 503, headers: fallback },
    );
  }
}
