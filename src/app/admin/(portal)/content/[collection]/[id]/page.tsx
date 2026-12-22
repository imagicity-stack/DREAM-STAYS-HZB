import { notFound } from "next/navigation";
import { Editor } from "@/components/admin/Editor";
import { COLLECTIONS } from "@/content/collections";
import { can } from "@/lib/permissions";
import { isMediaFolder } from "@/lib/media-folders";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Edit" };
export default async function Page({ params }: { params: Promise<{ collection: string; id: string }> }) {
  const { collection, id } = await params;
  const def = Object.hasOwn(COLLECTIONS, collection) ? COLLECTIONS[collection] : undefined;
  if (!def || !/^[\w-]{1,100}$/.test(id)) notFound();
  const { role } = await requirePageStaff(def.capability, id === "new" ? "manage" : "view");
  const folder = collection === "rooms" ? (id === "new" ? "rooms" : `rooms/${id}`) : isMediaFolder(collection) ? collection : "homepage/banners";
  return <Editor key={`${collection}/${id}`} collection={collection} id={id} label={def.singular} description={def.description} fields={def.fields} titleField={def.titleField} previewPath={def.previewPath({})} backHref={`/admin/content/${collection}`} singleton={false} readOnly={!can(role, def.capability, "manage")} folder={folder} canVerify={can(role, "bookings", "view")} canMedia={can(role, "content", "view")} />;
}
