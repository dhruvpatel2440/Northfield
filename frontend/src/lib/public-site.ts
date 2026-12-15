import { createServerFn } from "@tanstack/react-start";
export const getPublicSiteConfiguration = createServerFn({
  method: "GET",
}).handler(async () => {
  const { publicSiteConfiguration } = await import("./public-site.server");
  return publicSiteConfiguration();
});
