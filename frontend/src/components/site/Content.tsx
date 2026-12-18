import { responsiveImage } from "@/lib/responsive-image";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { ArtCover } from "./ArtCover";
import { formatInr } from "@/lib/mock/adapter";
import type { CaseStudy, Product } from "@/lib/mock/types";

export const primaryAction = "action action-primary";
export const secondaryAction = "action action-secondary";

export function pageMeta(title: string, description: string, options?: { private?: boolean; image?: string }) {
  const name = `${title} | Northfield Studio`;
  return {
    meta: [
      { title: name },
      { name: "description", content: description },
      { property: "og:title", content: name },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      ...(options?.image ? [{ property: "og:image", content: options.image }] : []),
      ...(options?.private ? [{ name: "robots", content: "noindex, nofollow" }] : []),
    ],
  };
}

export function SectionHeading({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0">
        <p className="eyebrow mb-3">{label}</p>
        <h2 className="display-lg text-balance">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function ProjectImage({ project }: { project: Omit<CaseStudy, "sector"> & { cover_url?: string } }) {
  if (project.cover_url) return <img src={project.cover_url} alt={project.title + " · " + project.label} width={1440} height={960} loading="lazy" decoding="async" className="size-full object-cover" />;
  if (project.slug === "ember-and-oat-cafe-menu") {
    return <img src="/media/ember-and-oat.webp" {...responsiveImage("/media/ember-and-oat.webp")} width={1440} height={960} loading="lazy" decoding="async" alt="Ember & Oat's concept café menu on a phone beside a cup of coffee" className="size-full object-cover" />;
  }
  if (project.slug === "rowan-supply-retail-catalogue") {
    return <img src="/media/rowan-supply.webp" {...responsiveImage("/media/rowan-supply.webp")} width={1440} height={960} loading="lazy" decoding="async" alt="Rowan Supply’s concept shop on a tablet beside olive and ivory stoneware" className="size-full object-cover" />;
  }
  if (project.slug === "form-studio-inquiry-site" || project.slug === "monsoon-sound-festival-posters") {
    const isBooking = project.slug === "form-studio-inquiry-site";
    return <img src={isBooking ? "/media/form-studio.webp" : "/media/monsoon-campaign.webp"} {...responsiveImage(isBooking ? "/media/form-studio.webp" : "/media/monsoon-campaign.webp")} width={1536} height={1024} loading="lazy" decoding="async" alt={isBooking ? "Form Studio’s concept booking screen beside angular concrete and mirrored metal" : "Layered ultraviolet and orange Monsoon Sound festival posters"} className="size-full object-cover" />;
  }
  return <ArtCover motif={project.motif} palette={project.palette} title={project.title} ratio="3/2" />;
}

export function WorkCard({ project }: { project: CaseStudy }) {
  return (
    <article className="min-w-0">
      <Link to="/work/$slug" params={{ slug: project.slug }} className="cinema-tile group block">
        <div className="tile-image relative overflow-hidden bg-carbon">
          <div className="size-full transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]"><ProjectImage project={project} /></div>
          <span className="absolute left-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs">{project.label}</span>
        </div>
        <div className="flex items-start justify-between gap-4 p-4">
          <div>
            <p className="eyebrow mb-2">{project.discipline} · {project.sector}</p>
            <h3 className="font-display text-xl font-medium text-balance">{project.title}</h3>
          </div>
          <span className="tile-arrow grid size-9 shrink-0 place-items-center rounded-sm"><ArrowUpRight size={19} aria-hidden /></span>
        </div>
      </Link>
    </article>
  );
}

export function PackCard({ product }: { product: Product }) {
  return (
    <article className="min-w-0">
      <Link to="/market/$slug" params={{ slug: product.slug }} className="template-card group block">
        <div className="template-image bg-carbon">
          <ArtCover title={product.name} palette={product.palette} motif={product.motif} className="transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]" />
        </div>
        <div className="template-info flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-medium leading-tight">{product.name}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{product.count} templates</p>
          </div>
          <p className="shrink-0 pt-0.5 text-sm font-semibold tabular-nums text-primary">{formatInr(product.priceInr)}</p>
        </div>
      </Link>
    </article>
  );
}

export function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-input p-6 sm:p-8">
      <h3 className="font-display text-xl font-medium">{title}</h3>
      <div className="mt-2 space-y-3 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

export function ProjectCta() {
  return (
    <section className="border-t border-rule">
      <div className="container-x flex flex-wrap items-center justify-between gap-6 py-12">
        <h2 className="display-md text-balance">Have something in mind?</h2>
        <Link to="/start" search={{}} className={primaryAction}>Start a project brief <ArrowRight size={17} aria-hidden /></Link>
      </div>
    </section>
  );
}
