import { notFound, redirect } from "next/navigation";
import { ContentList } from "@/components/admin/ContentList";
import { COLLECTIONS } from "@/content/collections";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

export const metadata = { title: "Content" };
export default async function Page({ params, searchParams }: { params: Promise<{ collection: string }>; searchParams: Promise<{ open?: string }> }) {
  const { collection } = await params;
  const def = Object.hasOwn(COLLECTIONS, collection) ? COLLECTIONS[collection] : undefined;
  if (!def) notFound();
  const { role } = await requirePageStaff(def.capability, "view");
  const { open } = await searchParams;
  if (typeof open === "string" && /^[\w-]{1,100}$/.test(open)) redirect(`/admin/content/${collection}/${open}`);
  return <ContentList key={collection} collection={collection} label={def.label} singular={def.singular} description={def.description} titleField={def.titleField} canManage={can(role, def.capability, "manage")} />;
}
