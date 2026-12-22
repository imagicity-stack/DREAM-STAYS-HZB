"use client";
import { useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/clock";
import type { ContactView } from "@/lib/site-types";
import { whatsappText, whatsappUrl } from "@/lib/whatsapp";
import { Heading } from "./Heading";

export function Location({ heading, intro, contact, placeholders, as = "h2" }: { heading: string; intro: string; contact: ContactView; placeholders: boolean; as?: "h1" | "h2" }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "300px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  const directions = contact.directionsUrl || (contact.latitude !== null && contact.longitude !== null ? `https://www.google.com/maps/dir/?api=1&destination=${contact.latitude},${contact.longitude}` : "");
  const rows: [string, React.ReactNode][] = [];
  if (contact.address) rows.push(["Address", <address key="a" className="whitespace-pre-line not-italic">{contact.address}</address>]);
  if (contact.phone) rows.push(["Phone", <a key="p" className="link" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a>]);
  if (contact.whatsapp) rows.push(["WhatsApp", <a key="w" className="link" target="_blank" rel="noopener noreferrer" href={whatsappUrl(contact.whatsapp, whatsappText({}))}>{contact.whatsapp}</a>]);
  if (contact.email) rows.push(["Email", <a key="e" className="link break-all" href={`mailto:${contact.email}`}>{contact.email}</a>]);
  if (contact.checkIn) rows.push(["Check-in", `From ${formatClock(contact.checkIn)}`]);
  if (contact.checkOut) rows.push(["Check-out", `By ${formatClock(contact.checkOut)}`]);
  if (contact.instagram) rows.push(["Instagram", <a key="i" className="link" href={contact.instagram} target="_blank" rel="noopener noreferrer">Follow Dream Stays</a>]);
  if (contact.facebook) rows.push(["Facebook", <a key="f" className="link" href={contact.facebook} target="_blank" rel="noopener noreferrer">Follow Dream Stays</a>]);

  return (
    <section id="location" aria-label="Location" className="grid lg:grid-cols-[5fr_7fr]">
      <div className="gutter py-20 lg:py-32">
        <Heading as={as} text={heading} className="title text-forest" />
        <p data-reveal className="lead mt-6 max-w-md">{intro || "Dream Stays is in Hazaribagh, Jharkhand."}</p>
        {rows.length ? <dl className="dashed-rows closed mt-10 max-w-lg text-earth">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 py-4 text-charcoal"><dt className="text-charcoal/80">{k}</dt><dd>{v}</dd></div>)}</dl>
          : <p className="mt-8 max-w-md bg-sage-pale p-5">{placeholders ? "Address, phone and map appear here once the owner approves them in Settings." : "Send an enquiry and we will share the address and directions with you."}</p>}
        {directions ? <a href={directions} target="_blank" rel="noopener noreferrer" className="btn btn-solid mt-8">Get Directions</a> : null}
      </div>
      <div ref={box} className="relative min-h-[24rem] overflow-hidden bg-sage-pale lg:min-h-0">
        {contact.mapEmbedUrl ? (near ? <iframe title="Map showing Dream Stays" src={contact.mapEmbedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" className="absolute inset-0 h-full w-full border-0" /> : null)
          : <div className="slot tone-sage" style={{ "--zoom": "130%" } as React.CSSProperties}>{placeholders ? <span className="absolute bottom-4 left-5 z-10 text-[0.85rem]">Map space: add the Google Maps embed link in Settings</span> : null}</div>}
      </div>
    </section>
  );
}
