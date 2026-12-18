// @vitest-environment node
import { expect, it } from "vitest";
import { retiredWorkspaceApi } from "../lib/retired-workspace-api";
it.each(["/api/websites", "/api/site-metrics"])("retires %s without touching a database", async path => {
 const response = retiredWorkspaceApi(path)!;
 expect(response.status).toBe(410);
 expect(response.headers.get("Cache-Control")).toBe("private, no-store");
 expect(await response.json()).toEqual({message:"This workspace feature has been removed."});
});
it.each(["/api/project-files", "/api/design", "/api/inbox", "/api/billing", "/api/studio"])("keeps the remaining module %s", path => {
 expect(retiredWorkspaceApi(path)).toBeUndefined();
});
