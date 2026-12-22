import { redirect } from "next/navigation";
import { PagesIndex } from "@/components/admin/ContentList";
import { SINGLETONS } from "@/content/collections";
import { can } from "@/lib/permissions";
import { requirePageStaff } from "@/server/session";

const TITLES: Record<string, string> = { websiteContent: "Homepage and pages", seoSettings: "Search and social", settings: "Website settings" };
export const metadata = { title: "Pages" };
export default async function Page({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const { role } = await requirePageStaff("dashboard", "limited");
  const asked = (await searchParams).group ?? "websiteContent";
  const group = Object.hasOwn(TITLES, asked) ? asked : "websiteContent";
  const items = SINGLETONS.filter((s) => s.collection === group && can(role, s.capability, s.level ?? "manage")).map(({ id, label, description }) => ({ id, label, description }));
  if (!items.length) redirect("/admin/no-access");
  return <PagesIndex key={group} title={TITLES[group]!} groups={[{ collection: group, items }]} />;
}
