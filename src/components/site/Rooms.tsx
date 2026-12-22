"use client";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomView } from "@/lib/site-types";
import { Frame, type Tone } from "./Frame";
import { Heading } from "./Heading";
import { roomFacts } from "./room-facts";
import { useScene } from "./useScene";

const TONES: Tone[] = ["sand", "sage", "clay", "dusk"];


/**
 * The colour flip at 0:08 in the reference. The page turns forest green and
 * rooms travel sideways: pinned to the scroll on desktop, native swipe elsewhere.
 */
export function Rooms({ heading, intro, rooms, placeholders }: { heading: string; intro: string; rooms: RoomView[]; placeholders: boolean }) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const trigger = useRef<{ start: number; end: number } | null>(null);
  const [current, setCurrent] = useState(0);

  const offset = useCallback((i: number) => {
    const el = track.current?.children[i] as HTMLElement | undefined;
    const first = track.current?.children[0] as HTMLElement | undefined;
    return el && first ? el.offsetLeft - first.offsetLeft : 0;
  }, []);

  useScene(root, "(min-width: 1024px) and (min-height: 620px)", (gsap, ST, el) => {
    const list = track.current!;
    const travel = () => Math.max(0, list.scrollWidth - el.clientWidth);
    if (rooms.length < 2 || travel() < 40) return;
    el.dataset.pinned = "true";
    list.scrollLeft = 0;
    const st = ST.create({
      trigger: el, start: "top top", end: () => `+=${travel()}`, pin: true, scrub: true, invalidateOnRefresh: true, anticipatePin: 1,
      animation: gsap.to(list, { x: () => -travel(), ease: "none" }),
      onRefresh: (self) => { trigger.current = { start: self.start, end: self.end }; },
      onUpdate: (self) => {
        const x = self.progress * travel();
        let near = 0;
        for (let i = 0; i < rooms.length; i++) if (offset(i) - 80 <= x) near = i;
        setCurrent(self.progress > 0.985 ? rooms.length - 1 : near);
      },
    });
    trigger.current = { start: st.start, end: st.end };
    return () => { delete el.dataset.pinned; trigger.current = null; };
  }, [rooms.length]);

  useEffect(() => {
    const list = track.current;
    if (!list) return;
    const onScroll = () => {
      if (trigger.current) return;
      let near = 0;
      for (let i = 0; i < rooms.length; i++) if (offset(i) - list.clientWidth * 0.4 <= list.scrollLeft) near = i;
      setCurrent(near);
    };
    list.addEventListener("scroll", onScroll, { passive: true });
    return () => list.removeEventListener("scroll", onScroll);
  }, [offset, rooms.length]);

  const go = (i: number) => {
    const target = Math.max(0, Math.min(rooms.length - 1, i));
    const behavior = document.documentElement.classList.contains("motion") ? "smooth" : "auto";
    if (trigger.current) scrollTo({ top: Math.min(trigger.current.end - 2, trigger.current.start + offset(target)), behavior });
    else track.current?.scrollTo({ left: offset(target), behavior });
    setCurrent(target);
  };

  return (
    <section id="rooms" ref={root} aria-label="Accommodation" className="group relative overflow-hidden bg-forest text-ivory data-[pinned=true]:flex data-[pinned=true]:h-svh data-[pinned=true]:flex-col data-[pinned=true]:justify-center data-[pinned=true]:pt-[var(--header)]">
      <div className="gutter flex flex-wrap items-end justify-between gap-6 pb-9 pt-20 lg:pt-24 group-data-[pinned=true]:pb-7 group-data-[pinned=true]:pt-0">
        <Heading text={heading} className="title group-data-[pinned=true]:text-[clamp(2.4rem,7.4vh,4.6rem)]" />
        <div className="flex max-w-md flex-col gap-5">
          {intro ? <p data-reveal>{intro}</p> : null}
          {rooms.length > 1 ? (
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Previous room" disabled={current === 0} onClick={() => go(current - 1)} className="btn btn-line !min-h-12 !px-0 w-12"><ArrowLeft size={19} aria-hidden /></button>
              <button type="button" aria-label="Next room" disabled={current === rooms.length - 1} onClick={() => go(current + 1)} className="btn btn-line !min-h-12 !px-0 w-12"><ArrowRight size={19} aria-hidden /></button>
              <p className="ml-3 tabular-nums" aria-live="polite">{current + 1} of {rooms.length}</p>
            </div>
          ) : null}
        </div>
      </div>
      {rooms.length ? (
        <ul ref={track} tabIndex={-1} className="gutter flex snap-x snap-mandatory scroll-px-[var(--gutter)] overflow-x-auto pb-16 [scrollbar-width:none] group-data-[pinned=true]:w-max group-data-[pinned=true]:snap-none group-data-[pinned=true]:overflow-visible group-data-[pinned=true]:pb-10">
          {rooms.map((room, i) => (
            <li key={room.id} onFocus={() => { if (trigger.current && i !== current) go(i); }} className="relative w-[86vw] shrink-0 snap-start pr-6 last:pr-0 sm:w-[70vw] lg:w-[72vw] lg:pr-0">
              <article className="lg:grid lg:grid-cols-[1.5fr_1fr]">
                <Link href={room.sample ? "/stay" : `/stay/${room.slug}`} tabIndex={-1} aria-hidden className="group/img relative block overflow-hidden lg:h-[min(54vh,34rem)]">
                  <div className="h-full transition-transform duration-[1.4s] ease-(--ease-arrive) group-hover/img:scale-[1.04]">
                    <Frame slot="room" media={room.gallery[0]} tone={TONES[i % 4]} view={i + 1} className="lg:!aspect-auto lg:h-full" decorative label={placeholders && !room.gallery[0] && "Photo space: room, 4:3"} />
                  </div>
                </Link>
                <div className="relative flex flex-col gap-5 pt-6 lg:px-[clamp(1.5rem,2.4vw,3rem)] lg:pt-0">
                  <div>
                    {room.sample ? <p className="small mb-2 inline-block bg-gold px-2 py-0.5 text-forest-deep">Sample listing, not on the live site</p> : null}
                    <h3 className="heading">{room.name}</h3>
                    <p className="mt-2 text-ivory/90">{room.shortDescription}</p>
                  </div>
                  <dl className="dashed-rows closed text-gold">
                    {roomFacts(room).map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-2"><dt className="text-ivory/80">{k}</dt><dd className="text-right text-ivory">{v}</dd></div>)}
                  </dl>
                  {room.amenities.length ? <p className="small text-ivory/85">{room.amenities.slice(0, 5).map((a) => a.label).join(", ")}</p> : null}
                  <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3">
                    {room.sample ? null : <Link href={`/stay/${room.slug}`} className="btn btn-light">View Details<span className="sr-only"> of {room.name}</span></Link>}
                    <Link href={room.sample ? "/book" : `/book?room=${room.id}`} className="link">Enquire<span className="sr-only"> about {room.name}</span></Link>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <div className="gutter pb-24"><p className="lead max-w-xl">Room details are on their way. Tell us your dates and party size, and we will describe what suits you.</p><Link href="#booking" className="btn btn-light mt-7">Ask about a stay</Link></div>
      )}
    </section>
  );
}
