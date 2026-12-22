import type { SiteData } from "@/lib/site-types";
import { Frame } from "./Frame";
import { Guides } from "./Guides";
import { Heading } from "./Heading";

/**
 * Checkerboard composition from 0:03.3 to 0:07.6 in the reference: one photo
 * in the top left cell, one in the bottom right, words in the open cells, and
 * the dashed grid with its nodes joining the two.
 */
export function Story({ story, placeholders, as = "h2" }: { story: SiteData["story"]; placeholders: boolean; as?: "h1" | "h2" }) {
  return (
    <section id="story" aria-label="Our Story" className="relative overflow-hidden">
      <div className="relative lg:grid lg:min-h-[62rem] lg:grid-cols-[30fr_40fr_30fr] lg:grid-rows-[46fr_54fr]">
        <Guides x={[30, 70]} y={[46]} className="hidden lg:block" />
        <div className="relative w-[68%] overflow-hidden lg:w-auto">
          <div className="h-full" data-reveal-clip><div className="h-full lg:absolute lg:inset-0"><div data-drift="4" className="h-full lg:absolute lg:inset-x-0 lg:-top-[8%] lg:h-[116%]">
            <div className="hidden h-full lg:block"><Frame slot="editorial" media={story.portrait} tone="sand" view={0} fill label={placeholders && !story.portrait && "Photo space: story portrait, 3:4"} /></div>
            <div className="lg:hidden"><Frame slot="editorial" media={story.portrait} tone="sand" view={0} label={placeholders && !story.portrait && "Photo space: story portrait, 3:4"} /></div>
          </div></div></div>
        </div>
        <div className="gutter py-14 lg:col-span-2 lg:flex lg:flex-col lg:justify-end lg:px-0 lg:pb-14 lg:pl-[clamp(1.5rem,3vw,3.5rem)] lg:pr-[var(--gutter)] lg:pt-36">
          <Heading as={as} text={story.heading} className="title max-w-[13ch] text-forest" />
        </div>
        <div className="gutter pb-14 lg:col-span-2 lg:px-0 lg:pb-24 lg:pt-14">
          <div data-reveal className="ml-auto max-w-[34rem] space-y-5 lg:mr-[clamp(1.5rem,4vw,5rem)]">
            {story.body.split(/\n{2,}/).map((p, i) => <p key={i} className="lead">{p}</p>)}
          </div>
        </div>
        <div className="relative ml-auto w-[84%] overflow-hidden lg:ml-0 lg:w-auto">
          <div className="h-full" data-reveal-clip style={{ "--delay": "180ms" } as React.CSSProperties}><div className="h-full lg:absolute lg:inset-0"><div data-drift="9" className="h-full lg:absolute lg:inset-x-0 lg:-top-[16%] lg:h-[132%]">
            <div className="hidden h-full lg:block"><Frame slot="exterior" media={story.landscape} tone="forest" view={1} fill label={placeholders && !story.landscape && "Photo space: the home, 16:9"} /></div>
            <div className="lg:hidden"><Frame slot="exterior" media={story.landscape} tone="forest" view={1} label={placeholders && !story.landscape && "Photo space: the home, 16:9"} /></div>
          </div></div></div>
        </div>
      </div>
    </section>
  );
}
