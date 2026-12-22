import { Dashboard } from "@/components/admin/Dashboard";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Dashboard" };
export default async function Page() {
  return <Dashboard name={(await requirePageStaff("dashboard", "limited")).name} />;
}
