import Link from "next/link";
import type { SiteData } from "@/lib/site-types";
import { whatsappText, whatsappUrl } from "@/lib/whatsapp";
import { NAV_LINKS } from "./nav-links";
import { Guides } from "./Guides";

export function Footer({ site }: { site: SiteData }) {
  const { contact } = site;
  const touch: [string, string][] = [];
  if (contact.phone) touch.push([contact.phone, `tel:${contact.phone.replace(/[^\d+]/g, "")}`]);
  if (contact.email) touch.push([contact.email, `mailto:${contact.email}`]);
  if (contact.whatsapp) touch.push(["WhatsApp", whatsappUrl(contact.whatsapp, whatsappText({}))]);
  if (contact.instagram) touch.push(["Instagram", contact.instagram]);
  if (contact.facebook) touch.push(["Facebook", contact.facebook]);
  return (
    <footer className="z-0 overflow-hidden bg-forest-deep text-ivory lg:sticky lg:bottom-0 [@media(max-height:760px)]:!static">
      <Guides x={[33.33, 66.66]} y={[62]} draw={false} className="!text-gold hidden opacity-40 lg:block" />
      <div className="gutter relative grid gap-12 pb-12 pt-20 sm:grid-cols-2 lg:grid-cols-3 lg:gap-0 lg:pt-28">
        <div className="lg:pr-10"><p className="heading max-w-[12ch]">{site.footer.line}</p><Link href="/book" className="btn btn-light mt-8">Book Your Stay</Link></div>
        <nav aria-label="Footer" className="lg:px-10"><ul className="grid grid-cols-2 gap-x-6 gap-y-1">{NAV_LINKS.map(([label, href]) => <li key={label}><Link href={href} className="nav-link inline-block min-h-9">{label}</Link></li>)}</ul></nav>
        <div className="space-y-5 lg:pl-10">
          {contact.address ? <address className="whitespace-pre-line not-italic">{contact.address}</address> : <p>Hazaribagh, Jharkhand, India</p>}
          <ul className="space-y-1">{touch.map(([label, href]) => <li key={label}><a href={href} className="nav-link inline-block min-h-9 break-all" {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{label}</a></li>)}</ul>
        </div>
      </div>
      <p aria-hidden className="relative select-none whitespace-nowrap text-center font-serif text-[21.5vw] leading-[0.82] tracking-[-0.045em] text-ivory">Dream <em>Stays</em></p>
      <div className="gutter small relative flex flex-wrap items-center justify-between gap-x-8 gap-y-3 pb-24 pt-10 sm:pb-8">
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {Object.entries(site.policies).map(([id, p]) => <li key={id}><Link href={`/policies/${id}`} className="nav-link inline-block min-h-9">{p.title}</Link></li>)}
          <li><Link href="/review" className="nav-link inline-block min-h-9">Leave a review</Link></li>
        </ul>
        <a href="#top" className="nav-link inline-block min-h-9">Back to Top</a>
      </div>
    </footer>
  );
}
