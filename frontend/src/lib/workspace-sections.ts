// Old links resolve to retained workflows; removed pages are never mounted.
export const retiredWorkspaceSections = ["websites", "files", "communications", "analytics"] as const;
export function workspaceSection(section: unknown, founder = false): string | undefined {
  if (typeof section !== "string") return undefined;
  if (section === "files") return "projects";
  if (section === "communications" || (founder && section === "email")) return founder ? "notifications" : "projects";
  if (section === "websites" || section === "analytics") return founder ? "audit" : "overview";
  return section;
}
