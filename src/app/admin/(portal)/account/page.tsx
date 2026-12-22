import { Account } from "@/components/admin/Administration";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "My account" };
export default async function Page() {
  return <Account staff={await requirePageStaff("dashboard", "limited")} />;
}
