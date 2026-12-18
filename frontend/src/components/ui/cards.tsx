import { useState, type ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CardItem {
  id: string | number;
  title: string;
  subtitle: string;
  imageUrl?: string;
  artwork?: ReactNode;
  href: string;
  onSelect?: (() => void) | undefined;
}

export interface HoverRevealCardsProps {
  items: CardItem[];
  className?: string;
  cardClassName?: string;
}

export default function HoverRevealCards({ items, className, cardClassName }: HoverRevealCardsProps) {
  const [active, setActive] = useState<string | number | null>(null);
  const hasActive = items.some((item) => item.id === active);
  return <ul className={cn("hover-reveal-grid", className)} data-active={hasActive}
    onPointerLeave={(event) => { if (event.pointerType === "mouse") setActive(null); }} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setActive(null);
    }} onKeyDown={(event) => { if (event.key === "Escape") setActive(null); }}>
    {items.map((item) => <li key={item.id} data-highlighted={active === item.id}>
      <a href={item.href} className={cn("hover-reveal-card", cardClassName)}
        onClick={(event) => { if (item.onSelect) { event.preventDefault(); item.onSelect(); } }}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setActive(item.id); }}
        onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setActive(item.id); }}>
        <div className="hover-reveal-art" aria-hidden="true">
          {item.artwork ?? <img src={item.imageUrl} alt="" loading="lazy" decoding="async" />}
        </div>
        <div className="hover-reveal-scrim" />
        <div className="hover-reveal-copy">
          <p>{item.subtitle}</p>
          <h3>{item.title}</h3>
          <span className="hover-reveal-open">View details <ArrowUpRight size={17} aria-hidden="true" /></span>
        </div>
      </a>
    </li>)}
  </ul>;
}
