export type DbInput = {
  p_actor: string;
  p_request_key: string;
  p_kind: "brief" | "booking";
  p_payload: object;
  p_contact: string;
  p_network: string | null;
};

export async function storeIntake(input: DbInput): Promise<unknown> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SECRET_KEY"];
  if (!url || !key || new URL(url).protocol !== "https:") throw new Error("Intake database is not configured");
  const headers = new Headers({ apikey: key, "Content-Type": "application/json" });
  if (key.startsWith("eyJ")) headers.set("Authorization", `Bearer ${key}`);
  const response = await fetch(new URL("/rest/v1/rpc/northfield_submit_verified_intake", url), {
    method: "POST", headers, body: JSON.stringify(input), redirect: "error", signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Intake database responded with ${response.status}`);
  return response.json();
}
