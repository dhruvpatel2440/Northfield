import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import migration from "../../supabase/migrations/20261212000100_public_intake.sql?raw";

export type DbInput = {
  p_request_key: string;
  p_kind: "brief" | "booking";
  p_payload: object;
  p_contact: string;
  p_network: string | null;
};

let localPromise: Promise<PGlite> | undefined;

async function openLocal() {
  const path = resolve(process.env["NORTHFIELD_LOCAL_DATA_DIR"] || ".northfield/postgres");
  await mkdir(path, { recursive: true });
  // Resolve the installed package so its PostgreSQL data and WASM stay beside the loader.
  const { PGlite } = createRequire(resolve("package.json"))("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  const db = new PGlite(path);
  try {
    await db.transaction(async (tx) => {
      await tx.exec("create schema if not exists northfield_local; create table if not exists northfield_local.migrations (version text primary key)");
      const applied = await tx.query("select version from northfield_local.migrations where version = $1", ["20261212000100"]);
      if (applied.rows.length) return;
      await tx.exec("create role anon nologin; create role authenticated nologin; create role service_role nologin");
      await tx.exec(migration);
      await tx.query("insert into northfield_local.migrations (version) values ($1)", ["20261212000100"]);
    });
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

export async function storeIntake(input: DbInput, local: boolean): Promise<unknown> {
  if (local) {
    localPromise ??= openLocal().catch((error: unknown) => { localPromise = undefined; throw error; });
    const db = await localPromise;
    const result = await db.query<{ result: unknown }>(
      "select public.northfield_submit_intake($1, $2, $3::jsonb, $4, $5) as result",
      [input.p_request_key, input.p_kind, JSON.stringify(input.p_payload), input.p_contact, input.p_network],
    );
    return result.rows[0]?.result;
  }

  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SECRET_KEY"];
  if (!url || !key || new URL(url).protocol !== "https:") throw new Error("Intake database is not configured");
  const headers = new Headers({ apikey: key, "Content-Type": "application/json" });
  if (key.startsWith("eyJ")) headers.set("Authorization", `Bearer ${key}`);
  const response = await fetch(new URL("/rest/v1/rpc/northfield_submit_intake", url), {
    method: "POST", headers, body: JSON.stringify(input), redirect: "error", signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Intake database responded with ${response.status}`);
  return response.json();
}
