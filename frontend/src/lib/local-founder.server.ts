import type { SupabaseClient } from "@supabase/supabase-js";
const loopback = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
export function localFounderMfaBypass(request: Request) {
  if (process.env["NORTHFIELD_LOCAL_MFA_SKIP"] !== "1" || process.env["NORTHFIELD_RUNTIME"] !== "local" || Reflect.get(process.env, "NODE_ENV") !== "development" || !loopback.has(process.env["HOST"] ?? "")) return false;
  if (["forwarded", "x-forwarded-for", "x-forwarded-host", "x-forwarded-proto"].some(name => request.headers.has(name))) return false;
  try { const url = new URL(request.url), origin = new URL(process.env["NORTHFIELD_APP_ORIGIN"] ?? ""); return loopback.has(url.hostname) && loopback.has(origin.hostname) && url.origin === origin.origin; } catch { return false; }
}
export function founderClient(request: Request, user: { id: string; founder: boolean; localMfaBypass?: boolean }, client: SupabaseClient): { rpc: (name: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }> } {
  const allowed = new Set(["founder_workspace", "founder_action", "founder_intake", "billing_read", "billing_action", "project_files", "notification_console", "notification_inbox", "founder_activity", "billing_documents", "meeting_workspace", "meeting_action", "subscription_workspace", "subscription_action", "website_workspace", "website_action", "lead_workspace", "lead_action", "design_workspace", "design_action", "studio_workspace", "studio_action"]);
  return { rpc: async (name: string, args: Record<string, unknown> = {}) => {
    if (!user.founder || !user.localMfaBypass || !localFounderMfaBypass(request)) return await client.rpc(name, args);
    if (!allowed.has(name)) throw new Error("Unsupported local studio operation");
    const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SECRET_KEY"];
    if (!url || !key || new URL(url).protocol !== "https:") throw new Error("Local studio connection is unavailable");
    const headers = new Headers({ apikey: key, "Content-Type": "application/json" });
    if (key.startsWith("eyJ")) headers.set("Authorization", "Bearer " + key);
    const response = await fetch(new URL("/rest/v1/rpc/service_local_founder", url), { method: "POST", headers, redirect: "error", signal: AbortSignal.timeout(10000), body: JSON.stringify({ p_actor: user.id, p_operation: name, p_args: args }) });
    if (!response.ok) return { data: null, error: new Error("Local studio operation failed") };
    return { data: await response.json(), error: null };
  } };
}
