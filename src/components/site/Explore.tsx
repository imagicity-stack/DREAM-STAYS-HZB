"use client";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { DestinationView } from "@/lib/site-types";
import { cx } from "@/lib/format";
import { Frame, type Tone } from "./Frame";
import { Heading } from "./Heading";

const TONES: Tone[] = ["sage", "forest", "dusk", "clay", "sand"];

/** A pinned photo changes as each place passes, or when it is hovered or focused. */
export function Explore({ heading, intro, items, placeholders }: { heading: string; intro: string; items: DestinationView[]; placeholders: boolean }) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!list.current) return;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.find((e) => e.isIntersecting);
      if (hit) setActive(Number((hit.target as HTMLElement).dataset.index));
    }, { rootMargin: "-48% 0px -48% 0px" });
    list.current.querySelectorAll("[data-index]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items.length]);
  if (!items.length) return null;
  return (
    <section id="explore" aria-label="Explore Hazaribagh" className="gutter grid py-24 lg:grid-cols-[5fr_6fr] lg:gap-[8vw] lg:py-36">
      <div className="hidden lg:block">
        <div className="sticky top-28 h-[min(74vh,44rem)] overflow-hidden">
          {items.map((d, i) => (
            <div key={d.id} aria-hidden className={cx("absolute inset-0 transition-[clip-path] duration-[900ms] ease-(--ease-curtain)", i <= active ? "[clip-path:inset(0)]" : "[clip-path:inset(100%_0_0_0)]")}>
              <Frame slot="destination" media={d.image} tone={TONES[i % 5]} view={i} fill decorative label={placeholders && !d.image && `Photo space: ${d.name}`} />
            </div>
          ))}
        </div>
      </div>
      <div>
        <Heading text={heading} className="title text-forest" />
        <p data-reveal className="lead mt-6 max-w-lg">{intro}</p>
        <ul ref={list} className="dashed-rows closed mt-14 text-earth lg:mt-24">
          {items.map((d, i) => (
            <li key={d.id} data-index={i} onPointerEnter={(e) => { if (e.pointerType === "mouse") setActive(i); }} onFocus={() => setActive(i)} className="py-8 lg:py-10">
              <div className="mb-5 lg:hidden"><Frame slot="exterior" media={d.image} tone={TONES[i % 5]} view={i} label={placeholders && !d.image && `Photo space: ${d.name}`} /></div>
              <h3 className={cx("heading transition-colors duration-500", i === active ? "text-forest" : "text-forest lg:text-forest/75")}>{d.name}</h3>
              <p className="mt-3 max-w-lg text-charcoal">{d.intro}</p>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-charcoal">
                <a href={d.mapsUrl} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1 text-forest">Directions<span className="sr-only"> to {d.name} on Google Maps, opens a new tab</span><ArrowUpRight size={16} aria-hidden /></a>
                {d.travelNote ? <span>{d.travelNote}</span> : null}
                {d.sample ? <span className="small bg-sage-pale px-2 py-0.5">Details to verify</span> : null}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
