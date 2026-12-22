import { Bookings } from "@/components/admin/Bookings";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "All bookings" };
export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { role } = await requirePageStaff("bookings", "view");
  return <Bookings status={(await searchParams).status} canExport={can(role, "exports", "manage")} canCreate={can(role, "bookings", "manage")} />;
}
