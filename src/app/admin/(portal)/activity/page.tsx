import { ActivityLog } from "@/components/admin/Administration";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Activity log" };
export default async function Page() {
  await requirePageStaff("activity", "manage");
  return <ActivityLog />;
}
