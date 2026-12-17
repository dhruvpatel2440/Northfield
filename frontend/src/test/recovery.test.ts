// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { recoveryCookie, recoveryNonce } from "../lib/recovery.server";

afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
it("binds expiring recovery authorization to the verified user and rejects forged grants", () => {
  vi.stubEnv("NORTHFIELD_OTP_SECRET", "synthetic-secret-".repeat(4));
  const request = new Request("https://studio.test/api/auth/callback");
  const headers = new Headers();
  recoveryCookie(request, headers, "client-a");
  const cookie = headers.get("set-cookie")!.split(";")[0]!;
  const recovered = new Request("https://studio.test/api/auth/password", { headers: { cookie } });
  expect(recoveryNonce(recovered, "client-a")).toMatch(/^[0-9a-f-]{36}$/);
  expect(recoveryNonce(recovered, "client-b")).toBeNull();
  expect(recoveryNonce(new Request(recovered, { headers: { cookie: cookie + "forged" } }), "client-a")).toBeNull();
  vi.useFakeTimers();
  vi.setSystemTime(Date.now() + 601000);
  expect(recoveryNonce(recovered, "client-a")).toBeNull();
  expect(headers.get("set-cookie")).toContain("HttpOnly");
  expect(headers.get("set-cookie")).toContain("Secure");
});
