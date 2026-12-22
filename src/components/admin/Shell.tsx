"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/format";
import { can, ROLE_LABELS } from "@/lib/permissions";
import type { StaffSession } from "@/lib/types";
import { ADMIN_NAV } from "./nav";
import { signOutStaff } from "./sign-out";

export function Shell({ staff, children }: { staff: StaffSession; children: React.ReactNode }) {
  const pathname = usePathname();
  const group = useSearchParams().get("group");
  const dialog = useRef<HTMLDialogElement>(null);
  const [leaving, setLeaving] = useState(false);
  const here = group ? `${pathname}?group=${group}` : pathname;
  useEffect(() => dialog.current?.close(), [here]);
  const nav = (
    <nav aria-label="Staff portal" className="space-y-5 pb-10">
      {ADMIN_NAV.map((g) => {
        const items = g.items.filter((i) => can(staff.role, i.capability, i.level));
        return items.length ? (
          <div key={g.group}><p className="mb-1 px-3 text-[0.85rem] text-gold">{g.group}</p><ul>{items.map((i) => <li key={i.href}><Link href={i.href} aria-current={i.href === here ? "page" : undefined} className={cx("block px-3 py-1.5 hover:bg-white/10", i.href === here && "bg-ivory text-forest hover:bg-ivory")}>{i.label}</Link></li>)}</ul></div>
        ) : null;
      })}
    </nav>
  );
  const foot = (
    <div className="border-t border-white/20 px-3 py-4 text-[0.9rem]"><p>{staff.name}</p><p className="text-ivory/75">{ROLE_LABELS[staff.role]}</p><div className="mt-2 flex gap-5"><Link href="/" className="underline">View site</Link><button type="button" disabled={leaving} className="underline" onClick={() => { setLeaving(true); void signOutStaff(); }}>Sign out</button></div></div>
  );
  return (
    <div className="admin min-h-svh bg-ivory lg:grid lg:grid-cols-[15.5rem_1fr]">
      <a href="#content" className="abtn fixed left-2 top-2 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>
      <aside className="sticky top-0 hidden h-svh flex-col bg-forest text-ivory lg:flex"><p className="px-6 py-5 font-serif text-[1.7rem]">Dream <em>Stays</em></p><div className="min-h-0 grow overflow-y-auto px-3">{nav}</div><div className="px-3">{foot}</div></aside>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-forest px-4 py-2 text-ivory lg:hidden"><p className="font-serif text-[1.5rem]">Dream <em>Stays</em></p><button type="button" className="grid size-11 place-items-center" aria-label="Open menu" onClick={() => dialog.current?.showModal()}><Menu aria-hidden /></button></div>
      <dialog ref={dialog} aria-label="Menu" className="locks h-dvh w-[min(20rem,90vw)] overflow-y-auto bg-forest p-3 text-ivory backdrop:bg-black/50"><div className="flex justify-end"><button type="button" className="grid size-11 place-items-center" aria-label="Close menu" onClick={() => dialog.current?.close()}><X aria-hidden /></button></div>{nav}{foot}</dialog>
      <main id="content" tabIndex={-1} className="min-w-0 px-4 py-7 outline-none sm:px-8 lg:px-10 lg:py-9">{children}</main>
    </div>
  );
}
