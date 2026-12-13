import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

process.env.HOST ??= "127.0.0.1";
process.env.PORT ??= "4173";
if (process.env.NORTHFIELD_LOCAL_MFA_SKIP === "1") {
  if (!["127.0.0.1", "localhost", "::1"].includes(process.env.HOST) || process.env.NODE_ENV === "production") throw new Error("Local MFA skip cannot run on a public host or production runtime.");
  process.env.NODE_ENV = "development";
  process.env.NORTHFIELD_RUNTIME = "local";
}
if (!process.env.SUPABASE_URL && ["127.0.0.1", "localhost", "::1"].includes(process.env.HOST)) {
  process.env.NORTHFIELD_LOCAL_INTAKE ??= "1";
}
