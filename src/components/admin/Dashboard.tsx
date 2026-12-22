"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, formatDate, formatDateTime, monthStart, addMonths, todayAtProperty } from "@/lib/dates";
import { inr, plural } from "@/lib/format";
import { useLive } from "./live";
import { Label, Page, State, useApi } from "./ui";

interface Brief { id: string; guestName: string; arrival: string; departure: string; rooms: string }
interface Data {
  bookings: null | {
    enquiries: { total: number; fresh: number; pending: number; messages: number };
    confirmedStays: number; arrivals: Brief[]; departures: Brief[];
    availability: { id: string; name: string; free: number; total: number }[];
    occupancy: { occupied: number; sellable: number; rate: number | null };
    conversion: { unique: number; converted: number; rate: number | null };
    revenue?: { month: string; net: number }; outstanding?: number;
  };
  drafts: number | null;
  notifications: { id: string; title: string; link: string; createdAt: string; read: boolean }[];
  activity: { id: string; actorName: string; action: string; target: string; at: string; detail: string }[] | null;
}
const percent = (n: number | null) => (n === null ? "No data" : `${Math.round(n * 100)}%`);

const NAMES: Record<string, string> = { "payment.payment": "Payment recorded", "payment.refund": "Refund recorded", "login.success": "Signed in", "login.denied": "Sign-in refused", logout: "Signed out", "export.csv": "CSV exported", "booking.status": "Booking status changed" };
export const actionText = (a: string) => NAMES[a] ?? a.replace(/[._]/g, " ").replace(/^./, (c) => c.toUpperCase());

function Figure({ label, value, note, href }: { label: string; value: React.ReactNode; note?: string; href?: string }) {
  const inner = <><dt className="text-[0.9rem] text-charcoal/80">{label}</dt><dd className="font-serif text-[2.1rem] leading-tight text-forest tabular-nums">{value}</dd>{note ? <dd className="text-[0.85rem] text-charcoal/75">{note}</dd> : null}</>;
  return <div className="border-t border-[#cfc6b6] pt-3">{href ? <Link href={href} className="block hover:underline">{inner}</Link> : inner}</div>;
}
function Stays({ title, items, date, empty }: { title: string; items: Brief[]; date: "arrival" | "departure"; empty: string }) {
  return (
    <section><h2 className="mb-2 font-serif text-[1.5rem] text-forest">{title}</h2>
      {items.length ? <ul className="bg-white">{items.map((b) => <li key={b.id} className="border-b border-[#ebe5d9] last:border-0"><Link href={`/admin/bookings/${b.id}`} className="flex flex-wrap justify-between gap-x-4 p-3 hover:bg-sage-pale"><span>{b.guestName}<span className="block text-[0.88rem] text-charcoal/75">{b.rooms}</span></span><span>{formatDate(b[date], { weekday: "short", day: "numeric", month: "short" })}</span></Link></li>)}</ul> : <p className="bg-white p-4 text-charcoal/80">{empty}</p>}
    </section>
  );
}

