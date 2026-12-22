import { BookingSection } from "@/components/site/BookingSection";
import { pageMetadata } from "@/server/seo";
import { getSite } from "@/server/site";

export const generateMetadata = () => pageMetadata("home", "/book", { title: "Check Availability | Dream Stays Hazaribagh", description: "Choose your dates, see which rooms are free at Dream Stays in Hazaribagh and send a booking enquiry." });

export default async function BookPage({ searchParams }: { searchParams: Promise<{ room?: string | string[] }> }) {
  const [{ room }, site] = await Promise.all([searchParams, getSite()]);
  return <div className="pt-[var(--header)]"><BookingSection as="h1" site={site} initialRoom={typeof room === "string" ? room : undefined} /></div>;
}
