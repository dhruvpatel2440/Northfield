import { access } from "node:fs/promises";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const directory = resolve(process.env.NORTHFIELD_LOCAL_DATA_DIR || ".northfield/postgres");
await access(directory);
const db = new PGlite(directory);
try {
  const requests = await db.query(`
    select id, kind, status, created_at, payload
    from northfield_private.intake_requests
    order by created_at desc
    limit 50
  `);
  console.log(JSON.stringify(requests.rows, null, 2));
} finally {
  await db.close();
}
