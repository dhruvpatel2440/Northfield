import { z } from "zod";
import { authContext, identity } from "./auth.server";
import { spaceAction } from "./space-contract";
import { requireCareCapability } from "./plans.server";

export async function handleSpace(request: Request) {
  const fallback = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  try {
    const context = authContext(request);
    const { client, headers } = context;
    const reply = (body: object, status = 200) => Response.json(body, { status, headers });
    const user = await identity(context);
    if (!user) return reply({ message: "Please sign in again." }, 401);
    const url = new URL(request.url);
    if (request.method === "GET") {
      const resolved = await client.rpc("account_workspace");
      if (resolved.error) throw resolved.error;
      const orgs = await client.from("organizations").select("id,name").order("name");
      if (orgs.error) throw orgs.error;
      const currentUser = await identity(context);
      if (!currentUser || currentUser.id !== user.id) return reply({ message: "Please sign in again." }, 401);
      const organizations = orgs.data.filter(org => org.id === resolved.data?.organization).map(org => ({ ...org, role: currentUser.memberships.find(m => m.organization_id === org.id)?.role }));
      const requested = url.searchParams.get("organization");
      if (requested && (!z.uuid().safeParse(requested).success || requested !== resolved.data?.organization)) return reply({ message: "Workspace unavailable." }, 404);
      const primary = resolved.data?.status === "ready" ? resolved.data.organization : null;
      const organization = primary;
      if (organization && !organizations.some(org => org.id === organization)) return reply({ message: "Refresh access after workspace setup." }, 409);
      const response: Record<string, unknown> = { accountId: user.id, email: user.email, businessName: user.profile.business_name, organizations, organization, onboarding: resolved.data?.status };
      const projections = {
        projects: ["space_projects", "id,title,scope,revision,status,due_date,preview_url", "created_at"],
        milestones: ["space_milestones", "id,project_id,title,due_date,completed", "position"],
        updates: ["space_updates", "id,project_id,body,revision,created_at", "created_at"],
        websites: ["space_websites", "id,title,live_url,preview_url,domain_status,hosting_status,renewal_date", "title"],
        feedback: ["space_feedback", "id,project_id,revision,body,created_at", "created_at"],
        approvals: ["space_approvals", "id,project_id,revision,created_at", "created_at"],
        tickets: ["space_tickets", "id,title,body,status,created_at,care_capability", "created_at"],
        comments: ["space_ticket_comments", "id,ticket_id,body,created_at", "created_at"],
      } as const;
      await Promise.all(Object.entries(projections).map(async ([key, [table, columns, sort]]) => {
        if (!organization) { response[key] = []; return; }
        const result = await client.from(table).select(columns).eq("organization_id", organization).order(sort, { ascending: sort !== "created_at" }).limit(100);
        if (result.error) throw result.error;
        response[key] = result.data;
      }));
      if (organization && organizations.some(org => org.id === organization && org.role === "owner")) {
        const [billing, care] = await Promise.all([
          client.rpc("billing_read", { p_founder: false, p_org: organization, p_invoice: null }),
          client.rpc("subscription_workspace", { p_founder: false, p_org: organization }),
        ]);
        response["summary"] = {
          payableInvoices: !billing.error && billing.data?.status === "ok" ? billing.data.invoices.filter((invoice: { status: string }) => ["pending", "rejected", "submitted"].includes(invoice.status)).length : null,
          plans: !care.error && care.data?.status === "ok" ? care.data.rows.map((plan: { plan_name: string; status: string; period_end: string | null }) => ({ name: plan.plan_name, status: plan.status, paidThrough: plan.period_end })) : null,
        };
      }
      return reply(response);
    }
    if (request.method !== "POST") return reply({ message: "Use GET or POST." }, 405);
    const origin = process.env["NORTHFIELD_APP_ORIGIN"] ?? url.origin;
    if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site") return reply({ message: "Open Client Space directly." }, 403);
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
        if (size > 20_000) return reply({ message: "Details are too long." }, 413);
        chunks.push(part.value);
      }
    } finally { await reader.cancel(); reader.releaseLock(); }
    const value = spaceAction.parse(JSON.parse(await new Blob(chunks as BlobPart[]).text()));
    if(value.action === "care_request" && !await requireCareCapability(client,value.organization,value.capability)) return reply({message:"This new care request requires a current paid capability. Existing support and your records remain accessible."},403);
    const result = await client.rpc("space_action", {
      p_org: value.organization, p_action: value.action, p_record: "record" in value ? value.record : null,
      p_revision: "revision" in value ? value.revision : null, p_request_key: value.requestKey,
      p_body: { ...("body" in value ? { body: value.body } : {}), ...("title" in value ? { title: value.title } : {}), ...("capability" in value ? {capability:value.capability} : {}) },
    });
    if (result.error) throw result.error;
    if (result.data.status === "saved") return reply(result.data);
    if (result.data.status === "subscription_required") return reply({message:"The paid care capability has ended. Your draft is retained; existing support remains available."},403);
    if (result.data.status === "denied") return reply({ message: "This action is unavailable for your account." }, 403);
    if (["stale", "conflict"].includes(result.data.status)) return reply({ message: "This project or request has changed. Refresh before trying again." }, 409);
    return reply({ message: "Check your request details." }, 400);
  } catch (error) {
    return Response.json({ message: error instanceof z.ZodError || error instanceof SyntaxError ? "Check your request details." : "Client Space is temporarily unavailable. Please retry." }, { status: error instanceof z.ZodError || error instanceof SyntaxError ? 400 : 503, headers: fallback });
  }
}
