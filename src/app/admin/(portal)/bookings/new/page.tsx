import { NewBooking } from "@/components/admin/NewBooking";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "New booking" };
export default async function Page({ searchParams }: { searchParams: Promise<{ enquiry?: string }> }) {
  await requirePageStaff("bookings", "manage");
  const { enquiry } = await searchParams;
  return <NewBooking enquiryId={typeof enquiry === "string" && /^[\w-]{1,60}$/.test(enquiry) ? enquiry : undefined} />;
}
