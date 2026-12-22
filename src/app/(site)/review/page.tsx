import { ReviewForm } from "@/components/site/SimpleForms";
import { pageMetadata } from "@/server/seo";

export const generateMetadata = () => pageMetadata("home", "/review", { title: "Leave a Review | Dream Stays", description: "Tell us about your stay at Dream Stays in Hazaribagh.", noindex: true });

export default function ReviewPage() {
  return (
    <section className="gutter grid gap-12 pb-28 pt-[calc(var(--header)+5rem)] lg:grid-cols-[5fr_7fr]">
      <div><h1 className="title text-forest">How was <em>your stay?</em></h1><p className="lead mt-6 max-w-sm">We verify each stay before a review goes on the site.</p></div>
      <ReviewForm />
    </section>
  );
}
