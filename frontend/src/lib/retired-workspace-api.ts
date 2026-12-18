export function retiredWorkspaceApi(path: string): Response | undefined {
  if (!["/api/websites", "/api/site-metrics"].includes(path)) return undefined;
  return Response.json({ message: "This workspace feature has been removed." }, { status: 410, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
}
