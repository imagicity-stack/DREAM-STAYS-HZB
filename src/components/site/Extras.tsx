"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cx } from "@/lib/format";
import type { OfferView } from "@/lib/site-types";
import { Frame } from "./Frame";

/** Phone booking button. It steps aside over the hero, the form and the footer. */
export function MobileBook() {
  const pathname = usePathname();
  const [show, setShow] = useState(false);
  useEffect(() => {
    const blocked = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) blocked.add(e.target); else blocked.delete(e.target);
      setShow(blocked.size === 0);
    });
    document.querySelectorAll("#booking, footer, section[aria-label='Welcome']").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);
  if (pathname === "/book") return null;
  return (
    <div className={cx("fixed inset-x-0 bottom-0 z-40 bg-ivory/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[transform,visibility] duration-500 ease-(--ease-arrive) sm:hidden", show ? "translate-y-0" : "invisible translate-y-full")}>
      <Link href={pathname === "/" ? "#booking" : "/book"} className="btn btn-solid w-full">Book Your Stay</Link>
    </div>
  );
}

export function PreviewBar() {
  return <p className="small fixed bottom-3 left-3 z-[70] bg-gold px-4 py-2 text-forest-deep">Private preview with drafts. <a href="/api/preview?off=1" className="underline">Leave preview</a></p>;
}

export function OfferBanner({ offers }: { offers: OfferView[] }) {
  const o = offers[0];
  if (!o) return null;
  return (
    <aside aria-label="Current offer" className="relative isolate overflow-hidden bg-earth-ink text-ivory">
      {o.image ? <><div className="absolute inset-0 -z-20"><Frame slot="banner" media={o.image} fill decorative /></div><div className="absolute inset-0 -z-10 bg-forest-deep/70" /></> : null}
      <div className="gutter flex flex-wrap items-center justify-between gap-6 py-10"><div><p className="heading">{o.title}</p>{o.description ? <p className="mt-2 max-w-xl">{o.description}</p> : null}</div><Link href="/book" className="btn btn-light">Check your dates</Link></div>
    </aside>
  );
}
