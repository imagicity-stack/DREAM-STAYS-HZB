import { Movements } from "@/components/admin/Property";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Check-ins and check-outs" };
export default async function Page() {
  await requirePageStaff("bookings", "view");
  return <Movements />;
}
