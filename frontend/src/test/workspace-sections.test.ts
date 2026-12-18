import { expect, it } from "vitest";
import { Route as space } from "../routes/space";
import { Route as consoleRoute } from "../routes/console";
import { Route as spaceAlias } from "../routes/space_.$section";
import { Route as consoleAlias } from "../routes/console_.$section";

type Search = (input: Record<string, unknown>) => { tab?: string };
const clientSearch = space.options.validateSearch as Search;
const founderSearch = consoleRoute.options.validateSearch as Search;

const retired = [
  ["websites", "overview", "audit"],
  ["files", "projects", "projects"],
  ["communications", "projects", "notifications"],
  ["analytics", "overview", "audit"],
] as const;
it.each(retired)("retired %s pages resolve to retained workflows in both workspaces", (section, client, founder) => {
  expect(clientSearch({ tab: section }).tab).toBe(client);
  expect(founderSearch({ tab: section }).tab).toBe(founder);
  expect(clientSearch({ tab: section }).tab).not.toBe(section);
  expect(founderSearch({ tab: section }).tab).not.toBe(section);
});

it.each(["overview", "projects", "design", "meetings", "notifications", "billing", "support", "orders"])("retains %s and rejects unknown navigation", tab => {
  expect(clientSearch({ tab }).tab).toBe(tab);
  expect(founderSearch({ tab }).tab).toBe(tab);
  expect(clientSearch({ tab: "arbitrary" }).tab).toBeUndefined();
  expect(founderSearch({ tab: "arbitrary" }).tab).toBeUndefined();
});

it("keeps checkout handoffs and notification context while retiring files", () => {
  const invoice = "22222222-2222-4222-8222-222222222222";
  expect(clientSearch({tab:"orders",action:"cart"})).toMatchObject({tab:"orders",action:"cart"});
  expect(clientSearch({tab:"files",notice:invoice})).toMatchObject({tab:"projects",notice:invoice});
});

it.each(retired)("legacy path %s cannot mount a removed page", (section, client, founderTarget) => {
  for (const [route, founder] of [[spaceAlias, false], [consoleAlias, true]] as const) {
    let result: unknown;
    try { (route.options.beforeLoad as unknown as (ctx: {params:{section:string}}) => unknown)({params:{section}}); }
    catch (error) { result = error; }
    expect(result).toMatchObject({options:{to:founder ? "/console" : "/space",search:{tab:founder ? founderTarget : client}}});
  }
});
