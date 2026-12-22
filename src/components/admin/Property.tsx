"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, formatDate, todayAtProperty } from "@/lib/dates";
import { STATUS_LABELS } from "@/lib/booking-status";
import type { Booking } from "@/lib/types";
import { BlockForm } from "./BlockForm";
import { useLive } from "./live";
import { Label, Page, State, Tag, useApi } from "./ui";

export function BlockDates() {
  const today = todayAtProperty();
  const { data, error, loading, reload } = useApi<{ rooms: { id: string; name: string; unitLabels: string[] }[] }>(`/api/admin/calendar?from=${today}&to=${addDays(today, 1)}`);
  return (
    <Page title="Block dates" intro="Close a room for a while, or open it again. Nights with a confirmed stay cannot be blocked." actions={<Link className="abtn" href="/admin/calendar">Open calendar</Link>}>
      <State loading={loading} error={error} retry={reload} empty={data && !data.rooms.length ? "Publish a room first." : false} />
      {data?.rooms.length ? <div className="max-w-xl bg-white p-6"><BlockForm rooms={data.rooms} /></div> : null}
    </Page>
  );
}

function List({ title, items, empty }: { title: string; items: Booking[]; empty: string }) {
  return (
    <section><h2 className="mb-2 font-serif text-[1.6rem] text-forest">{title} ({items.length})</h2>
      {items.length ? <ul className="bg-white">{items.map((b) => <li key={b.id} className="border-b border-[#ebe5d9] last:border-0"><Link href={`/admin/bookings/${b.id}`} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-sage-pale"><span>{b.guestName}<span className="block text-[0.9rem] text-charcoal/75">{b.assigned.map((a) => `${a.roomName} ${a.unit}`).join(", ")}</span></span><Tag tone={b.status}>{STATUS_LABELS[b.status]}</Tag></Link></li>)}</ul> : <p className="bg-white p-5 text-charcoal/80">{empty}</p>}
    </section>
  );
}
export function Movements() {
  const [date, setDate] = useState(todayAtProperty());
  const tick = useLive();
  const arrive = useApi<{ items: Booking[] }>(`/api/admin/bookings?by=arrival&from=${date}&to=${date}`, tick);
  const leave = useApi<{ items: Booking[] }>(`/api/admin/bookings?by=departure&from=${date}&to=${date}`, tick);
  const held = (b: Booking) => ["confirmed", "checked_in", "checked_out"].includes(b.status);
  return (
    <Page title="Check-ins and check-outs" intro={formatDate(date, { weekday: "long", day: "numeric", month: "long" })} actions={<Label text="Date"><input type="date" className="field" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} /></Label>}>
      <State loading={(arrive.loading && !arrive.data) || (leave.loading && !leave.data)} error={arrive.error || leave.error} retry={() => { arrive.reload(); leave.reload(); }} />
      <div className="grid gap-8 lg:grid-cols-2">
        {arrive.data ? <List title="Arriving" items={arrive.data.items.filter(held)} empty="Nobody is due to arrive." /> : null}
        {leave.data ? <List title="Leaving" items={leave.data.items.filter(held)} empty="Nobody is due to leave." /> : null}
      </div>
    </Page>
  );
}
