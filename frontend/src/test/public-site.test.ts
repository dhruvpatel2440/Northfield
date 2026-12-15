// @vitest-environment node
import { afterEach, expect, test, vi } from "vitest";
vi.mock("../lib/studio.server", () => ({
  publicPortfolio: async () => [{ slug: "published-case" }],
  publicMarket: async () => [{ slug: "published-pack" }],
}));
import {
  discoveryResponse,
  publicSiteConfiguration,
  secureResponse,
} from "../lib/public-site.server";
afterEach(() => vi.unstubAllEnvs());
test("indexing stays disabled locally, in staging and without an explicit production launch flag", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NORTHFIELD_PUBLIC_INDEXING", "1");
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "http://127.0.0.1:4173");
  expect(publicSiteConfiguration().indexable).toBe(false);
  expect(await (await discoveryResponse("/robots.txt")).text()).toContain(
    "Disallow: /",
  );
  expect((await discoveryResponse("/sitemap.xml")).status).toBe(404);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  vi.stubEnv("NORTHFIELD_PUBLIC_INDEXING", "0");
  expect(publicSiteConfiguration().indexable).toBe(false);
});
test("production sitemap contains public published routes only and keeps account and transaction routes excluded", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NORTHFIELD_PUBLIC_INDEXING", "1");
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  expect(publicSiteConfiguration().indexable).toBe(true);
  const xml = await (await discoveryResponse("/sitemap.xml")).text();
  expect(xml).toContain("https://northfield.test/work/published-case");
  expect(xml).toContain("https://northfield.test/market/published-pack");
  for (const path of ["/console", "/space", "/checkout", "/login"])
    expect(xml).not.toContain(path);
});
test("response hardening retains auth cookies, private cache headers and download sandbox protections", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NORTHFIELD_PUBLIC_INDEXING", "1");
  vi.stubEnv("NORTHFIELD_APP_ORIGIN", "https://northfield.test");
  const original = new Response("private file", {
    headers: {
      "Set-Cookie": "session=synthetic; HttpOnly; Secure",
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "Cache-Control": "private, no-store",
      "Content-Disposition": "attachment",
    },
  });
  const result = secureResponse(
    new Request("https://northfield.test/api/project-files"),
    original,
  );
  expect(result.headers.get("set-cookie")).toContain("HttpOnly");
  expect(result.headers.get("cache-control")).toBe("private, no-store");
  expect(result.headers.get("content-security-policy")).toContain("sandbox");
  expect(result.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  expect(result.headers.get("x-frame-options")).toBe("DENY");
  expect(result.headers.get("strict-transport-security")).toContain("max-age=");
});
