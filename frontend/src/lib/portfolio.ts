import { createServerFn } from "@tanstack/react-start";
import type { PublicCaseStudy } from "./studio-contract";
import { projectPreviews } from "./project-previews";
export const getPublishedPortfolio = createServerFn({ method: "GET" }).handler(
  async () => {
    const { publicPortfolio } = await import("./studio.server");
    return publicPortfolio();
  },
);
export const getPublishedMarket = createServerFn({ method: "GET" }).handler(
  async () => {
    const { publicMarket } = await import("./studio.server");
    return publicMarket();
  },
);
export const getPublishedPlans = createServerFn({method:"GET"}).handler(async()=>{const {publicPlans}=await import("./plans.server");return publicPlans();});
export function portfolioPreview(project: PublicCaseStudy) {
  return project.cover_url
    ? {
        title: project.title,
        shape: "rounded",
        scenes: [
          {
            src: project.cover_url,
            alt: project.title + " · " + project.label,
          },
        ],
      }
    : (projectPreviews[project.slug] ?? {
        title: project.title,
        shape: "rounded",
        scenes: [{ src: "/media/kit/web.webp", alt: project.title }],
      });
}
