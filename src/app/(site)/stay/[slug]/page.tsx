import Link from "next/link";
import { notFound } from "next/navigation";
import { Frame } from "@/components/site/Frame";
import { AmenityIcon } from "@/components/site/icons";
import { RoomGallery } from "@/components/site/RoomGallery";
import { roomFacts } from "@/components/site/room-facts";
import { formatDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import { siteUrl } from "@/server/env";
import { pageMetadata } from "@/server/seo";
import { getSite, publishedRoomSlugs } from "@/server/site";

type Props = { params: Promise<{ slug: string }> };
const find = async (params: Props["params"]) => {
  const { slug } = await params;
  const site = await getSite();
  return { site, room: site.rooms.find((r) => r.slug === slug && !r.sample) };
};

export async function generateStaticParams() {
  return (await publishedRoomSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { room } = await find(params);
  if (!room) return { title: "Room not found | Dream Stays", robots: { index: false } };
  return pageMetadata("stay", `/stay/${room.slug}`, { title: `${room.name} | Dream Stays Hazaribagh`, description: room.shortDescription.slice(0, 170), image: room.gallery[0]?.srcs.at(-1)?.url });
}

export default async function RoomPage({ params }: Props) {
  const { site, room } = await find(params);
  if (!room) notFound();
  const jsonLd = {
    "@context": "https://schema.org", "@type": "HotelRoom", name: room.name, description: room.shortDescription, url: `${siteUrl()}/stay/${room.slug}`,
    occupancy: { "@type": "QuantitativeValue", maxValue: room.capacity, unitText: "guests" }, bed: room.bedSetup,
    ...(room.floorArea ? { floorSize: { "@type": "QuantitativeValue", value: room.floorArea, unitCode: "FTK" } } : {}),
    ...(room.gallery.length ? { image: room.gallery.map((g) => g.srcs.at(-1)!.url) } : {}),
  };
  const rates: [string, string][] = [];
  if (room.baseRate) rates.push(["Standard night", inr(room.baseRate)]);
  if (room.weekendRate) rates.push(["Weekend night", inr(room.weekendRate)]);
  for (const s of room.seasons) rates.push([`${s.name}, ${formatDate(s.from, { day: "numeric", month: "short" })} to ${formatDate(s.to, { day: "numeric", month: "short" })}`, inr(s.rate)]);
  return (
    <article className="pt-[var(--header)]">
      {room.gallery.length ? <RoomGallery images={room.gallery} name={room.name} /> : <Frame slot="banner" tone="sand" view={1} label={site.placeholders && "Photo space: room gallery"} />}
      <div className="gutter grid gap-14 py-16 lg:grid-cols-[6fr_4fr] lg:gap-[8vw] lg:py-28">
        <div>
          <p><Link href="/stay" className="link">All rooms</Link></p>
          <h1 className="title mt-6 text-forest">{room.name}</h1>
          <p className="lead mt-6 max-w-2xl">{room.shortDescription}</p>
          {room.description ? <div className="mt-8 max-w-2xl space-y-4">{room.description.split(/\n{2,}/).map((t, i) => <p key={i}>{t}</p>)}</div> : null}
          {room.amenities.length ? <><h2 className="heading mt-14 text-forest">In this room</h2><ul className="mt-5 grid gap-x-10 gap-y-4 sm:grid-cols-2">{room.amenities.map((a) => <li key={a.label} className="flex items-center gap-4"><span className="text-forest"><AmenityIcon name={a.icon} size={23} /></span>{a.label}</li>)}</ul></> : null}
        </div>
        <aside className="lg:sticky lg:top-28 lg:self-start" aria-label="Room facts and rates">
          <dl className="dashed-rows closed text-earth">{[...roomFacts(room).filter(([k]) => k !== "From"), ...(room.minNights > 1 ? [["Minimum stay", `${room.minNights} nights`] as [string, string]] : []), ...rates].map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3.5 text-charcoal"><dt>{k}</dt><dd className="text-right">{v}</dd></div>)}</dl>
          {rates.length ? null : <p className="mt-5">Rates on request. Send your dates and the property will confirm.</p>}
          <Link href={`/book?room=${room.id}`} className="btn btn-solid mt-8 w-full">Check dates for this room</Link>
        </aside>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </article>
  );
}
