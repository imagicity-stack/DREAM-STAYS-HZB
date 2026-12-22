import { Expand } from "@/components/site/Expand";
import { Explore } from "@/components/site/Explore";
import { Lifestyle, Reasons } from "@/components/site/Lifestyle";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

export const generateMetadata = () => pageMetadata("experiences", "/experiences");

export default async function ExperiencesPage() {
  const site = await getSite();
  return (
    <div className="pt-[var(--header)]">
      <Lifestyle as="h1" heading={site.lifestyle.heading} intro={site.lifestyle.intro} items={site.experiences} placeholders={site.placeholders} />
      <Expand lifestyle={site.lifestyle} placeholders={site.placeholders} />
      <Reasons items={site.experiences} />
      <Explore {...site.headings.explore} items={site.destinations} placeholders={site.placeholders} />
    </div>
  );
}
