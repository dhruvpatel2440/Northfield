import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Maximize2, X } from "lucide-react";
import type { ReadingScene } from "@/components/ui/reading-morph-card";
import { responsiveImage } from "@/lib/responsive-image";

export function ProjectGallery({ title, scenes }: { title: string; scenes: ReadingScene[] }) {
  const [selected, setSelected] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = scenes[selected]!;
  const move = (offset: number) => setSelected((index) => (index + offset + scenes.length) % scenes.length);
  return <section className="case-gallery" aria-label={`${title} project previews`}>
    <div className="case-gallery-heading"><span>Project preview</span><span aria-live="polite">{selected + 1} / {scenes.length}</span></div>
    <button type="button" className="case-gallery-open" aria-label={`Enlarge ${title} project preview`} onClick={() => { setExpanded(true); dialog.current?.showModal(); }}>
      <img key={scene.src} src={scene.src} {...responsiveImage(scene.src, "(max-width: 767px) 100vw, 90vw")} alt={scene.alt} decoding="async" loading="lazy" width={1536} height={960} />
      <span className="product-zoom-label"><Maximize2 size={16} aria-hidden /> Explore artwork</span>
    </button>
    <div className="case-gallery-footer">
      <p>{scene.alt}</p>
      {scenes.length > 1 && <div className="case-gallery-controls">
        <button type="button" aria-label="Previous project preview" onClick={() => move(-1)}><ArrowLeft size={18} aria-hidden /></button>
        <button type="button" aria-label="Next project preview" onClick={() => move(1)}><ArrowRight size={18} aria-hidden /></button>
      </div>}
    </div>
    <dialog ref={dialog} className="product-artwork-dialog case-gallery-dialog" aria-label={`${title} enlarged project preview`}
      onClose={() => setExpanded(false)}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      onKeyDown={(event) => { if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); } if (event.key === "ArrowRight") { event.preventDefault(); move(1); } }}>
      <div className="product-dialog-heading"><h2>{title}</h2><button type="button" aria-label="Close project preview" onClick={() => dialog.current?.close()}><X size={22} aria-hidden /></button></div>
      {expanded && <img src={scene.src} alt={scene.alt} decoding="async" />}
      <div className="case-gallery-footer"><p>{scene.alt}</p>{scenes.length > 1 && <div className="case-gallery-controls">
        <button type="button" aria-label="Previous enlarged preview" onClick={() => move(-1)}><ArrowLeft size={18} aria-hidden /></button>
        <button type="button" aria-label="Next enlarged preview" onClick={() => move(1)}><ArrowRight size={18} aria-hidden /></button>
      </div>}</div>
    </dialog>
  </section>;
}
