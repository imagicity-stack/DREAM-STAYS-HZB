import type { ExperienceView } from "@/lib/site-types";
import { cx } from "@/lib/format";
import { Frame, type Tone } from "./Frame";
import { Heading } from "./Heading";

const TONES: Tone[] = ["sand", "clay", "sage", "dusk"];
/** Each moment sits in a different cell, so the day drifts across the page. */
const SPOTS = [
  { photo: "lg:col-start-1 lg:col-span-5", text: "lg:col-start-7 lg:col-span-5 lg:self-end", slot: "lifestyle" },
  { photo: "lg:col-start-6 lg:col-span-7 lg:row-start-1", text: "lg:col-start-1 lg:col-span-4 lg:row-start-1 lg:self-center", slot: "exterior" },
  { photo: "lg:col-start-3 lg:col-span-4", text: "lg:col-start-8 lg:col-span-4 lg:self-start", slot: "editorial" },
  { photo: "lg:col-start-5 lg:col-span-8 lg:row-start-1", text: "lg:col-start-1 lg:col-span-3 lg:row-start-1 lg:self-end", slot: "banner" },
] as const;

export function Lifestyle({ heading, intro, items, placeholders, as = "h2" }: { heading: string; intro: string; items: ExperienceView[]; placeholders: boolean; as?: "h1" | "h2" }) {
  const day = items.filter((i) => i.kind === "day");
  return (
    <section id="lifestyle" aria-label="Lifestyle" className="gutter pb-24 pt-20 lg:pb-32 lg:pt-28">
      <div className="mb-16 flex flex-wrap items-end justify-between gap-8 lg:mb-28">
        <Heading as={as} text={heading} className="title text-forest" />
        <p data-reveal className="lead max-w-md">{intro}</p>
      </div>
      <ol className="space-y-20 lg:space-y-32">
        {day.map((m, i) => {
          const s = SPOTS[i % SPOTS.length]!;
          return (
            <li key={m.id} className="grid gap-6 lg:grid-cols-12 lg:gap-x-8">
              <div className={s.photo} data-reveal-clip><div><Frame slot={s.slot} media={m.image} tone={TONES[i % 4]} view={i + 2} label={placeholders && !m.image && `Photo space: ${m.title.toLowerCase()}`} /></div></div>
              <div className={cx("relative", s.text)} data-reveal>
                <h3 className="heading text-forest">{m.title}</h3>
                {m.moment ? <p className="mt-1 text-earth-ink">{m.moment}</p> : null}
                <p className="mt-4 max-w-md">{m.body}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Reasons({ items }: { items: ExperienceView[] }) {
  const list = items.filter((i) => i.kind === "reason");
  if (!list.length) return null;
  return (
    <section aria-label="Reasons to visit" className="gutter bg-sage-pale py-20 lg:py-28">
      <ul className="dashed-rows closed text-earth">
        {list.map((r) => (
          <li key={r.id} className="grid gap-2 py-7 md:grid-cols-[2fr_3fr] md:items-baseline md:gap-10">
            <h3 className="heading text-forest">{r.title}</h3>
            <p className="lead text-charcoal">{r.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
