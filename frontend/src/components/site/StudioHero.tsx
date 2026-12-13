import { Link } from "@tanstack/react-router";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { CoreStage } from "@/components/core/CoreStage";
import { primaryAction, secondaryAction } from "./Content";

export function StudioHero() {
  return (
    <section className="studio-hero kit-dark">
      <div className="container-x">
        <div className="studio-hero-grid">
          <div className="studio-hero-copy">
            <p className="eyebrow studio-intro">Independent creative studio</p>
            <h1 className="studio-title">
              <span className="studio-title-line"><span>Beyond the</span></span>
              <span className="studio-title-line"><span>ordinary.</span></span>
            </h1>
            <p className="studio-hero-description">Websites, graphic design and Canva templates for small businesses and creative teams.</p>
            <div className="studio-hero-actions">
              <Link to="/start" search={{}} className={primaryAction}>Start a project <ArrowUpRight size={18} aria-hidden /></Link>
              <Link to="/work" search={{}} className={secondaryAction}>Explore work <ArrowDownRight size={18} aria-hidden /></Link>
            </div>
          </div>
          <div className="studio-core">
            <CoreStage className="studio-core-stage" />
          </div>
        </div>
        <nav className="studio-index" aria-label="Explore Northfield">
          <Link to="/services/web">Web experiences <ArrowUpRight size={16} aria-hidden /></Link>
          <Link to="/services/design">Graphic design <ArrowUpRight size={16} aria-hidden /></Link>
          <Link to="/market" search={{}}>Canva templates <ArrowUpRight size={16} aria-hidden /></Link>
        </nav>
      </div>
    </section>
  );
}
