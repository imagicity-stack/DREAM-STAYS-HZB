import { Expand } from "@/components/site/Expand";
import { Reasons } from "@/components/site/Lifestyle";
import { Marquee } from "@/components/site/Marquee";
import { Story } from "@/components/site/Story";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

export const generateMetadata = () => pageMetadata("our-story", "/our-story");

export default async function StoryPage() {
  const site = await getSite();
  return (
    <div className="pt-[var(--header)]">
      <Story as="h1" story={site.story} placeholders={site.placeholders} />
      <Marquee words={site.story.marquee} />
      <Reasons items={site.experiences} />
      <Expand lifestyle={site.lifestyle} placeholders={site.placeholders} />
    </div>
  );
}
