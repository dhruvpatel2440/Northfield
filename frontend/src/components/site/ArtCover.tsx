import type { ArtMotif, Palette } from "@/lib/mock/types";
import { cn } from "@/lib/utils";

/** Procedural concept artwork (original, no external assets). 4:5 unless a ratio is given. */
export function ArtCover({ motif, palette: c, title, subtitle, className, ratio = "4/5" }: { motif: ArtMotif; palette: Palette; title: string; subtitle?: string; className?: string; ratio?: "4/5" | "3/2" | "1/1" }) {
  const w = 400;
  const h = ratio === "4/5" ? 500 : ratio === "3/2" ? 267 : 400;
  const F = "Space Grotesk, system-ui, sans-serif";
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${title}${subtitle ? ` — ${subtitle}` : ""} (concept artwork)`} className={cn("block h-auto w-full", className)} preserveAspectRatio="xMidYMid slice">
      <rect width={w} height={h} fill={c.bg} />
      {motif === "menu" && (
        <g fontFamily={F} fill={c.ink}>
          <text x="28" y="70" fontSize="54" fontWeight="600" letterSpacing="-2">Menu</text>
          <text x="30" y="96" fontSize="12" letterSpacing="3" opacity=".7">{(subtitle ?? "TODAY").toUpperCase()}</text>
          <circle cx={w - 70} cy="70" r="40" fill="none" stroke={c.accent} strokeWidth="2" />
          <text x={w - 70} y="66" fontSize="11" textAnchor="middle" fill={c.accent}>FRESH</text>
          <text x={w - 70} y="82" fontSize="11" textAnchor="middle" fill={c.accent}>DAILY</text>
          {["Flat white", "Oat cortado", "Cardamom bun", "Masala chai", "Sourdough toast", "Cold brew tonic"].map((n, i) => (
            <g key={n} transform={`translate(0 ${140 + i * (h > 400 ? 50 : 20)})`}>
              <text x="30" y="0" fontSize={h > 400 ? 20 : 12}>{n}</text>
              <line x1="30" x2={w - 30} y1="12" y2="12" stroke={c.ink} strokeOpacity=".2" />
              <text x={w - 30} y="0" fontSize={h > 400 ? 18 : 11} textAnchor="end" opacity=".8">₹{180 + i * 20}</text>
            </g>
          ))}
        </g>
      )}
      {motif === "catalogue" && (
        <g fontFamily={F} fill={c.ink}>
          <text x="28" y="56" fontSize="30" fontWeight="600" letterSpacing="-1">{title.split(" ")[0]}</text>
          <text x={w - 28} y="56" fontSize="11" textAnchor="end" opacity=".7">AUTUMN / 04</text>
          {[0, 1, 2, 3].map((i) => {
            const x = 28 + (i % 2) * 178, y = 80 + Math.floor(i / 2) * (h > 400 ? 200 : 90);
            const hh = h > 400 ? 150 : 60;
            return (
              <g key={i}>
                <rect x={x} y={y} width="166" height={hh} fill={c.soft} />
                <ellipse cx={x + 83} cy={y + hh * 0.55} rx={30 + i * 6} ry={hh * 0.28} fill={i % 2 ? c.accent : c.ink} opacity={i % 2 ? 0.9 : 0.75} />
                <text x={x} y={y + hh + 18} fontSize="11">{["Stoneware jug", "Linen throw", "Ash stool", "Glass carafe"][i]}</text>
                <text x={x + 166} y={y + hh + 18} fontSize="10" textAnchor="end" fill={c.accent}>IN STOCK</text>
              </g>
            );
          })}
        </g>
      )}
      {motif === "inquiry" && (
        <g fontFamily={F} fill={c.ink}>
          <rect x="110" y="30" width="180" height={h - 60} rx="22" fill={c.soft} opacity=".55" />
          <text x="130" y="78" fontSize="22" fontWeight="600">Book a</text>
          <text x="130" y="102" fontSize="22" fontWeight="600">session</text>
          {["Hair", "Skin", "Training"].map((t, i) => (
            <g key={t}>
              <rect x={130 + i * 52} y="122" width="46" height="24" rx="12" fill={i === 2 ? c.accent : "none"} stroke={c.ink} strokeOpacity=".4" />
              <text x={153 + i * 52} y="138" fontSize="9" textAnchor="middle" fill={i === 2 ? c.bg : c.ink}>{t}</text>
            </g>
          ))}
          {[0, 1, 2].map((i) => <rect key={i} x="130" y={166 + i * 46} width="140" height="32" rx="6" fill="none" stroke={c.ink} strokeOpacity=".35" />)}
          <rect x="130" y={h - 100} width="140" height="36" rx="18" fill={c.accent} />
          <text x="200" y={h - 77} fontSize="12" textAnchor="middle" fill={c.bg} fontWeight="600">Send inquiry</text>
          <path d="M20 40 L80 40 M20 60 L60 60" stroke={c.ink} strokeOpacity=".4" />
        </g>
      )}
      {motif === "festival" && (
        <g fontFamily={F}>
          <circle cx={w * 0.62} cy={h * 0.34} r={h * 0.26} fill={c.accent} />
          <circle cx={w * 0.62} cy={h * 0.34} r={h * 0.18} fill="none" stroke={c.bg} strokeWidth="3" />
          <text x="24" y={h * 0.62} fontSize={h * 0.15} fontWeight="700" letterSpacing="-4" fill={c.ink}>MONSOON</text>
          <text x="24" y={h * 0.76} fontSize={h * 0.15} fontWeight="700" letterSpacing="-4" fill={c.ink}>SOUND</text>
          <text x="26" y={h * 0.86} fontSize="12" fill={c.ink} letterSpacing="2">{(subtitle ?? "LIVE · 3 STAGES · 24 ACTS").toUpperCase()}</text>
          <line x1="24" x2={w - 24} y1={h * 0.9} y2={h * 0.9} stroke={c.ink} />
          <text x="24" y={h * 0.95} fontSize="10" fill={c.ink}>CAMPUS GROUNDS</text>
          <text x={w - 24} y={h * 0.95} fontSize="10" fill={c.ink} textAnchor="end">AUG 14—16</text>
        </g>
      )}
      {motif === "cafe" && (
        <g fontFamily={F} fill={c.ink}>
          <path d={`M${w / 2} ${h * 0.12} C ${w * 0.85} ${h * 0.2}, ${w * 0.8} ${h * 0.5}, ${w / 2} ${h * 0.58} C ${w * 0.2} ${h * 0.5}, ${w * 0.15} ${h * 0.2}, ${w / 2} ${h * 0.12} Z`} fill={c.accent} />
          <path d={`M${w / 2} ${h * 0.14} L ${w / 2} ${h * 0.56}`} stroke={c.bg} strokeWidth="3" />
          <text x={w / 2} y={h * 0.72} fontSize={h * 0.08} textAnchor="middle" fontWeight="600" letterSpacing="-1">{title.split("—")[0]?.trim() || title}</text>
          <text x={w / 2} y={h * 0.79} fontSize="12" textAnchor="middle" letterSpacing="3" opacity=".75">{(subtitle ?? "TEA · BAKES · SLOW MORNINGS").toUpperCase()}</text>
          <rect x="24" y={h - 60} width={w - 48} height="36" fill="none" stroke={c.ink} strokeOpacity=".4" />
          <text x={w / 2} y={h - 37} fontSize="11" textAnchor="middle">OPEN DAILY 8—8</text>
        </g>
      )}
      {motif === "wedding" && (
        <g fontFamily={F} fill={c.ink}>
          <rect x="22" y="22" width={w - 44} height={h - 44} fill="none" stroke={c.accent} />
          <rect x="30" y="30" width={w - 60} height={h - 60} fill="none" stroke={c.accent} strokeOpacity=".4" />
          <text x={w / 2} y={h * 0.3} fontSize="11" textAnchor="middle" letterSpacing="4">TOGETHER WITH THEIR FAMILIES</text>
          <text x={w / 2} y={h * 0.47} fontSize={h * 0.1} textAnchor="middle" fontStyle="italic">Meera</text>
          <text x={w / 2} y={h * 0.55} fontSize="16" textAnchor="middle" fill={c.accent}>&amp;</text>
          <text x={w / 2} y={h * 0.66} fontSize={h * 0.1} textAnchor="middle" fontStyle="italic">Arjun</text>
          <text x={w / 2} y={h * 0.8} fontSize="11" textAnchor="middle" letterSpacing="3">14 · 02 · 2027 — UDAIPUR</text>
        </g>
      )}
      {motif === "campus" && (
        <g fontFamily={F}>
          {Array.from({ length: 6 }).map((_, i) => <line key={i} x1={(w / 6) * i} x2={(w / 6) * i} y1="0" y2={h} stroke={c.soft} />)}
          <rect x="24" y="24" width="120" height="28" fill={c.accent} />
          <text x="32" y="43" fontSize="12" fontWeight="700" fill={c.bg}>RECRUITING</text>
          <text x="22" y={h * 0.42} fontSize={h * 0.17} fontWeight="700" fill={c.ink} letterSpacing="-5">JOIN</text>
          <text x="22" y={h * 0.58} fontSize={h * 0.17} fontWeight="700" fill={c.ink} letterSpacing="-5">THE</text>
          <text x="22" y={h * 0.74} fontSize={h * 0.17} fontWeight="700" fill={c.accent} letterSpacing="-5">CLUB</text>
          <text x="24" y={h - 30} fontSize="11" fill={c.ink}>{(subtitle ?? "Orientation week · Hall B").toUpperCase()}</text>
        </g>
      )}
      {motif === "type" && (
        <g fontFamily={F} fontWeight="700" letterSpacing="-4">
          {["NIGHT", "MARKET", "NIGHT", "MARKET"].map((t, i) => (
            <text key={i} x={i % 2 ? w - 20 : 20} y={h * 0.2 + i * h * 0.19} fontSize={h * 0.16} textAnchor={i % 2 ? "end" : "start"} fill={i === 1 ? c.accent : c.ink} opacity={i > 1 ? 0.25 : 1}>{t}</text>
          ))}
          <text x="22" y={h - 26} fontSize="11" fill={c.ink} letterSpacing="2" fontWeight="500">FRI—SUN · 6PM TILL LATE · 40 STALLS</text>
        </g>
      )}
    </svg>
  );
}
