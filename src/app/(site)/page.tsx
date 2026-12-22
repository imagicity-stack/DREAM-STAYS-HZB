import { Fragment } from "react";
import { Amenities } from "@/components/site/Amenities";
import { BookingSection } from "@/components/site/BookingSection";
import { Expand } from "@/components/site/Expand";
import { Explore } from "@/components/site/Explore";
import { OfferBanner } from "@/components/site/Extras";
import { Gallery } from "@/components/site/Gallery";
import { Hero } from "@/components/site/Hero";
import { Lifestyle } from "@/components/site/Lifestyle";
import { Location } from "@/components/site/Location";
import { Marquee } from "@/components/site/Marquee";
import { Reviews } from "@/components/site/Reviews";
import { Rooms } from "@/components/site/Rooms";
import { Story } from "@/components/site/Story";
import type { SectionKey } from "@/content/collections";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

export const generateMetadata = () => pageMetadata("home", "/");

export default async function HomePage() {
  const site = await getSite();
  const h = site.headings;
  const p = site.placeholders;
  const featured = site.rooms.filter((r) => r.featured);
  const sections: Record<SectionKey, React.ReactNode> = {
    story: <><Story story={site.story} placeholders={p} /><Marquee words={site.story.marquee} /></>,
    rooms: <Rooms {...h.rooms} rooms={featured.length ? featured : site.rooms} placeholders={p} />,
    amenities: <Amenities {...h.amenities} items={site.amenities} />,
    lifestyle: <><Lifestyle heading={site.lifestyle.heading} intro={site.lifestyle.intro} items={site.experiences} placeholders={p} /><Expand lifestyle={site.lifestyle} placeholders={p} /></>,
    explore: <Explore {...h.explore} items={site.destinations} placeholders={p} />,
    gallery: <Gallery {...h.gallery} items={site.gallery} placeholders={p} limit={9} />,
    reviews: <Reviews heading={h.reviews.heading} items={site.reviews} />,
    booking: <BookingSection site={site} />,
    location: <Location {...h.location} contact={site.contact} placeholders={p} />,
  };
  return (
    <>
      <Hero hero={site.hero} placeholders={p} />
      <div id="after-hero" />
      <OfferBanner offers={site.offers} />
      {site.sections.map((key) => <Fragment key={key}>{sections[key]}</Fragment>)}
    </>
  );
}
