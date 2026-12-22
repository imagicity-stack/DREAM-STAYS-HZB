"use client";
import { useRef } from "react";
import type { SiteData } from "@/lib/site-types";
import { Frame } from "./Frame";
import { Guides } from "./Guides";
import { useScene } from "./useScene";

/**
 * The centre cell opening up, as at 0:12 in the reference. A framed photo
 * grows to fill the screen, holds its line of text, then lets the page go on.
 */
export function Expand({ lifestyle, placeholders }: { lifestyle: SiteData["lifestyle"]; placeholders: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  useScene(root, "(min-width: 768px)", (gsap, _st, el) => {
    el.dataset.scene = "on";
    const tl = gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true } });
    tl.fromTo("[data-window]", { clipPath: "inset(24% 30% 24% 30%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.62 })
      .fromTo("[data-photo]", { scale: 0.82 }, { scale: 1, duration: 0.62 }, 0)
      .fromTo("[data-line]", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.2 }, 0.58)
      .to({}, { duration: 0.18 });
    return () => { delete el.dataset.scene; };
  });
  const media = lifestyle.expandVideo ?? lifestyle.expandImage;
  return (
    <div ref={root} className="group relative data-[scene=on]:h-[230vh]">
      <div className="relative h-[82svh] overflow-hidden group-data-[scene=on]:sticky group-data-[scene=on]:top-0 group-data-[scene=on]:h-svh">
        <Guides x={[30, 70]} y={[24, 76]} draw={false} className="hidden group-data-[scene=on]:block" />
        <div data-window className="absolute inset-0 overflow-hidden">
          <div data-photo className="absolute inset-0"><Frame slot="banner" media={media} tone="dusk" view={1} fill label={placeholders && !media && "Photo space: wide view, 21:9"} /></div>
          <div className="absolute inset-0 bg-[linear-gradient(to_top,rgb(15_28_21/0.72),transparent_60%)]" />
          <p data-line className="title absolute bottom-[12%] left-[var(--gutter)] right-[var(--gutter)] max-w-[15ch] text-ivory">{lifestyle.expandLine}</p>
        </div>
      </div>
    </div>
  );
}
