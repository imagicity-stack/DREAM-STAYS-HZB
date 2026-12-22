import { Guests } from "@/components/admin/Customers";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Guests" };
export default async function Page() {
  const { role } = await requirePageStaff("bookings", "view");
  return <Guests canExport={can(role, "exports", "manage")} />;
}
