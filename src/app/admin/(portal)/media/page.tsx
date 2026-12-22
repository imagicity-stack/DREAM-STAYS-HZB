import { MediaLibrary } from "@/components/admin/Media";
import { listEntries } from "@/server/content";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Media library" };
export default async function Page() {
  await requirePageStaff("content", "manage");
  const rooms = await listEntries("rooms").catch(() => []);
  return <MediaLibrary roomFolders={rooms.map((r) => `rooms/${r.id}`)} />;
}
