import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { Mark, Wordmark } from "./Mark";

const cols = [
  { h: "Studio", l: [{ to: "/work", t: "Work" }, { to: "/about", t: "About" }, { to: "/pricing", t: "Pricing" }] },
  { h: "Services", l: [{ to: "/services/web", t: "Websites & experiences" }, { to: "/services/design", t: "Graphic design" }, { to: "/market", t: "Canva Market" }, { to: "/cart", t: "Cart" }] },
  { h: "Get in touch", l: [{ to: "/book", t: "Book a discovery call" }, { to: "/start", t: "Start a project brief" }, { to: "/login", t: "Client login" }] },
  { h: "Previews", l: [{ to: "/space", t: "Client Space" }, { to: "/console", t: "Founder Console" }, { to: "/legal", t: "Legal" }] },
] as const;

function FooterProjectCta() {
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = section.current;
    if (!element || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      element.dataset["entered"] = "true";
      observer.disconnect();
    }, { threshold: 0.18 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={section} className="site-footer-cta" aria-labelledby="footer-project-title">
      <Mark className="site-footer-orbit" />
      <div className="site-footer-reveal">
        <h2 id="footer-project-title" className="display-md">What are you <span>building next?</span></h2>
        <p>Share your idea, timeline and what you already have.</p>
      </div>
      <div className="site-footer-cta-actions site-footer-reveal">
        <Link to="/start" search={{}} className="site-cta">Start a project <ArrowUpRight size={17} aria-hidden /></Link>
        <Link to="/book" className="site-menu-secondary">Book a call</Link>
      </div>
    </section>
  );
}

export function SiteFooter({ showProjectCta = true }: { showProjectCta?: boolean }) {
  return (
    <footer className="site-footer kit-dark">
      <div className="container-x site-footer-wrap">
        {showProjectCta && <FooterProjectCta />}
        <div className="site-footer-glass">
          <div className="site-footer-grid">
            <div className="site-footer-brand">
              <Link to="/" aria-label="Northfield Studio home"><Wordmark /></Link>
              <p>Websites, design and templates for small businesses and creative teams.</p>
            </div>
            <nav aria-label="Footer" className="site-footer-links">
              {cols.map((column) => (
                <div key={column.h}>
                  <h2 className="eyebrow">{column.h}</h2>
                  <ul>
                    {column.l.map((item) => <li key={item.to}><Link to={item.to}>{item.t}</Link></li>)}
                  </ul>
                </div>
              ))}
            </nav>
          </div>
          <div className="site-footer-meta">
            <p>© 2026 Northfield Studio · Concept work and illustrative pricing</p>
            <nav aria-label="Policies">
              <Link to="/legal" hash="privacy">Privacy</Link>
              <Link to="/legal" hash="terms">Terms</Link>
              <Link to="/legal" hash="templates">Template policy</Link>
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
