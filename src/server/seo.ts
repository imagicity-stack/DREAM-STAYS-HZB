import "server-only";
import type { Metadata } from "next";
import type { SiteData } from "@/lib/site-types";
import { isProductionSite, siteUrl } from "./env";
import { getSite } from "./site";

export async function pageMetadata(key: string, path: string, override: { title?: string; description?: string; image?: string; noindex?: boolean } = {}): Promise<Metadata> {
  const site = await getSite();
  const seo = site.seo[key] ?? site.seo.home!;
  const title = override.title ?? seo.title;
  const description = override.description ?? seo.description;
  const image = override.image ?? seo.image?.srcs.at(-1)?.url ?? "/opengraph-image";
  const hidden = override.noindex || site.preview || !isProductionSite();
  return {
    title, description,
    alternates: { canonical: path },
    robots: hidden ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: { type: "website", siteName: "Dream Stays", locale: "en_IN", title, description, url: path, images: [{ url: image }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    ...(site.footer.favicon ? { icons: { icon: site.footer.favicon.srcs[0]!.url } } : {}),
  };
}

/** Lodging data built only from details the owner has published. */
export function lodgingJsonLd(site: SiteData): string {
  const { contact } = site;
  const photos = site.rooms.flatMap((r) => r.gallery).slice(0, 5).map((m) => m.srcs.at(-1)!.url);
  const real = site.amenities.filter((a) => !a.sample);
  const data = {
    "@context": "https://schema.org", "@type": "LodgingBusiness", name: "Dream Stays", url: siteUrl(), description: site.seo.home!.description,
    ...(contact.address ? { address: { "@type": "PostalAddress", streetAddress: contact.address, addressLocality: "Hazaribagh", addressRegion: "Jharkhand", addressCountry: "IN" } } : {}),
    ...(contact.latitude !== null && contact.longitude !== null ? { geo: { "@type": "GeoCoordinates", latitude: contact.latitude, longitude: contact.longitude } } : {}),
    ...(contact.phone ? { telephone: contact.phone } : {}), ...(contact.email ? { email: contact.email } : {}),
    ...(contact.checkIn ? { checkinTime: contact.checkIn } : {}), ...(contact.checkOut ? { checkoutTime: contact.checkOut } : {}),
    ...(photos.length ? { image: photos } : {}),
    ...(real.length ? { amenityFeature: real.map((a) => ({ "@type": "LocationFeatureSpecification", name: a.label, value: true })) } : {}),
    ...(contact.instagram || contact.facebook ? { sameAs: [contact.instagram, contact.facebook].filter(Boolean) } : {}),
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
