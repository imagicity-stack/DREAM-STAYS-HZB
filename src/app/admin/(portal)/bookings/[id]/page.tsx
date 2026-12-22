import { notFound } from "next/navigation";
import { BookingDetail } from "@/components/admin/BookingDetail";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Booking" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { role } = await requirePageStaff("bookings", "view");
  const { id } = await params;
  if (!/^[\w-]{1,60}$/.test(id)) notFound();
  return <BookingDetail key={id} id={id} canManage={can(role, "bookings", "manage")} />;
}
