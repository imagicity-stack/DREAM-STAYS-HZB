import { BlockDates } from "@/components/admin/Property";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Block dates" };
export default async function Page() {
  await requirePageStaff("rooms", "manage");
  return <BlockDates />;
}
