/** Only fixed endpoint/outcome metadata crosses this server-only boundary. */
export type AuthActivity = { action: string; result: "accepted" | "rejected" | "error"; actor: string | null; correlation: string };
export async function recordAuthActivity(event: AuthActivity, transport: typeof fetch = fetch): Promise<"saved" | "unavailable"> {
  try {
    const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_SECRET_KEY"];
    if (!url || !key || new URL(url).protocol !== "https:") return "unavailable";
    const headers = new Headers({ apikey: key, "Content-Type": "application/json" });
    if (key.startsWith("eyJ")) headers.set("Authorization", "Bearer " + key);
    const response = await transport(new URL("/rest/v1/rpc/record_auth_activity", url), { method: "POST", headers, redirect: "error", signal: AbortSignal.timeout(1500), body: JSON.stringify({ p_id: event.correlation, p_action: event.action, p_result: event.result, p_actor: event.result === "accepted" ? event.actor : null }) });
    return response.ok && (await response.json()).status === "saved" ? "saved" : "unavailable";
  } catch { return "unavailable"; }
}
