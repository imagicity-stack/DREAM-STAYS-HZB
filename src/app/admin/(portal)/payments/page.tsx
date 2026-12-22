import { Payments } from "@/components/admin/Finance";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Payments" };
export default async function Page() {
  const { role } = await requirePageStaff("revenue", "view");
  return <Payments canExport={can(role, "exports", "manage")} />;
}
