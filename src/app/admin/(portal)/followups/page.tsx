import { FollowUps } from "@/components/admin/Customers";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Follow-ups" };
export default async function Page() {
  await requirePageStaff("bookings", "view");
  return <FollowUps />;
}