export function Dashboard({ name }: { name: string }) {
  const today = todayAtProperty();
  const [from, setFrom] = useState(monthStart(today));
  const [to, setTo] = useState(addDays(addMonths(today, 1), -1));
  const tick = useLive();
  const valid = Boolean(from && to && from <= to);
  const { data, error, loading, reload } = useApi<Data>(valid ? `/api/admin/dashboard?from=${from}&to=${to}` : null, tick);
  const b = data?.bookings;
  return (
    <Page title={`Hello, ${name.split(" ")[0]}`} intro={formatDate(today, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      actions={b !== null ? <><Label text="From"><input type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></Label><Label text="To"><input type="date" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></Label></> : null}>
      {!valid ? <State error="Choose a start date that is before the end date." /> : null}
      <State loading={loading && !data} error={error} retry={reload} />
      {data ? (
        <div className="space-y-10" aria-busy={loading}>
          {b ? (
            <>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-4">
                <Figure label="Enquiries" value={b.enquiries.total} note={plural(b.enquiries.messages, "website message")} href="/admin/enquiries" />
                <Figure label="New" value={b.enquiries.fresh} href="/admin/enquiries?status=new_enquiry" />
                <Figure label="Pending" value={b.enquiries.pending} href="/admin/enquiries?status=pending_confirmation" />
                <Figure label="Confirmed stays" value={b.confirmedStays} note="Arriving in this period" />
                <Figure label="Occupancy" value={percent(b.occupancy.rate)} note={b.occupancy.sellable ? `${b.occupancy.occupied} of ${b.occupancy.sellable} sellable nights` : "No sellable nights in this period"} />
                <Figure label="Enquiries that became stays" value={percent(b.conversion.rate)} note={`${b.conversion.converted} of ${b.conversion.unique} unique enquiries`} />
                {b.revenue ? <Figure label="Recorded revenue" value={inr(b.revenue.net)} note={`${formatDate(b.revenue.month, { month: "long", year: "numeric" })}, after refunds`} href="/admin/reports" /> : null}
                {b.outstanding !== undefined ? <Figure label="Outstanding balances" value={inr(b.outstanding)} note="All confirmed stays" href="/admin/balances" /> : null}
              </dl>
              <div className="grid gap-8 xl:grid-cols-3">
                <Stays title="Arriving this week" items={b.arrivals} date="arrival" empty="No confirmed arrivals in the next seven days." />
                <Stays title="Leaving this week" items={b.departures} date="departure" empty="No checked-in guests are due to leave this week." />
                <section><h2 className="mb-2 font-serif text-[1.5rem] text-forest">Free tonight</h2>
                  {b.availability.length ? <ul className="bg-white">{b.availability.map((r) => <li key={r.id} className="flex justify-between border-b border-[#ebe5d9] p-3 last:border-0"><span>{r.name}</span><span className="tabular-nums">{r.free} of {r.total}</span></li>)}</ul> : <p className="bg-white p-4 text-charcoal/80">Publish a room to track availability.</p>}
                </section>
              </div>
            </>
          ) : null}
          {data.drafts !== null ? <p className="bg-white p-4">{data.drafts ? `${plural(data.drafts, "draft")} waiting to be published. ` : "Every saved change is published. "}<Link href="/admin/pages" className="underline">Open pages</Link></p> : null}
          <div className="grid gap-8 xl:grid-cols-2">
            <section><h2 className="mb-2 font-serif text-[1.5rem] text-forest">Alerts</h2>
              {data.notifications.length ? <ul className="bg-white">{data.notifications.map((n) => <li key={n.id} className="border-b border-[#ebe5d9] last:border-0"><Link href={n.link} className="flex flex-wrap justify-between gap-x-4 p-3 hover:bg-sage-pale"><span className={n.read ? "" : "font-medium"}>{n.title}{n.read ? "" : " (unread)"}</span><span className="text-[0.88rem] text-charcoal/75">{formatDateTime(n.createdAt)}</span></Link></li>)}</ul> : <p className="bg-white p-4 text-charcoal/80">No alerts yet.</p>}
            </section>
            {data.activity ? <section><h2 className="mb-2 font-serif text-[1.5rem] text-forest">Recent activity</h2>
              {data.activity.length ? <ul className="bg-white">{data.activity.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-x-4 border-b border-[#ebe5d9] p-3 last:border-0"><span>{actionText(a.action)}<span className="block text-[0.88rem] text-charcoal/75">{a.actorName}{a.detail ? `, ${a.detail}` : ""}</span></span><span className="text-[0.88rem] text-charcoal/75">{formatDateTime(a.at)}</span></li>)}</ul> : <p className="bg-white p-4 text-charcoal/80">Nothing recorded yet.</p>}
            </section> : null}
          </div>
        </div>
      ) : null}
    </Page>
  );
}
