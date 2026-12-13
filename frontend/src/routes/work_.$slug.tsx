import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { EmptyState, pageMeta } from "@/components/site/Content";
import { ProjectGallery } from "@/components/site/ProjectGallery";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import { projectPreviews } from "@/lib/project-previews";
import { ConceptTag } from "@/components/site/DemoNote";
import { useDemoData } from "@/lib/demo-session";
import { getCaseStudy } from "@/lib/mock/adapter";

export const Route = createFileRoute("/work_/$slug")({
  loader: ({ params }) => {
    const project = getCaseStudy(params.slug);
    if (!project) throw notFound();
    return project;
  },
  head: ({ loaderData }) => loaderData ? pageMeta(loaderData.title, loaderData.summary, loaderData.motif === "menu" ? { image: "/media/ember-and-oat.webp" } : undefined) : {},
  component: CaseStudy,
});

function CaseStudy() {
  const project = Route.useLoaderData();
  const { hiddenProjects } = useDemoData();
  return (
    <>
      <article className="container-x section-space case-study">
        <Link to="/work" search={{}} className="inline-link mb-6"><ArrowLeft size={17} aria-hidden /> All work</Link>
        {hiddenProjects.includes(project.slug) ? <EmptyState title="Project is hidden">This case study is hidden in this browser’s demo catalog.</EmptyState> : (
          <>
            <header className="case-study-intro">
              <div>
                <div className="flex flex-wrap items-center gap-3 pb-4"><ConceptTag /><p className="eyebrow">{project.discipline} · {project.sector}</p></div>
                <h1 className="display-lg kit-heading text-balance"><HeadingReveal key={project.slug} text={project.title} /></h1>
                <p className="mt-5 max-w-xl text-lg text-muted-foreground">{project.summary}</p>
              </div>
              <dl className="case-study-facts">
                <div><dt>Discipline</dt><dd>{project.discipline}</dd></div>
                <div><dt>Sector</dt><dd>{project.sector}</dd></div>
                <div><dt>Project type</dt><dd>Concept exploration</dd></div>
              </dl>
            </header>
            <ProjectGallery title={projectPreviews[project.slug]!.title} scenes={projectPreviews[project.slug]!.scenes} />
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
