import Link from "next/link";
import { Gallery } from "@/components/site/Gallery";
import { Heading } from "@/components/site/Heading";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

export const generateMetadata = () => pageMetadata("gallery", "/gallery");

export default async function GalleryPage() {
  const site = await getSite();
  return (
    <div className="pt-[var(--header)]">
      {site.gallery.length ? <Gallery as="h1" {...site.headings.gallery} items={site.gallery} placeholders={site.placeholders} /> : (
        <div className="gutter py-32"><Heading as="h1" text={site.headings.gallery.heading} className="title text-forest" /><p className="lead mt-8">Photographs of the home are coming soon.</p><Link href="/book" className="btn btn-solid mt-8">Ask about a stay</Link></div>
      )}
    </div>
  );
}
