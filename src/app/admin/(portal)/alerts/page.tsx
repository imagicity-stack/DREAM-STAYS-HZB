import { Alerts } from "@/components/admin/Administration";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Alerts" };
export default async function Page() {
  await requirePageStaff("dashboard", "limited");
  return <Alerts />;
}
