import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SectionHeading, pageMeta, primaryAction } from "@/components/site/Content";
import { OrbitMark } from "@/components/site/Mark";
import { HeadingReveal } from "@/components/ui/heading-reveal";

export const Route = createFileRoute("/about")({
  head: () => pageMeta("About the studio", "Meet the independent studio behind Northfield Web, Northfield Design and Northfield Market."),
  component: About,
});

function About() {
  return (
    <>
      <section className="kit-split container-x section-space border-b border-rule">
        <div>
          <p className="eyebrow mb-5">About Northfield</p>
          <h1 className="display-xl kit-heading"><HeadingReveal text="A studio" /><br /><span className="kit-highlight"><HeadingReveal text="by Dhruv." accent delay={.2} /></span></h1>
          <p className="mt-6 max-w-md text-lg text-muted-foreground">Design and technology for cafés, shops, service businesses and event organisers.</p>
          <Link to="/book" className={primaryAction + " mt-6"}>Book a discovery call <ArrowRight size={17} aria-hidden /></Link>
        </div>
        <div className="orbit-display"><OrbitMark /></div>
      </section>
      <section className="container-x section-space">
        <div>
          <SectionHeading label="How we work" title="Build the useful part first." />
          <p className="mt-5 max-w-xl text-muted-foreground">We start by asking what your customer needs to do. That might be finding your menu, checking what’s in stock or booking an appointment. From there we agree on the smallest version worth shipping and what it will take to keep it running.</p>
          <p className="mt-4 max-w-xl text-muted-foreground">Northfield brings website projects, custom design and Canva artwork into one studio. Explore Dhruv Khirsariya’s websites, event posters and brand identities in the portfolio.</p>
        </div>
      </section>
    </>
  );
}
