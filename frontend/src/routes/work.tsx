import { createFileRoute } from "@tanstack/react-router";
import { EmptyState, pageMeta } from "@/components/site/Content";
import { PageIntro } from "@/components/site/PageIntro";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import ReadingMorphCard from "@/components/ui/reading-morph-card";
import { projectPreviews } from "@/lib/project-previews";
import { useDemoData } from "@/lib/demo-session";
import { listCaseStudies } from "@/lib/mock/adapter";

const filters = [{ value: "all", label: "All work" }, { value: "web", label: "Web experiences" }, { value: "design", label: "Graphic design" }] as const;
type Discipline = "web" | "design";


export const Route = createFileRoute("/work")({
  validateSearch: ({ discipline }): { discipline?: Discipline | undefined } => ({
    discipline: discipline === "web" || discipline === "design" ? discipline : undefined,
  }),
  head: () => pageMeta("Selected work", "Website concepts, café menus, catalogues and graphic design from Northfield Studio."),
  component: Work,
});

function Work() {
  const selected = Route.useSearch().discipline;
  const navigate = Route.useNavigate();
  const { hiddenProjects } = useDemoData();
  const projects = listCaseStudies(selected && (selected === "web" ? "Web" : "Design")).filter((project) => !hiddenProjects.includes(project.slug));
  const ordered = [...projects].sort((a, b) => Number(b.slug === "monsoon-sound-festival-posters") - Number(a.slug === "monsoon-sound-festival-posters"));
  return (
    <>
      <PageIntro eyebrow="Portfolio" title={<><HeadingReveal text="Explore our " /><span className="kit-highlight"><HeadingReveal text="work." accent delay={.2} /></span></>}>Website and design concepts for cafés, retailers and organisers.</PageIntro>
      <section className="container-x section-space" aria-label="Portfolio results">
        <div className="mb-6 flex flex-wrap gap-2" aria-label="Filter work">
          {filters.map(({ value, label }) => (
            <button key={value} type="button" className="filter-button" aria-pressed={(selected ?? "all") === value}
              onClick={() => void navigate({ search: { discipline: value === "all" ? undefined : value }, replace: true })}>{label}</button>
          ))}
        </div>
        <p aria-live="polite" className="mb-5 text-sm text-muted-foreground">{projects.length} {projects.length === 1 ? "project" : "projects"}</p>
        <div className="work-morph-collection">
          {ordered.map((project) => {
            const preview = projectPreviews[project.slug]!;
            return <article key={project.slug} className="morph-project-feature" data-work-shape={preview.shape}>
              <div className="morph-project-context">
                <p className="eyebrow mb-4">{project.discipline} · Concept work</p>
                <h2 className="display-md">{preview.title}</h2>
                <ul className="mt-5 flex flex-wrap gap-2" aria-label={preview.title + " scope"}>
                  {project.scope.slice(0,3).map((item) => <li key={item}>{item}</li>)}
                </ul>
                <p className="morph-preview-hint mt-5 text-sm font-medium">
                  <span className="morph-preview-touch">Tap the artwork to preview.</span>
                  <span className="morph-preview-hover">Hover over the artwork to preview.</span>
                </p>
              </div>
              <ReadingMorphCard title={preview.title} author={project.sector + " · Concept work"}
                synopsis={project.summary} scenes={preview.scenes}
                stats={[{value:project.discipline,label:"Discipline"},{value:project.sector,label:"Sector"}]}
                onResume={() => void navigate({to:"/work/$slug",params:{slug:project.slug}})} />
            </article>;
          })}
        </div>
        {!projects.length && <EmptyState title="No published projects">Try a different discipline.</EmptyState>}
      </section>
    </>
  );
}
