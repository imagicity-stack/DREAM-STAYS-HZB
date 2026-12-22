import { notFound } from "next/navigation";
import { Editor } from "@/components/admin/Editor";
import { singletonDef } from "@/content/collections";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

const FOLDERS: Record<string, string> = { hero: "homepage/hero", story: "homepage/story", footer: "branding" };
export const metadata = { title: "Edit page" };
export default async function Page({ params }: { params: Promise<{ collection: string; id: string }> }) {
  const { collection, id } = await params;
  const def = singletonDef(collection, id);
  if (!def) notFound();
  const { role } = await requirePageStaff(def.capability, def.level ?? "manage");
  return <Editor key={`${collection}/${id}`} collection={collection} id={id} label={def.label} description={def.description} fields={def.fields} previewPath={def.previewPath} backHref={collection === "websiteContent" ? "/admin/pages" : `/admin/pages?group=${collection}`} singleton readOnly={false} folder={FOLDERS[id] ?? "homepage/banners"} canMedia={can(role, "content", "view")} />;
}
