import { useEffect, useRef, useState } from "react";
import { Mark } from "./Mark";

const statement = "Give small businesses a bigger digital presence.";

export function Manifesto() {
  const element = useRef<HTMLHeadingElement>(null);
  const [animate, setAnimate] = useState(false);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const heading = element.current;
    if (!heading || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (heading.getBoundingClientRect().top < window.innerHeight * 0.85) return;
    setAnimate(true);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    }, { rootMargin: "0px 0px -10% 0px" });
    observer.observe(heading);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="studio-tint text-foreground">
      <div className="container-x grid grid-cols-1 gap-8 py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,3fr)] md:py-24">
        <div className="flex items-center gap-3 self-start">
          <span className="size-7"><Mark /></span>
          <p className="font-display text-sm font-medium">The studio</p>
        </div>
        <div className="min-w-0">
          <h2 aria-label={statement} ref={element} className="display-lg max-w-4xl text-balance">
            {statement.split(" ").map((word, index) => (
              <span key={index} aria-hidden="true" className={animate ? `manifesto-word${seen ? " is-seen" : ""}` : undefined} style={{ transitionDelay: `${index * 65}ms` }}>{word}{" "}</span>
            ))}
          </h2>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">From the menu someone finds at your table to the poster that fills your next event, we design the pieces people actually use.</p>
        </div>
      </div>
    </section>
  );
}
