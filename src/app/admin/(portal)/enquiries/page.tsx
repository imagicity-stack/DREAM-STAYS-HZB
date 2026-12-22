import { Enquiries } from "@/components/admin/Customers";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Enquiries" };
export default async function Page({ searchParams }: { searchParams: Promise<{ open?: string; status?: string }> }) {
  const { role } = await requirePageStaff("bookings", "view");
  const { open, status } = await searchParams;
  return <Enquiries key={open ?? ""} open={typeof open === "string" && /^[\w-]{1,60}$/.test(open) ? open : undefined} status={status} canExport={can(role, "exports", "manage")} />;
}
