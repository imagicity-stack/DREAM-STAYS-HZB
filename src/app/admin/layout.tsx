import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Staff portal | Dream Stays", template: "%s | Dream Stays staff" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return children;
}
