import { Location } from "@/components/site/Location";
import { MessageForm } from "@/components/site/SimpleForms";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

export const generateMetadata = () => pageMetadata("contact", "/contact");

export default async function ContactPage() {
  const site = await getSite();
  return (
    <div className="pt-[var(--header)]">
      <Location as="h1" {...site.headings.location} contact={site.contact} placeholders={site.placeholders} />
      <section aria-labelledby="write" className="gutter grid gap-12 py-20 lg:grid-cols-[5fr_7fr] lg:py-32">
        <div><h2 id="write" className="title text-forest">Write to us</h2><p className="lead mt-6 max-w-sm">For a question that is not about dates. To ask about a stay, use the booking form so we can check the rooms.</p></div>
        <MessageForm />
      </section>
    </div>
  );
}
