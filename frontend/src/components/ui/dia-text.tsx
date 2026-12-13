"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { forwardRef, useEffect, useRef, useState, type ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export type DiaTextRevealProps = Omit<ComponentPropsWithoutRef<"span">, "children" | "color"> & {
  text: string | string[];
  colors?: string[];
  textColor?: string;
  duration?: number;
  delay?: number;
  repeat?: boolean;
  repeatDelay?: number;
  triggerOnView?: boolean;
  once?: boolean;
};

const DEFAULT_COLORS = ["#c679c4", "#fa3d1d", "#ffb005", "#e1e1fe", "#0358f7"];
const BAND_HALF = 17;

function buildGradient(position: number, colors: string[], ink: string) {
  const start = position - BAND_HALF;
  const end = position + BAND_HALF;
  if (start >= 100) return `linear-gradient(90deg, ${ink}, ${ink})`;
  const stops: string[] = [];
  if (start > 0) stops.push(`${ink} 0%`, `${ink} ${start}%`);
  const palette = colors.length ? colors : [ink];
  palette.forEach((color, index) => stops.push(`${color} ${palette.length === 1 ? position : start + index / (palette.length - 1) * BAND_HALF * 2}%`));
  if (end < 100) stops.push(`transparent ${end}%`, "transparent 100%");
  return `linear-gradient(90deg, ${stops.join(", ")})`;
}

/** Colour-band reveal, adapted to wrap naturally and keep server-rendered text readable. */
const DiaTextReveal = forwardRef<HTMLSpanElement, DiaTextRevealProps>(function DiaTextReveal({
  text, colors = DEFAULT_COLORS, textColor = "var(--foreground, #111111)", duration = 1.5, delay = 0,
  repeat = false, repeatDelay = 1.1, triggerOnView = true, once = true, className, style, ...props
}, forwardedRef) {
  const element = useRef<HTMLSpanElement>(null);
  const inView = useInView(element, { once, amount: .1 });
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const position = useMotionValue(117);
  const background = useTransform(position, (value) => buildGradient(value, colors, textColor));
  const texts = Array.isArray(text) ? text : [text];
  const textKey = texts.join("\0");
  const count = texts.length;

  useEffect(() => {
    if (reducedMotion || (triggerOnView && !inView)) {
      position.set(117);
      return;
    }
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controls: ReturnType<typeof animate> | undefined;
    const play = () => {
      position.set(-17);
      controls = animate(position, 117, {
        duration: Math.max(.1, duration), delay: Math.max(0, delay), ease: [.65, 0, .35, 1],
        onComplete: () => {
          if (!repeat || disposed) return;
          timer = setTimeout(() => {
            setActiveIndex((index) => (index + 1) % Math.max(1, count));
            play();
          }, Math.max(.1, repeatDelay) * 1000);
        },
      });
    };
    setActiveIndex(0);
    play();
    return () => { disposed = true; controls?.stop(); if (timer) clearTimeout(timer); };
  }, [count, delay, duration, inView, position, reducedMotion, repeat, repeatDelay, textKey, triggerOnView]);

  return <span {...props} ref={(node) => {
    element.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }} className={cn("dia-text", className)} style={style}>
    <motion.span aria-hidden="true" className="dia-text-ink" style={{ backgroundImage: background }}>{texts[activeIndex] ?? texts[0]}</motion.span>
    <span className="sr-only">{texts[activeIndex] ?? texts[0]}</span>
  </span>;
});

const DiaText = DiaTextReveal;
export { DiaText, DiaTextReveal };
