import { CalendarView } from "@/components/admin/CalendarView";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Calendar" };
export default async function Page() {
  const { role } = await requirePageStaff("bookings", "view");
  return <CalendarView canBlock={can(role, "rooms", "manage")} />;
}
