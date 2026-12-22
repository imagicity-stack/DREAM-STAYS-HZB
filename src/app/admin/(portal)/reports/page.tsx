import { Reports } from "@/components/admin/Finance";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Revenue report" };
export default async function Page() {
  await requirePageStaff("revenue", "view");
  return <Reports />;
}
