"use client";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { GalleryView } from "@/lib/site-types";
import type { SlotName } from "@/content/media-config";
import { cx } from "@/lib/format";
import { Frame, type Tone } from "./Frame";
import { Heading } from "./Heading";
import { useScene } from "./useScene";

const TONES: Tone[] = ["sand", "forest", "sage", "clay", "dusk"];
const SHAPES: SlotName[] = ["galleryA", "galleryB", "galleryC", "galleryB", "galleryA", "galleryC", "galleryB", "galleryA", "galleryB"];
const FAN = [0, -1, 1, -2, 2, -3, 3];

/** The stack of photos at 0:01.3 in the reference, dealt out by the scroll. */
function Fan({ items }: { items: GalleryView[] }) {
  const root = useRef<HTMLDivElement>(null);
  const cards = FAN.slice(0, Math.max(3, Math.min(7, items.length)));
  useScene(root, "(min-width: 640px)", (gsap, _st, el) => {
    gsap.fromTo(el.querySelectorAll("[data-card]"), { x: 0, xPercent: 0, scale: 0.9 }, {
      x: 0, xPercent: (_i, card: HTMLElement) => Number(card.dataset.card) * 62, scale: 1, ease: "none",
      scrollTrigger: { trigger: el, start: "top 88%", end: "top 22%", scrub: 0.4 },
    });
  });
  return (
    <div ref={root} aria-hidden="true" className="relative mx-auto mb-14 hidden h-[clamp(14rem,24vw,26rem)] w-full overflow-hidden sm:block">
      {cards.map((pos, i) => {
        const size = 100 - Math.abs(pos) * 15;
        return (
          <div key={pos} data-card={pos} className="absolute left-1/2 top-1/2" style={{ width: "clamp(12rem,21vw,23rem)", marginLeft: "calc(clamp(12rem,21vw,23rem) / -2)", height: `${size}%`, marginTop: `calc(clamp(14rem,24vw,26rem) * ${-size / 200})`, zIndex: 10 - Math.abs(pos), transform: `translateX(${pos * 62}%)` }}>
            <Frame slot="galleryC" media={items[i % items.length]?.image} tone={TONES[i % 5]} view={i} fill decorative sizes="25vw" />
          </div>
        );
      })}
    </div>
  );
}

export function Gallery({ heading, intro, items, placeholders, as = "h2", limit }: { heading: string; intro: string; items: GalleryView[]; placeholders: boolean; as?: "h1" | "h2"; limit?: number }) {
  const [category, setCategory] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const categories = [...new Set(items.map((i) => i.category).filter(Boolean))];
  const shown = items.filter((i) => !category || i.category === category).slice(0, limit ?? items.length);

  useEffect(() => {
    if (open !== null && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);
  if (!items.length) return null;
  const step = (by: number) => setOpen((o) => (o === null ? o : (o + by + shown.length) % shown.length));
  const current = open === null ? null : shown[open];

  return (
    <section id="gallery" aria-label="Gallery" className="overflow-clip py-20 lg:py-32">
      <div className="gutter mb-10 text-center"><Heading as={as} text={heading} className="title mx-auto text-forest" />{intro ? <p data-reveal className="lead mx-auto mt-5 max-w-lg">{intro}</p> : null}</div>
      <Fan items={items} />
      {categories.length > 1 ? (
        <div role="group" aria-label="Filter photos" className="gutter mb-9 flex flex-wrap justify-center gap-x-7 gap-y-1">
          {["", ...categories].map((c) => <button key={c || "all"} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={cx("min-h-11 border-b border-transparent", category === c ? "border-forest text-forest" : "text-charcoal/80 hover:text-forest")}>{c || "All photos"}</button>)}
        </div>
      ) : null}
      <div
        className="gutter columns-2 gap-3 md:columns-3 md:gap-5 lg:px-[calc(var(--gutter)*1.4)]"
        onPointerMove={(e) => {
          const el = cursor.current;
          if (!el || e.pointerType !== "mouse") return;
          const over = (e.target as HTMLElement).closest("[data-photo-button]");
          el.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%) scale(${over ? 1 : 0})`;
        }}
        onPointerLeave={() => { if (cursor.current) cursor.current.style.transform += " scale(0)"; }}
      >
        {shown.map((g, i) => (
          <button key={g.id} type="button" data-photo-button onClick={(e) => { opener.current = e.currentTarget; setOpen(i); }} aria-label={`Open photo: ${g.caption}`} className={cx("group/p mb-3 block w-full break-inside-avoid text-left md:mb-5 [@media(hover:hover)]:cursor-none", i % 3 === 1 && "md:ml-auto md:w-[88%]")}>
            <span className="block" data-reveal-clip style={{ "--delay": `${(i % 3) * 110}ms` } as React.CSSProperties}>
              <span className="block"><span className="block transition-transform duration-[1.2s] ease-(--ease-arrive) group-hover/p:scale-[1.05]"><Frame slot={SHAPES[i % SHAPES.length]!} media={g.image} tone={TONES[(i * 2) % 5]} view={i} label={placeholders && !g.image && g.caption} decorative /></span></span>
            </span>
          </button>
        ))}
      </div>
      {limit && items.length > limit ? <p className="gutter mt-10 text-center"><Link href="/gallery" className="link">See every photo</Link></p> : null}
      <span ref={cursor} aria-hidden className="pointer-events-none fixed left-0 top-0 z-40 hidden size-20 scale-0 place-items-center rounded-full bg-forest text-[0.9rem] text-ivory transition-transform duration-200 ease-out [@media(hover:hover)]:grid">Open</span>

      <dialog
        ref={dialog} aria-label="Photo viewer" className="locks h-dvh w-full bg-forest-deep text-ivory"
        onClose={() => { setOpen(null); opener.current?.focus(); }}
        onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}
        onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={(e) => {
          const s = swipe.current;
          swipe.current = null;
          if (!s || e.pointerType === "mouse") return;
          const dx = e.clientX - s.x;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.4) step(dx < 0 ? 1 : -1);
        }}
      >
        {current ? (
          <div className="flex h-full touch-pan-y select-none flex-col">
            <div className="flex items-center justify-between py-3 pl-5 pr-3"><p className="tabular-nums">{open! + 1} / {shown.length}</p><button type="button" autoFocus onClick={() => dialog.current?.close()} className="grid size-12 place-items-center" aria-label="Close photo viewer"><X strokeWidth={1.3} aria-hidden /></button></div>
            <div key={current.id} className="quote-in relative mx-auto w-full min-h-0 max-w-7xl grow px-4">
              {current.image?.srcs.length ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={current.image.srcs.at(-1)!.url} srcSet={current.image.srcs.map((s) => `${s.url} ${s.w}w`).join(", ")} sizes="100vw" alt={current.image.alt} draggable={false} className="h-full w-full object-contain" />
              ) : <div className="mx-auto h-full max-w-3xl"><Frame slot="galleryB" tone={TONES[(open! * 2) % 5]} view={open!} fill label={placeholders && "Photo space: gallery"} /></div>}
            </div>
            <div className="flex items-center justify-between gap-4 px-3 py-4">
              <button type="button" onClick={() => step(-1)} className="grid size-12 shrink-0 place-items-center" aria-label="Previous photo"><ArrowLeft strokeWidth={1.3} aria-hidden /></button>
              <p aria-live="polite" className="text-center">{current.caption}</p>
              <button type="button" onClick={() => step(1)} className="grid size-12 shrink-0 place-items-center" aria-label="Next photo"><ArrowRight strokeWidth={1.3} aria-hidden /></button>
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}
