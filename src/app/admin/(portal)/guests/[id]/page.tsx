import { notFound } from "next/navigation";
import { GuestDetail } from "@/components/admin/Customers";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Guest" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePageStaff("bookings", "view");
  const { id } = await params;
  if (!/^[\w-]{1,60}$/.test(id)) notFound();
  return <GuestDetail key={id} id={id} />;
}
