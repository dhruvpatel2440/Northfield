import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { founderClient } from "./local-founder.server";
import { activityId, activityOptions, activityPage, activityQuery, activityTarget } from "./activity-contract";
export async function handleActivity(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const context = authContext(request), user = await identity(context);
    const reply = (body: object, status = 200) => Response.json(body, { status, headers: context.headers });
    if (!user) return reply({ message: "Please sign in again." }, 401);
    if (!user.founder || (!user.mfa && !user.localMfaBypass)) return reply({ message: "Founder access and authenticator verification are required." }, 403);
    if (request.method !== "GET") return reply({ message: "Activity is read-only. Use GET." }, 405);
    const entries = [...new URL(request.url).searchParams];
    if (entries.some(([key], index) => entries.findIndex(([name]) => name === key) !== index)) throw new SyntaxError();
    const { id, options, ...filters } = Object.fromEntries(entries); let action = "list", body: object;
    if (id !== undefined) { if (options !== undefined) throw new SyntaxError(); z.strictObject({}).parse(filters); body = { id: activityId.parse(id) }; action = "resolve"; }
    else if (options !== undefined) { if (options !== "1") throw new SyntaxError(); z.strictObject({}).parse(filters); body = {}; action = "options"; }
    else body = activityQuery.parse(filters);
    const { data, error } = await founderClient(request, user, context.client).rpc("founder_activity", { p_action: action, p_body: body });
    if (error) throw error;
    const result = z.object({ status: z.string() }).passthrough().parse(data);
    if (result.status === "denied") return reply({ message: "Activity access denied." }, 403);
    if (result.status === "unavailable") return reply({ message: "This source event is unavailable." }, 410);
    if (result.status === "invalid") return reply({ message: "Check activity filters and page details." }, 400);
    if (action === "list") return reply(activityPage.parse(result));
    if (action === "options") return reply(activityOptions.parse(result));
    return reply({ status: "ok", target: activityTarget.parse(result["target"]) });
  } catch (error) {
    const invalid = error instanceof z.ZodError || error instanceof SyntaxError;
    return Response.json({ message: invalid ? "Check activity filters and page details." : "Studio activity is temporarily unavailable. Please retry." }, { status: invalid ? 400 : 503, headers: fallback });
  }
}
