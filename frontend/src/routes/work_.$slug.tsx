import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { pageMeta } from "@/components/site/Content";
import { ProjectGallery } from "@/components/site/ProjectGallery";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { getPublishedPortfolio, portfolioPreview } from "@/lib/portfolio";

export const Route = createFileRoute("/work_/$slug")({
  staleTime: 0,
  loader: async ({ params }) => {
    const project = (await getPublishedPortfolio()).find(item => item.slug === params.slug);
    if (!project) throw notFound();
    return project;
  },
  head: ({ loaderData }) => loaderData ? pageMeta(loaderData.title, loaderData.summary, loaderData.cover_url ? { image: loaderData.cover_url } : loaderData.motif === "menu" ? { image: "/media/ember-and-oat.webp" } : undefined) : {},
  component: CaseStudy,
});

function CaseStudy() {
  const project = Route.useLoaderData();
  return (
    <>
      <article className="container-x section-space case-study">
        <Link to="/work" search={{}} className="inline-link mb-6"><ArrowLeft size={17} aria-hidden /> All work</Link>
        {(
          <>
            <header className="case-study-intro">
              <div>
                <div className="flex flex-wrap items-center gap-3 pb-4"><span className="eyebrow">{project.label}</span><p className="eyebrow">{project.discipline} · {project.sector}</p></div>
                <h1 className="display-lg kit-heading text-balance"><HeadingReveal key={project.slug} text={project.title} /></h1>
                <p className="mt-5 max-w-xl text-lg text-muted-foreground">{project.summary}</p>
                {project.liveUrl && <a className="inline-link mt-5" href={project.liveUrl} target="_blank" rel="noopener noreferrer">Visit website ↗</a>}
              </div>
              <dl className="case-study-facts">
                <div><dt>Discipline</dt><dd>{project.discipline}</dd></div>
                <div><dt>Sector</dt><dd>{project.sector}</dd></div>
                <div><dt>Project type</dt><dd>{project.label}</dd></div>
              </dl>
            </header>
            <ProjectGallery title={portfolioPreview(project).title} scenes={portfolioPreview(project).scenes} />
            <div className="case-study-story mt-10 grid gap-8 md:grid-cols-[1fr_2fr]">
              <aside className="case-study-scope"><h2 className="font-display text-xl font-medium">Project scope</h2>
                <ul className="mt-3 space-y-2 text-muted-foreground">{project.scope.map((item) => <li key={item}>{item}</li>)}</ul>
              </aside>
              <div className="space-y-7">
                <section><h2 className="display-md">The challenge</h2><p className="mt-3 text-muted-foreground">{project.challenge}</p></section>
                <section><h2 className="display-md">The approach</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-muted-foreground">{project.approach.map((item) => <li key={item}>{item}</li>)}</ul></section>
                <section><h2 className="display-md">What it demonstrates</h2><p className="mt-3 text-muted-foreground">{project.outcome}</p></section>
              </div>
            </div>
          </>
        )}
      </article>
    </>
  );
}
