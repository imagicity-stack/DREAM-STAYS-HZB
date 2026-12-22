import { Suspense } from "react";
import { Shell } from "@/components/admin/Shell";
import { requirePageStaff } from "@/server/session";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const staff = await requirePageStaff("dashboard", "limited");
  return <Suspense><Shell staff={staff}>{children}</Shell></Suspense>;
}
