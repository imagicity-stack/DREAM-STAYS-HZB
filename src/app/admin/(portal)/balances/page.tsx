import { Balances } from "@/components/admin/Finance";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Outstanding balances" };
export default async function Page() {
  await requirePageStaff("revenue", "view");
  return <Balances />;
}
