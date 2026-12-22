"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/format";
import type { ResolvedMedia } from "@/lib/types";
import { Guides } from "./Guides";
import { NAV_LINKS } from "./nav-links";


export function Wordmark({ logo }: { logo?: ResolvedMedia | null }) {
  const src = logo?.srcs[0]?.url;
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="Dream Stays" className="h-9 w-auto" />;
  return <span className="font-serif text-[1.75rem] leading-none tracking-[-0.02em]">Dream <em>Stays</em></span>;
}

export function Header({ logo, announcement }: { logo: ResolvedMedia | null; announcement: { enabled: boolean; text: string; linkLabel: string; linkUrl: string } }) {
  const pathname = usePathname();
  const [solid, setSolid] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const overHero = pathname === "/" && !solid;

  useEffect(() => {
    const onScroll = () => setSolid(scrollY > innerHeight * 0.72);
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => dialog.current?.close(), [pathname]);

  const close = () => dialog.current?.close();
  return (
    <>
      {announcement.enabled && announcement.text ? (
        <p className="small relative z-50 bg-forest-deep px-5 py-2 text-center text-ivory">
          {announcement.text}{" "}
          {announcement.linkUrl && announcement.linkLabel ? <Link href={announcement.linkUrl} className="link ml-1">{announcement.linkLabel}</Link> : null}
        </p>
      ) : null}
      <header className={cx("sticky top-0 z-50 -mb-[var(--header)] h-[var(--header)] transition-colors duration-500", overHero ? "text-ivory" : "bg-ivory text-forest")}>
        <div className="gutter flex h-full items-center justify-between gap-6">
          <Link href="/" aria-label="Dream Stays, home"><Wordmark logo={logo} /></Link>
          <nav aria-label="Main" className="hidden items-center gap-7 text-[0.97rem] xl:flex">
            {NAV_LINKS.map(([label, href]) => (
              <Link key={label} href={href} className="nav-link" aria-current={href === pathname || (href === "/stay" && pathname.startsWith("/stay")) ? "page" : undefined}>{label}</Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/book" className={cx("btn hidden sm:inline-flex", overHero ? "btn-light" : "btn-solid")}>Book Your Stay</Link>
            <button type="button" className="grid size-12 place-items-center xl:hidden" aria-label="Open menu" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><Menu aria-hidden strokeWidth={1.4} /></button>
          </div>
        </div>
        <div className={cx("rule absolute inset-x-0 bottom-0 text-earth transition-opacity duration-500", overHero ? "opacity-0" : "opacity-50")} />
      </header>
      {/* A native modal dialog traps focus, closes on Escape and returns focus to the menu button. */}
      <dialog ref={dialog} aria-label="Menu" className="locks h-dvh w-full overflow-y-auto bg-forest text-ivory open:flex open:flex-col">
        <Guides x={[14]} y={[]} draw={false} className="!text-gold opacity-50" />
        <div className="gutter relative flex h-[var(--header)] shrink-0 items-center justify-between">
          <Wordmark />
          <button type="button" className="grid size-12 place-items-center" aria-label="Close menu" onClick={close}><X aria-hidden strokeWidth={1.4} /></button>
        </div>
        <nav aria-label="Main" className="relative flex grow flex-col justify-center gap-1 py-6 pl-[calc(14%+1.25rem)] pr-6">
          {NAV_LINKS.map(([label, href]) => <Link key={label} href={href} onClick={close} className="font-serif text-[clamp(2rem,8.4dvh,3.6rem)] leading-[1.12]">{label}</Link>)}
        </nav>
        <div className="relative pb-10 pl-[calc(14%+1.25rem)] pr-6"><Link href="/book" onClick={close} className="btn btn-light">Book Your Stay</Link></div>
      </dialog>
    </>
  );
}
