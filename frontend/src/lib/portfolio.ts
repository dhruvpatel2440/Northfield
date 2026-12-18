import { canvaScenes } from "./canva-portfolio";
import { createServerFn } from "@tanstack/react-start";
import type { PublicCaseStudy } from "./studio-contract";
import { projectPreviews } from "./project-previews";
export const getPublishedPortfolio = createServerFn({ method: "GET" }).handler(
  async () => {
    const { publicPortfolio } = await import("./studio.server");
    const { selectedWork } = await import("./selected-work");
    return selectedWork(await publicPortfolio());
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
  const scenes = canvaScenes[project.slug];
  if (scenes && scenes[0]?.src === project.cover_url) return { title: project.title, shape: "rounded", scenes };
  return project.cover_url
    ? {
        title: project.title,
        shape: project.liveUrl ? "wide" : "rounded",
        scenes: [
          {
            src: project.cover_url,
            alt: project.title + " · " + project.label,
          },
        ],
      }
    : (projectPreviews[project.slug] ?? {
        title: project.title,
        shape: project.liveUrl ? "wide" : "rounded",
        scenes: [{ src: "/media/kit/web.webp", alt: project.title }],
      });
}
