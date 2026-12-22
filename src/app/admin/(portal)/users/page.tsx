import { Users } from "@/components/admin/Administration";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Users" };
export default async function Page() {
  return <Users me={(await requirePageStaff("users", "manage")).uid} />;
}
