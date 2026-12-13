// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { localFounderMfaBypass } from "../lib/local-founder.server";
beforeEach(() => { for (const [key, value] of Object.entries({ NODE_ENV: "development", HOST: "127.0.0.1", NORTHFIELD_RUNTIME: "local", NORTHFIELD_LOCAL_MFA_SKIP: "1", NORTHFIELD_APP_ORIGIN: "http://127.0.0.1:4173" })) vi.stubEnv(key, value); });
afterEach(() => vi.unstubAllEnvs());
const request = () => new Request("http://127.0.0.1:4173/api/founder");
it("requires all explicit local settings", () => {
  expect(localFounderMfaBypass(request())).toBe(true);
  vi.stubEnv("NORTHFIELD_LOCAL_MFA_SKIP", "0"); expect(localFounderMfaBypass(request())).toBe(false);
});
it("fails closed in production even when the local flag remains enabled", () => {
  vi.stubEnv("NODE_ENV", "production"); expect(localFounderMfaBypass(request())).toBe(false);
});
it("rejects public hosts, public origins and proxy headers", () => {
  expect(localFounderMfaBypass(new Request("https://northfield.example/api/founder"))).toBe(false);
  expect(localFounderMfaBypass(new Request(request(), { headers: { "x-forwarded-for": "203.0.113.1" } }))).toBe(false);
  vi.stubEnv("HOST", "0.0.0.0"); expect(localFounderMfaBypass(request())).toBe(false);
});
