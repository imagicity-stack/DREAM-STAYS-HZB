import type { Metadata, Viewport } from "next";
import { BOOT } from "@/components/site/Intro";
import { fontVars } from "@/lib/fonts";
import { siteUrl } from "@/server/env";
import "./globals.css";

export const metadata: Metadata = { metadataBase: new URL(siteUrl()), applicationName: "Dream Stays" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#253D32" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={fontVars} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: BOOT }} /></head>
      <body>{children}</body>
    </html>
  );
}
