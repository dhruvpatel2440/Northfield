import { cn } from "@/lib/utils";
import { useId } from "react";

/**
 * Static poster of the Northfield Core: faceted chrome four-point star inside machined rings.
 * First paint and fallback (no WebGL, reduced motion, errors). Pure SVG, ~4 KB.
 */
export function CorePoster({ className, variant = "hero" }: { className?: string; variant?: "hero" | "converge" }) {
  const id = useId();
  const tip = 150, waist = 26;
  const pts = [
    [0, -tip], [waist, -waist], [tip, 0], [waist, waist], [0, tip], [-waist, waist], [-tip, 0], [-waist, -waist],
  ] as const;
  const shades = ["#fff1d5", "#997750", "#dcc29a", "#604b38", "#bd9a71", "#493b2d", "#f4dbb2", "#856748"];
  const facets = pts.map((p, i) => {
    const n = pts[(i + 1) % pts.length]!;
    return { d: `M0 0 L${p[0]} ${p[1]} L${n[0]} ${n[1]} Z`, fill: shades[i]! };
  });
  const rings = variant === "converge"
    ? [{ rx: 210, ry: 60, r: -18 }, { rx: 205, ry: 72, r: 22 }, { rx: 198, ry: 40, r: 4 }]
    : [{ rx: 235, ry: 82, r: -22 }, { rx: 200, ry: 150, r: 38 }, { rx: 260, ry: 52, r: 8 }];
  return (
    <svg viewBox="-300 -300 600 600" className={cn("h-full w-full", className)} role="img" aria-label="The Northfield Core: a brass four-point star nested in orbital rings">
      <defs>
        <radialGradient id={id + "-glow"} cx="0" cy="0" r="300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".09" />
          <stop offset=".6" stopColor="#ffffff" stopOpacity=".02" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + "-metal"} x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
          <stop offset="0" stopColor="#92704a" />
          <stop offset=".35" stopColor="#f7dfb7" />
          <stop offset=".55" stopColor="#765c40" />
          <stop offset=".8" stopColor="#d4b587" />
          <stop offset="1" stopColor="#69523e" />
        </linearGradient>
      </defs>
      <circle r="290" fill={"url(#" + id + "-glow)"} />
      <ellipse rx="190" ry="20" cy="250" fill="#000" opacity=".55" />
      {rings.map((g, i) => (
        <g key={i} transform={`rotate(${g.r})`}>
          <ellipse rx={g.rx} ry={g.ry} fill="none" stroke="#0a0a0a" strokeWidth="9" />
          <ellipse rx={g.rx} ry={g.ry} fill="none" stroke={"url(#" + id + "-metal)"} strokeWidth="5" />
          <ellipse rx={g.rx} ry={g.ry} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth=".8" transform="translate(0 -2)" />
        </g>
      ))}
      <g transform="rotate(8)">
        {facets.map((f, i) => <path key={i} d={f.d} fill={f.fill} stroke="#0b0b0b" strokeWidth=".6" />)}
      </g>
      <circle cx={rings[0]!.rx * 0.82} cy={-rings[0]!.ry * 0.9} r="6" fill="#f0b883" transform={`rotate(${rings[0]!.r})`} />
    </svg>
  );
}
