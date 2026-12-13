import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderAction } from "./founder-contract";
import { founderClient } from "./local-founder.server";

export async function handleFounder(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const context = authContext(request);
    const { client, headers } = context;
    const reply = (body: object, status = 200) => Response.json(body, { status, headers });
    const user = await identity(context);
    if (!user) return reply({ message: "Please sign in again." }, 401);
    if (!user.founder || (!user.mfa && !user.localMfaBypass)) return reply({ message: "Founder access and authenticator verification are required." }, 403);
    const studio = founderClient(request, user, client);
    const url = new URL(request.url);
    if (request.method === "GET") {
      const organization = url.searchParams.get("organization");
      if (organization && !z.uuid().safeParse(organization).success) return reply({ message: "Choose a valid organisation." }, 400);
      const result = await studio.rpc("founder_workspace", { p_org: organization });
      if (result.error) throw result.error;
      const payload = z.object({ status: z.string() }).passthrough().parse(result.data);
      return payload.status === "ok" ? reply(payload) : reply({ message: "Founder access could not be verified." }, 403);
    }
    if (request.method !== "POST") return reply({ message: "Use GET or POST." }, 405);
    if (request.headers.get("origin") !== (process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin) || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open Founder Console directly." }, 403);
    if (request.headers.get("content-type")?.split(";")[0]?.trim() !== "application/json") return reply({ message: "Send JSON." }, 415);
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Missing details." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 24000) return reply({ message: "Details are too long." }, 413);
        chunks.push(part.value);
      }
    } finally { await reader.cancel(); reader.releaseLock(); }
    const { action, requestKey, ...value } = founderAction.parse(JSON.parse(await new Blob(chunks as BlobPart[]).text()));
    const { organization, record, revision, ...body } = value as Record<string, unknown>;
    const result = await studio.rpc("founder_action", { p_action: action, p_request_key: requestKey, p_org: organization ?? null, p_record: record ?? null, p_revision: revision ?? null, p_body: body });
    if (result.error) throw result.error;
    const payload = z.object({ status: z.string() }).passthrough().parse(result.data);
    const status = payload.status;
    if (status === "saved") return reply(payload);
    if (status === "denied") return reply({ message: "Founder verification is required." }, 403);
    if (["stale", "conflict"].includes(status)) return reply({ message: "This record or request changed. Refresh before trying again." }, 409);
    if (status === "missing") return reply({ message: "This record is unavailable in that organisation." }, 404);
    return reply({ message: status === "unverified" ? "The client must register and verify this email before access can be added." : "Check the submitted details." }, 400);
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return Response.json({ message: invalid ? "Check the submitted details." : "Studio data could not be loaded or saved. Please retry. The founder database migration must be installed." }, { status: invalid ? 400 : 503, headers: fallback });
  }
}
