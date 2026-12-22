"use client";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import type { ReviewView } from "@/lib/site-types";
import { Frame } from "./Frame";
import { Heading } from "./Heading";

export function Reviews({ heading, items }: { heading: string; items: ReviewView[] }) {
  const [i, setI] = useState(0);
  const r = items[i];
  if (!r) return null;
  const size = r.text.length > 280 ? "text-[clamp(1.35rem,1.1rem+1.1vw,2rem)]" : "text-[clamp(1.7rem,1.2rem+2.2vw,3.3rem)]";
  return (
    <section id="reviews" aria-label="Guest reviews" className="gutter bg-sage text-forest-deep">
      <div className="grid gap-10 py-20 lg:grid-cols-[1fr_2.4fr] lg:py-32">
        <div className="flex flex-col justify-between gap-8">
          <Heading text={heading} className="heading" />
          {items.length > 1 ? (
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-line !min-h-12 w-12 !px-0" aria-label="Previous review" onClick={() => setI((i - 1 + items.length) % items.length)}><ArrowLeft size={19} aria-hidden /></button>
              <button type="button" className="btn btn-line !min-h-12 w-12 !px-0" aria-label="Next review" onClick={() => setI((i + 1) % items.length)}><ArrowRight size={19} aria-hidden /></button>
            </div>
          ) : null}
        </div>
        <figure key={r.id} aria-live="polite" className="quote-in relative lg:min-h-[24rem]">
          <span aria-hidden className="block h-[0.42em] font-serif text-[clamp(9rem,19vw,19rem)] leading-[0.86] text-ivory">“</span>
          {r.sample ? <p className="small relative mb-4 inline-block bg-gold px-2 py-0.5">Development example, not a guest review</p> : null}
          <blockquote className={`relative font-serif leading-[1.16] ${size}`}>{r.text}</blockquote>
          <figcaption className="mt-8 flex items-center gap-4">
            {r.portrait ? <div className="w-14"><Frame slot="portrait" media={r.portrait} className="rounded-full" /></div> : null}
            <span><span className="block font-medium">{r.guestName}</span><span className="block">{r.stayDate}, via {r.source}</span></span>
            <span className="ml-auto tabular-nums">{r.rating} out of 5</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
