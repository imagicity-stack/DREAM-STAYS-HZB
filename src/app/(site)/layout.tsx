import { MobileBook, PreviewBar } from "@/components/site/Extras";
import { Footer } from "@/components/site/Footer";
import { Header } from "@/components/site/Header";
import { Intro } from "@/components/site/Intro";
import { Motion } from "@/components/site/Motion";
import { lodgingJsonLd } from "@/server/seo";
import { getSite } from "@/server/site";

/** A slow safety net. Publishing refreshes pages straight away. */
export const revalidate = 600;

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite();
  return (
    <div id="top">
      <a href="#main" className="btn btn-light fixed left-3 top-3 z-[100] -translate-y-24 focus:translate-y-0">Skip to content</a>
      <Intro />
      <Motion />
      <Header logo={site.footer.logo} announcement={site.announcement} />
      <main id="main" tabIndex={-1} className="relative z-10 bg-ivory outline-none">{children}</main>
      <Footer site={site} />
      <MobileBook />
      {site.preview ? <PreviewBar /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: lodgingJsonLd(site) }} />
    </div>
  );
}
