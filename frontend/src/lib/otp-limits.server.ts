import { createHmac } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import type { PGlite } from "@electric-sql/pglite";

let database: Promise<PGlite> | undefined;
export class OtpLimitError extends Error {}
async function open() {
  const path = resolve(process.env["NORTHFIELD_OTP_DATA_DIR"] || ".northfield/otp-limits");
  await mkdir(path, { recursive: true });
  const { PGlite } = createRequire(resolve("package.json"))("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  const db = new PGlite(path);
  await db.exec("create table if not exists otp_limits (id text primary key, attempts integer not null, expires bigint not null)");
  return db;
}
// Persistent limits for this local, single-server integration. Store only keyed hashes.
export async function consumeOtpLimit(email: string, action: "send" | "verify", key: string) {
  database ??= open().catch((error: unknown) => { database = undefined; throw error; });
  const db = await database;
  const now = Date.now();
  const hash = (value: string) => createHmac("sha256", key).update(value).digest("hex");
  const limits = [{ id: hash(action + ":" + email.trim().toLowerCase()), max: action === "send" ? 3 : 8 }];
  if (action === "send") limits.push({ id: hash("global-send"), max: 20 });
  const allowed = await db.transaction(async tx => {
    await tx.query("delete from otp_limits where expires <= $1", [now]);
    for (const limit of limits) {
      const result = await tx.query<{ attempts: number }>("insert into otp_limits values ($1,1,$2) on conflict(id) do update set attempts=otp_limits.attempts+1 returning attempts", [limit.id, now + 600_000]);
      if (result.rows[0]!.attempts > limit.max) return false;
    }
    return true;
  });
  if (!allowed) throw new OtpLimitError("Too many attempts. Wait 10 minutes before trying again.");
}
