import Link from "next/link";
import { Amenities } from "@/components/site/Amenities";
import { Frame } from "@/components/site/Frame";
import { Heading } from "@/components/site/Heading";
import { roomFacts } from "@/components/site/room-facts";
import { cx } from "@/lib/format";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

export const generateMetadata = () => pageMetadata("stay", "/stay");

export default async function StayPage() {
  const site = await getSite();
  return (
    <div className="pt-[var(--header)]">
      <header className="gutter flex flex-wrap items-end justify-between gap-8 pb-14 pt-16 lg:pb-24 lg:pt-28">
        <Heading as="h1" text={site.headings.rooms.heading} className="title text-forest" />
        <p className="lead max-w-md">{site.headings.rooms.intro}</p>
      </header>
      {site.rooms.length ? (
        <div>
          {site.rooms.map((room, i) => (
            <article key={room.id} className={cx("grid lg:grid-cols-2", i % 2 ? "bg-sage-pale" : "")}>
              <div className={cx("relative", i % 2 === 1 && "lg:order-2")}><Frame slot="room" media={room.gallery[0]} tone={(["sand", "sage", "clay", "dusk"] as const)[i % 4]} view={i + 1} priority={i === 0} label={site.placeholders && !room.gallery[0] && "Photo space: room, 4:3"} className="lg:!aspect-auto lg:h-full lg:min-h-[36rem]" /></div>
              <div className="gutter flex flex-col justify-center gap-6 py-12 lg:py-20">
                {room.sample ? <p className="small self-start bg-gold px-2 py-0.5">Sample listing, not on the live site</p> : null}
                <h2 className="heading text-forest">{room.name}</h2>
                <p className="lead max-w-lg">{room.shortDescription}</p>
                <dl className="dashed-rows closed max-w-lg text-earth">{roomFacts(room).map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3 text-charcoal"><dt>{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
                <div className="flex flex-wrap items-center gap-6">
                  {room.sample ? null : <Link href={`/stay/${room.slug}`} className="btn btn-solid">View Details<span className="sr-only"> of {room.name}</span></Link>}
                  <Link href={room.sample ? "/book" : `/book?room=${room.id}`} className="link">Enquire<span className="sr-only"> about {room.name}</span></Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="gutter pb-28"><p className="lead max-w-xl">Room details are on their way. Tell us your dates and party size, and we will describe what suits you.</p><Link href="/contact" className="btn btn-solid mt-8">Contact the property</Link></div>}
      <Amenities {...site.headings.amenities} items={site.amenities} />
    </div>
  );
}
