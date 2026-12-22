import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/env";
import { getSite } from "@/server/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSite();
  const paths = [
    "/", "/our-story", "/stay", "/experiences", "/gallery", "/contact", "/book",
    ...site.rooms.filter((r) => !r.sample).map((r) => `/stay/${r.slug}`),
    ...Object.entries(site.policies).filter(([, p]) => p.ownerApproved).map(([id]) => `/policies/${id}`),
  ];
  return paths.map((p) => ({ url: `${siteUrl()}${p === "/" ? "" : p}` }));
}
