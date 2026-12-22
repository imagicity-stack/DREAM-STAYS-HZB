"use client";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SiteData } from "@/lib/site-types";
import { cx } from "@/lib/format";
import { Frame, type Tone } from "./Frame";
import { Guides } from "./Guides";
import { Heading } from "./Heading";
import { MagneticLink } from "./Magnetic";
import { useScene } from "./useScene";

/** Guide positions for each slide. The grid re-measures the picture as it changes. */
const GRIDS = [{ x: [6, 71], y: [21, 79] }, { x: [6, 58], y: [30, 79] }, { x: [6, 82], y: [16, 79] }];
const TONES: Tone[] = ["forest", "dusk", "clay"];
const HOLD = 7000;

export function Hero({ hero, placeholders }: { hero: SiteData["hero"]; placeholders: boolean }) {
  const slides = hero.slides.length ? hero.slides : [{ id: "empty", caption: "", desktop: null, mobile: null, video: null }];
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const root = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState(1);

  useEffect(() => {
    // Reduced motion starts paused. The controls still move between photos.
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const frame = requestAnimationFrame(() => { if (query.matches) setPlaying(false); });
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (!playing || slides.length < 2) return;
    const t = setTimeout(() => { if (!document.hidden) setIndex((i) => (i + 1) % slides.length); }, HOLD);
    return () => clearTimeout(t);
  }, [index, playing, slides.length]);
  useEffect(() => {
    const t = setTimeout(() => setLoaded(slides.length), 2500);
    return () => clearTimeout(t);
  }, [slides.length]);

  useScene(root, "(min-width: 768px)", (gsap, _st, el) => {
    gsap.to("[data-hero-text]", { yPercent: -16, opacity: 0.2, ease: "none", scrollTrigger: { trigger: el, start: "top top", end: "bottom 25%", scrub: true } });
  });

  const grid = GRIDS[index % GRIDS.length]!;
  return (
    <section ref={root} aria-label="Welcome" className="relative isolate h-svh min-h-[36rem] overflow-hidden bg-forest-deep text-ivory">
      {slides.map((s, i) => (
        <div key={s.id} aria-hidden={i !== index} className={cx("absolute inset-0 transition-opacity duration-[1400ms]", i === index ? "opacity-100" : "opacity-0")}>
          {i < loaded || i === index ? (
            <div className={cx("absolute inset-0", i === index && playing && "hero-zoom")}>
              <div className="absolute inset-0 hidden md:block"><Frame slot="heroDesktop" media={s.desktop ?? s.mobile} tone={TONES[i % 3]} view={i} fill priority={i === 0} /></div>
              <div className="absolute inset-0 md:hidden"><Frame slot="heroMobile" media={s.mobile ?? s.desktop} tone={TONES[i % 3]} view={i} fill priority={i === 0} /></div>
              {s.video && i === index ? <Frame slot="heroDesktop" media={s.video} fill className="!absolute inset-0" /> : null}
            </div>
          ) : null}
        </div>
      ))}
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(15_28_21/0.82),rgb(15_28_21/0.28)_52%,rgb(15_28_21/0.42))]" />
      <Guides x={grid.x} y={grid.y} draw={false} className="!text-gold opacity-70 max-md:[&>.v:nth-child(2)]:hidden max-md:[&>.n:nth-child(n+7)]:hidden" />

      <div data-hero-text className="absolute inset-x-0 bottom-[21%] pl-[calc(6%+clamp(0.9rem,1.6vw,1.75rem))] pr-5">
        <Heading as="h1" hero text={hero.heading} className="display" />
        <div className="hero-soft mt-6 flex max-w-5xl flex-col gap-6 pb-6 lg:flex-row lg:items-end lg:gap-14">
          <p className="max-w-[27rem] text-[1.05rem] leading-relaxed text-ivory/95">{hero.intro}</p>
          <div className="flex flex-wrap gap-3">
            <MagneticLink href="#rooms" className="btn btn-light">{hero.primaryLabel}</MagneticLink>
            <MagneticLink href="#booking" className="btn btn-line">{hero.secondaryLabel}</MagneticLink>
          </div>
        </div>
      </div>

      <div className="hero-soft absolute inset-x-0 bottom-0 flex h-[21%] items-start justify-between gap-4 pl-[calc(6%+clamp(0.9rem,1.6vw,1.75rem))] pr-[var(--gutter)] pt-4 text-[0.95rem]">
        <p>{hero.location}{placeholders && !slides[index]!.desktop ? <span className="block text-ivory/80">Photo space: {slides[index]!.caption || "hero"}, 16:9 and 9:16</span> : slides[index]!.caption ? <span className="block text-ivory/80">{slides[index]!.caption}</span> : null}</p>
        <a href="#after-hero" className="absolute bottom-5 left-1/2 hidden h-12 w-10 -translate-x-1/2 place-items-center md:grid" aria-label="Scroll to the next section"><span className="cue block h-10 w-px bg-gold" /></a>
        {slides.length > 1 ? (
          <div className="flex items-center gap-1">
            <button type="button" className="grid size-11 place-items-center" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause the slides" : "Play the slides"}>{playing ? <Pause size={17} aria-hidden /> : <Play size={17} aria-hidden />}</button>
            <button type="button" className="min-h-11 whitespace-nowrap px-2 tabular-nums" onClick={() => setIndex((index + 1) % slides.length)} aria-label={`Photo ${index + 1} of ${slides.length}. Show the next one`}>{index + 1} / {slides.length}</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
