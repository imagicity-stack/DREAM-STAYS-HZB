import type { AmenityView } from "@/lib/site-types";
import { Heading } from "./Heading";
import { AmenityIcon } from "./icons";

function Group({ title, items }: { title: string; items: AmenityView[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-4 font-medium text-forest">{title}</h3>
      <ul className="dashed-rows closed text-earth">
        {items.map((a, i) => (
          <li key={a.id} className="flex items-center gap-5 py-4">
            <span data-icon style={{ "--delay": `${i * 70}ms` } as React.CSSProperties} className="text-forest"><AmenityIcon name={a.icon} /></span>
            <span className="text-charcoal"><span className="text-[1.15rem]">{a.label}</span>{a.note ? <span className="small block text-charcoal/80">{a.note}</span> : null}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Amenities({ heading, intro, items }: { heading: string; intro: string; items: AmenityView[] }) {
  if (!items.length) return null;
  const sample = items.some((a) => a.sample);
  return (
    <section id="amenities" aria-label="Amenities" className="gutter grid gap-12 py-24 lg:grid-cols-[5fr_7fr] lg:gap-20 lg:py-40">
      <div className="lg:sticky lg:top-32 lg:self-start">
        <Heading text={heading} className="title text-forest" />
        {intro ? <p data-reveal className="lead mt-6 max-w-md">{intro}</p> : null}
        {sample ? <p className="small mt-6 max-w-sm bg-sage-pale p-4">Sample list. Each amenity appears on the live site only after the owner confirms it.</p> : null}
      </div>
      <div className="grid gap-12 sm:grid-cols-2 sm:gap-10">
        <Group title="Shared across the home" items={items.filter((a) => a.scope === "shared")} />
        <Group title="In the rooms" items={items.filter((a) => a.scope === "room")} />
      </div>
    </section>
  );
}
