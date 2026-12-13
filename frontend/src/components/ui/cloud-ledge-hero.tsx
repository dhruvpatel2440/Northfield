"use client";

import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUpRight, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { DiaText } from "./dia-text";
import "./cloud-ledge-hero.css";

const SKY = "/media/cloud-ledge/sky.webp";
const CLIFF = "/media/cloud-ledge/cliff.webp";
const ART_WIDTH = 1536;
const ART_HEIGHT = 1024;
const BLEED = 28;
const LAPTOP = { x: 634, y: 686 };
const WIRE_PATHS = ["M417 357 Q188.5 447.5 -40 402", "M471 344 Q215.5 422 -40 380"];
const HEADLINE_COLORS = ["#a182ba", "#d59b72", "#badc43", "#c8d8f0", "#597ea9"];

/** The two supplied paintings share coordinates so the wires and light stay on the ledge. */
function placeArt(width: number, height: number): CSSProperties {
  const scale = Math.max((width + 2 * BLEED) / ART_WIDTH, (height + 2 * BLEED) / ART_HEIGHT);
  const artWidth = ART_WIDTH * scale;
  const artHeight = ART_HEIGHT * scale;
  const centre = width < 700 ? width * .56 - LAPTOP.x * scale : (width - artWidth) / 2;
  return {
    width: artWidth,
    height: artHeight,
    left: Math.min(-BLEED, Math.max(width + BLEED - artWidth, centre)),
    top: Math.max(height + BLEED - artHeight, height * .62 - LAPTOP.y * scale),
  };
}

export default function CloudLedgeHero() {
  const scene = useRef<HTMLElement>(null);
  const [placement, setPlacement] = useState<CSSProperties>();
  const [isVisible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const element = scene.current;
    if (!element) return;
    const size = new ResizeObserver(() => {
      setPlacement(placeArt(element.clientWidth, element.clientHeight));
    });
    const visibility = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false));
    size.observe(element);
    visibility.observe(element);
    return () => { size.disconnect(); visibility.disconnect(); };
  }, []);

  function aimLight(event: PointerEvent<HTMLElement>) {
    if (paused || event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - left) / width - .5;
    const y = (event.clientY - top) / height - .5;
    event.currentTarget.style.setProperty("--ledge-x", String(x));
    event.currentTarget.style.setProperty("--ledge-y", String(y));
  }

  function resetLight() {
    scene.current?.style.removeProperty("--ledge-x");
    scene.current?.style.removeProperty("--ledge-y");
  }

  return (
    <section ref={scene} className="cloud-ledge" aria-labelledby="sky-title"
      data-motion={isVisible && !paused ? "running" : "paused"}
      onPointerMove={aimLight} onPointerLeave={resetLight}>
      <div className="cloud-ledge-sky cloud-ledge-art" style={placement} aria-hidden="true">
        <img src={SKY} alt="" width={ART_WIDTH} height={ART_HEIGHT} fetchPriority="high" draggable={false} />
        <div className="cloud-ledge-near-clouds">
          <img src={SKY} alt="" width={ART_WIDTH} height={ART_HEIGHT} draggable={false} />
        </div>
      </div>
      <div className="cloud-ledge-headline">
        <p className="cloud-ledge-eyebrow">Northfield · Independent creative studio</p>
        <h1 id="sky-title">
          <DiaText text="A fresh perspective." colors={HEADLINE_COLORS} textColor="#fff5e3" duration={1.8} /><br />
          <DiaText text="A world of " colors={HEADLINE_COLORS} textColor="#fff5e3" duration={1.8} delay={.18} />
          <em><DiaText text="possibilities." colors={HEADLINE_COLORS} textColor="#e4efc5" duration={1.8} delay={.35} /></em>
        </h1>
      </div>
      <div className="cloud-ledge-cliff cloud-ledge-art" style={placement} aria-hidden="true">
        <div className="cloud-ledge-foreground">
          <img src={CLIFF} alt="" width={ART_WIDTH} height={ART_HEIGHT} draggable={false} />
          <svg className="cloud-ledge-wires" viewBox={`0 0 ${ART_WIDTH} ${ART_HEIGHT}`}>
            {WIRE_PATHS.map((path) => <path key={path} d={path} pathLength={1} />)}
          </svg>
          <span className="cloud-ledge-glow" />
        </div>
      </div>
      <div className="cloud-ledge-vignette" aria-hidden="true" />
      <div className="cloud-ledge-actions">
        <p>Websites, design and templates.<br />Made for the way your business grows.</p>
        <Link to="/start" search={{}} className="site-cta">Start a project <ArrowUpRight size={17} aria-hidden /></Link>
      </div>
      <div className="cloud-ledge-footer">
        <Link to="/space" search={{}}>Explore Client Space <ArrowUpRight size={15} aria-hidden /></Link>
        <a href="#studio-services">Explore the studio <ArrowDown size={15} aria-hidden /></a>
        <button type="button" className="cloud-ledge-pause" aria-pressed={paused} onClick={() => { resetLight(); setPaused(!paused); }}>
          {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
          {paused ? "Resume motion" : "Pause motion"}
        </button>
      </div>
    </section>
  );
}
