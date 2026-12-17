import { TiltedGridHero } from "@/components/ui/tilted-grid-hero";
import { ServiceModel } from "./ServiceModel";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Pause, Play } from "lucide-react";
import { useState } from "react";
import { ProjectImage, SectionHeading, primaryAction, secondaryAction } from "./Content";
import HoverRevealCards from "@/components/ui/cards";
import { projectPreviews } from "@/lib/project-previews";
import { HeadingReveal } from "@/components/ui/heading-reveal";
import type { PublicCaseStudy } from "@/lib/studio-contract";

const designPrints = [
  "navratri",
  "diwali",
  "follow-us",
  "ganesh-chaturthi",
  "dussehra",
  "gujarati-new-year",
  "janmashtami",
  "independence-day",
].map(name => ({ src: `/media/design-prints/${name}.webp` }));

const serviceCopy = {
  web: {
    label: "Web development", title: "Websites in", accent: "motion.",
    intro: "Help people find your menu, see what you stock, or book a visit from the device they already have.",
    features: [
      ["Websites and launch pages", "Get a clear home for your offer, location and contact details, with a structure you can expand."],
      ["Digital menus", "Publish specials and prices on a link guests can open straight from the table."],
      ["Product catalogues", "Organise your collection and help visitors enquire about the right item."],
      ["Updates and care", "Choose a maintenance schedule for the content edits and checks your site needs."],
    ],
  },
  design: {
    label: "Graphic design", title: "Design that", accent: "moves.",
    intro: "Graphics for cafés, shops, festivals, weddings and student teams. Start with one design or plan a set for the whole campaign.",
    features: [
      ["Café and retail graphics", "Menus, promotional cards, loyalty designs and posts that look like they came from the same business."],
      ["Event and festival design", "Posters, lineups, sponsor layouts and story graphics sized for print and social."],
      ["Wedding and invitation sets", "Invitations, save the dates, schedules and welcome signs with a coordinated visual style."],
      ["Monthly creative packages", "Set formats, quantities and revision rounds in advance so your team knows what arrives each month."],
    ],
  },
};

export function ServicePage({ kind, portfolio }: { kind: "web" | "design"; portfolio: PublicCaseStudy[] }) {
  const service = serviceCopy[kind];
  const projects = portfolio.filter(project => project.discipline === (kind === "web" ? "Web" : "Design"));
  const [reelPaused, setReelPaused] = useState(false);
  const heading = (
    <header>
      <p className="eyebrow mb-5">{service.label}</p>
      <h1 className="display-xl kit-heading">
        <HeadingReveal text={service.title} /><br />
        <span className="kit-highlight"><HeadingReveal text={service.accent} accent delay={.2} /></span>
      </h1>
    </header>
  );
  const details = (
    <div className={kind === "design" ? "design-hero-details" : undefined}>
      <p className="mt-6 max-w-md text-lg text-muted-foreground">{service.intro}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/start" search={{ service: kind }} className={primaryAction}>Request a quote <ArrowRight size={17} aria-hidden /></Link>
        <Link to="/pricing" className={secondaryAction}>See pricing</Link>
      </div>
    </div>
  );

  return (
    <>
      {kind === "design" ? (
        <section className="kit-split container-x section-space design-reel-hero" data-reel-paused={reelPaused}>
          {heading}
          <div className="design-reel-art">
            <TiltedGridHero
              images={designPrints}
              className="design-print-reel"
              speed={5}
              tileHeight={74}
              aspectRatio={0.66}
              gap={9}
              axis={50}
              curve={49}
              fade={10}
              role="img"
              aria-label="Patel Farshan portfolio prints for festival campaigns, Independence Day and social promotion"
            >
              <ServiceModel kind="design" />
            </TiltedGridHero>
            <button
              type="button"
              className="design-reel-toggle"
              aria-label={reelPaused ? "Play portfolio reel" : "Pause portfolio reel"}
              onClick={() => setReelPaused(paused => !paused)}
            >
              {reelPaused ? <Play size={17} aria-hidden /> : <Pause size={17} aria-hidden />}
            </button>
          </div>
          {details}
        </section>
      ) : (
        <section className="kit-split container-x section-space border-b border-rule">
          <div className="min-w-0">
            {heading}
            {details}
          </div>
          <ServiceModel kind="web" />
        </section>
      )}
      <section className="container-x section-space">
        <SectionHeading label={service.label} title="What we can build." />
        <div className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-2">
          {service.features.map(([title, description]) => <article key={title} className="workspace-panel">
            <h3 className="font-display text-2xl font-medium">{title}</h3>
            <p className="mt-3 max-w-md text-muted-foreground">{description}</p>
          </article>)}
        </div>
      </section>
      {projects.length > 0 && <section className="border-t border-rule bg-carbon">
        <div className="container-x section-space">
          <SectionHeading label="Concept portfolio" title="See it in practice." />
          <HoverRevealCards className="mt-8 service-reveal" items={projects.map((project) => ({
            id: project.slug, title: projectPreviews[project.slug]?.title ?? project.title,
            subtitle: `${project.discipline} · ${project.sector} · ${project.label}`,
            href: `/work/${project.slug}`, artwork: <ProjectImage project={project} />,
          }))} />
        </div>
      </section>}
      <section className="container-x section-space">
        <h2 className="display-md">How a project works</h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {[["Send the brief", "Tell us your audience, deliverables and ideal timing."], ["Agree on the scope", "Review a written quote, milestones and included revision rounds."], ["Review the work", "Give feedback on the first draft before final delivery or launch."]].map(([title, description]) => (
            <li className="border-t border-rule pt-4" key={title}><h3 className="font-display text-xl">{title}</h3><p className="mt-2 text-muted-foreground">{description}</p></li>
          ))}
        </ol>
      </section>
    </>
  );
}
