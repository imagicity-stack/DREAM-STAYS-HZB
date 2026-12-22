import type { SiteData } from "@/lib/site-types";
import { Enquiry } from "./Enquiry";
import { Guides } from "./Guides";
import { Heading } from "./Heading";

export function BookingSection({ site, initialRoom, as = "h2" }: { site: SiteData; initialRoom?: string; as?: "h1" | "h2" }) {
  const h = site.headings.booking;
  return (
    <section id="booking" aria-label="Booking enquiry" className="relative bg-forest text-ivory">
      <Guides x={[4]} y={[]} className="!text-gold hidden opacity-50 lg:block" />
      <div className="gutter relative grid gap-12 py-20 lg:grid-cols-[4fr_6fr] lg:gap-[7vw] lg:py-32 lg:pl-[calc(4%+3rem)]">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <Heading as={as} text={h.heading} className="title" />
          <p data-reveal className="lead mt-6 max-w-md">{h.intro}</p>
          <p className="mt-6 max-w-md text-ivory/85">{site.confirmationNote}</p>
        </div>
        <Enquiry
          rooms={site.rooms.filter((r) => !r.sample).map((r) => ({ id: r.id, name: r.name }))} initialRoom={initialRoom} note={site.confirmationNote}
          contact={{ phone: site.contact.phone, whatsapp: site.contact.whatsapp }} rules={{ maxNights: site.booking.maxNights, maxAdvanceDays: site.booking.maxAdvanceDays }}
        />
      </div>
    </section>
  );
}
