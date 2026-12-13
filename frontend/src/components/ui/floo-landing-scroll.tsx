import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Check, Files, FolderKanban, Globe, MessageSquare, Palette } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DiaText } from "@/components/ui/dia-text";
import { responsiveImage } from "@/lib/responsive-image";
import { PreviewMotion } from "@/components/ui/preview-motion";

const headlineColors = ["#a182ba", "#d59b72", "#badc43", "#c8d8f0", "#597ea9"];
const previewMilestones = [
  { label: "Discovery", title: "Your next chapter.", description: "Define the audience, goals and scope before the first draft." },
  { label: "Design", title: "See your idea take shape.", description: "Explore the café concept, review the artwork and share feedback." },
  { label: "Launch", title: "Ready for the next step.", description: "Keep final files, handoff notes and project updates together." },
];

export function FlooLandingScroll() {
  const stage = useRef<HTMLElement>(null);
  const preview = useRef<HTMLDivElement>(null);
  const [scrollMilestone, setScrollMilestone] = useState(0);
  const [selectedMilestone, setSelectedMilestone] = useState<number | null>(null);
  const milestone = selectedMilestone ?? scrollMilestone;
  const activeMilestone = previewMilestones[milestone]!;
  useEffect(() => {
    const element = stage.current;
    const track = preview.current;
    if (!element || !track) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = true;
    let lastProgress = -1;
    let lastChapter = 0;
    const smooth = (value: number) => {
      const clamped = Math.max(0, Math.min(1, value));
      return clamped * clamped * (3 - 2 * clamped);
    };
    const draw = () => {
      frame = 0;
      const bounds = element.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, -bounds.top / Math.max(bounds.height * .72, 1)));
      const next = reduced.matches ? 0 : Math.round(progress * 1000) / 1000;
      if (next !== lastProgress) { element.style.setProperty("--landing-scroll", String(next)); lastProgress = next; }
      const card = track.getBoundingClientRect();
      const distance = innerHeight * (innerWidth < 640 ? 1.55 : 1.3);
      const story = (innerHeight * .84 - card.top) / distance;
      const climb = smooth(story / .42);
      const sink = smooth((story - .52) / .42);
      const lift = innerWidth < 640 ? 32 : 86;
      const motionEnabled = !reduced.matches && !track.querySelector('[data-paused="true"]');
      track.style.setProperty("--story-lift", `${motionEnabled ? lift * (1 - 2 * climb + 1.65 * sink) : 0}px`);
      track.style.setProperty("--story-progress", `${motionEnabled ? smooth(story / .8) : 0}`);
      const chapter = motionEnabled ? (story > .66 ? 2 : story > .36 ? 1 : 0) : lastChapter;
      if (chapter !== lastChapter) { lastChapter = chapter; setScrollMilestone(chapter); }
    };
    const update = () => { if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry?.isIntersecting ?? false; if (visible) update(); });
    observer.observe(element);
    const pause = new MutationObserver(update);
    const card = track.querySelector(".sky-preview-motion");
    if (card) pause.observe(card, { attributes: true, attributeFilter: ["data-paused"] });
    draw();
    addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    reduced.addEventListener("change", update);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); pause.disconnect(); removeEventListener("scroll", update); removeEventListener("resize", update); reduced.removeEventListener("change", update); };
  }, []);
  return <section ref={stage} className="northfield-sky" aria-labelledby="sky-title">
    <div className="sky-atmosphere" aria-hidden="true" />
    <div className="sky-copy">
      <p className="sky-studio-label">Northfield · Independent creative studio</p>
      <h1 id="sky-title"><DiaText text="A fresh perspective." colors={headlineColors} textColor="#1d302b" duration={1.8} /><br /><DiaText text="A world of " colors={headlineColors} textColor="#1d302b" duration={1.8} delay={.18} /><em><DiaText text="possibilities." colors={headlineColors} textColor="#3a5944" duration={1.8} delay={.35} /></em></h1>
      <p className="sky-description">Websites, design and templates.<br />Made for the way your business grows.</p>
      <Link to="/start" search={{}} className="site-cta sky-start">Start a project <ArrowUpRight size={17} aria-hidden /></Link>
    </div>
    <div className="sky-preview-wrap" ref={preview}><div className="sky-story-card"><PreviewMotion>
      <div className="sky-workspace" aria-label="Client Space concept preview">
        <div className="sky-workspace-header">
          <div className="sky-workspace-name"><span className="sky-workspace-logo">✦</span><span>Northfield Space<small>Your project, together.</small></span></div>
          <span className="sky-preview-label">Concept preview</span>
        </div>
        <div className="sky-workspace-body">
          <div className="sky-preview-progress">
            <span className="sky-preview-caption">From idea to launch</span>
            <h2>{activeMilestone.title}</h2>
            <div className="sky-preview-milestones" role="group" aria-label="Preview project milestones">
              {previewMilestones.map(({ label }, index) => <button type="button" key={label} aria-pressed={milestone === index} aria-controls="sky-milestone-description" onClick={() => setSelectedMilestone(index)}><i aria-hidden>{index < milestone ? <Check size={14} /> : <span className="sky-milestone-dot" />}</i>{label}</button>)}
            </div>
            <p id="sky-milestone-description" className="sky-milestone-description" role="status">{activeMilestone.description}</p>
            <Link to="/work/$slug" params={{ slug: "ember-and-oat-cafe-menu" }} className="sky-preview-art" aria-label="View Ember & Oat project"><img src="/media/ember-and-oat.webp" {...responsiveImage("/media/ember-and-oat.webp", "(max-width: 639px) 90vw, 390px")} width={1440} height={960} decoding="async" alt="Ember & Oat concept café website on a phone" /><span className="sky-art-link">View project <ArrowUpRight size={15} aria-hidden /></span></Link>
          </div>
          <div className="sky-preview-conversation">
            <Link to="/space" search={{ tab: "communications" }} className="sky-preview-bubble"><MessageSquare size={16} aria-hidden /><strong>A place for your ideas.</strong><p>Share feedback, follow milestones and keep every file close.</p><span className="sky-preview-action">Open conversations <ArrowUpRight size={15} aria-hidden /></span></Link>
            {milestone > 0 && <p key={milestone} className="sky-story-reply"><Check size={16} aria-hidden />{milestone === 1 ? "The café menu draft is ready for feedback." : "Final artwork and handoff notes are ready."}</p>}
            <Link to="/space" search={{ tab: "files" }} className="sky-preview-files"><Files size={17} aria-hidden /><div><strong>Everything in one place</strong><span>Open project files <ArrowUpRight size={14} aria-hidden /></span></div></Link>
            <Link to="/space" search={{}} className="sky-space-link">Explore Client Space <ArrowUpRight size={15} aria-hidden /></Link>
          </div>
        </div>
      </div>
      <div className="sky-story-progress" aria-hidden="true" />
    </PreviewMotion></div></div>
    <div className="sky-meadow" aria-hidden="true" />
    <a href="#studio-services" className="sky-scroll-link">Explore the studio <ArrowDown size={15} aria-hidden /></a>
  </section>;
}

export function LandingServices() {
  return <section id="studio-services" className="container-x sky-services section-space">
    <div className="sky-services-heading"><p className="eyebrow mb-4">From first idea to launch</p><h2>Good things start<br />with a little <em>possibility.</em></h2></div>
    <div className="sky-services-grid">
      {[
        { to: "/services/web", name: "Web experiences", copy: "A home for your business, from digital menus to your next booking.", icon: Globe },
        { to: "/services/design", name: "Graphic design", copy: "Campaigns, posters and identities made to be seen.", icon: Palette },
        { to: "/market", name: "Template collections", copy: "Editable Canva packs to make your next idea happen.", icon: FolderKanban },
      ].map(({ to, name, copy, icon: Icon }) => <Link to={to} key={to} className="sky-service-card"><Icon size={22} aria-hidden /><h3>{name}</h3><p>{copy}</p><ArrowUpRight size={19} aria-hidden /></Link>)}
    </div>
  </section>;
}
