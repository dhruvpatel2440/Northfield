import { productPresentation } from "@/lib/template-products";
import { ProductArtwork } from "@/components/site/ProductArtwork";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { LandingServices } from "@/components/ui/floo-landing-scroll";
import CloudLedgeHero from "@/components/ui/cloud-ledge-hero";
import { SectionHeading, pageMeta, secondaryAction } from "@/components/site/Content";
import HoverRevealCards from "@/components/ui/cards";
import ReadingMorphCard from "@/components/ui/reading-morph-card";
import { getPublishedPortfolio, getPublishedMarket, portfolioPreview } from "@/lib/portfolio";
import { formatInr } from "@/lib/mock/adapter";

export const Route = createFileRoute("/")({
  head: () => pageMeta("Websites, design and templates", "Northfield Studio builds useful websites, graphics and Canva templates for small businesses and organisers.", { image: "/media/kit/core.webp" }),
  loader: async () => { const [portfolio, market] = await Promise.all([getPublishedPortfolio(), getPublishedMarket()]); return { portfolio, market }; },
  staleTime: 0,
  component: Home,
});

function Home() {
  const navigate = Route.useNavigate();
  const { portfolio, market } = Route.useLoaderData();
  const work = portfolio.slice(0, 4);
  const featuredDesign = portfolio.find((project) => project.discipline === "Design" && project.cover_url);
  return (
    <>
      <CloudLedgeHero />
      <LandingServices />
      <section className="container-x section-space">
        <SectionHeading label="Portfolio" title="Selected work.">
          <Link to="/work" search={{}} className={secondaryAction}>View all work <ArrowRight size={17} aria-hidden /></Link>
        </SectionHeading>
        <p className="morph-preview-hint mt-4 text-sm">
          <span className="morph-preview-hover">Hover to look closer. Explore the story inside.</span>
          <span className="morph-preview-touch">Tap to preview. Swipe through the artwork.</span>
        </p>
        <div className="home-work-morph mt-8">
          {work.map((project, index) => {
            const preview = portfolioPreview(project);
            return <article key={project.slug} className="morph-project-feature home-work-card" data-home-shape={index === 0 || index === 3 ? "rectangle" : "square"}>
              <ReadingMorphCard title={preview.title} author={project.sector + " · " + project.label}
                synopsis={project.summary} scenes={preview.scenes} height="var(--home-preview-height)"
                stats={[{value:project.discipline,label:"Discipline"},{value:project.sector,label:"Sector"}]}
                onResume={() => void navigate({to:"/work/$slug",params:{slug:project.slug}})} />
            </article>;
          })}
        </div>
      </section>

      <section className="kit-dark border-y border-rule bg-background">
        <div className="container-x section-space grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="eyebrow mb-4">Design studio</p>
            <h2 className="display-lg text-balance">Make the next thing worth noticing.</h2>
            <p className="measure mt-5 text-muted-foreground">Campaigns, menus and event graphics that share a recognizable look, from the first announcement to the final sign.</p>
            <Link to="/services/design" className={`${secondaryAction} mt-6`}>Explore design services <ArrowRight size={17} aria-hidden /></Link>
          </div>
          {featuredDesign && <figure className="cinema-tile">
            <Link to="/work/$slug" params={{ slug: featuredDesign.slug }}>
              <img src={featuredDesign.cover_url} className="w-full object-cover" loading="lazy" decoding="async" alt={featuredDesign.title} />
            </Link>
            <figcaption className="px-4 py-3 text-sm text-muted-foreground">{featuredDesign.title}</figcaption>
          </figure>}
        </div>
      </section>
      <section className="container-x section-space">
        <SectionHeading label="Northfield Market" title="Start with a good template.">
          <Link to="/market" search={{}} className={secondaryAction}>Browse all packs <ArrowRight size={17} aria-hidden /></Link>
        </SectionHeading>
        <p className="mt-4 max-w-xl text-muted-foreground">Editable Canva packs for busy cafés, hosts and student teams. Swap in your copy and make the design yours.</p>
        <HoverRevealCards className="mt-8 template-reveal" items={market.map(productPresentation).slice(0, 4).map((product) => ({
          id: product.slug, title: product.name, subtitle: `${product.count} templates · ${formatInr(product.priceInr)}`,
          href: `/market/${product.slug}`,
          artwork: <ProductArtwork product={product} />,
        }))} />
      </section>
    </>
  );
}

