"use client";
import Link from "next/link";
import { useState } from "react";
import { BOOKING_SOURCES, BOOKING_STATUSES, SOURCE_LABELS, STATUS_LABELS } from "@/lib/booking-status";
import { formatDate } from "@/lib/dates";
import { inr } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { useLive } from "./live";
import { ExportLink, Label, Page, State, Table, Tag, useApi } from "./ui";
import { useDelayed } from "./useDelayed";

export const PAYMENT_LABELS: Record<string, string> = { unpaid: "Unpaid", partial: "Part paid", paid: "Paid", refunded: "Refunded" };

export function Bookings({ status, canExport, canCreate }: { status?: string; canExport: boolean; canCreate: boolean }) {
  const [f, setF] = useState({ q: "", status: status ?? "", source: "", by: "arrival", from: "", to: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  const query = useDelayed(new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString());
  const { data, error, loading, reload } = useApi<{ items: Booking[]; truncated: boolean }>(`/api/admin/bookings?${query}`, useLive());
  return (
    <Page title="All bookings" actions={<>{canExport ? <ExportLink kind="bookings" /> : null}{canCreate ? <Link className="abtn abtn-main" href="/admin/bookings/new">New booking</Link> : null}</>}>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Label text="Search" className="col-span-2 md:col-span-1"><input type="search" className="field" placeholder="Name, phone or ID" value={f.q} onChange={set("q")} /></Label>
        <Label text="Status"><select className="field" value={f.status} onChange={set("status")}><option value="">All</option>{BOOKING_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select></Label>
        <Label text="Source"><select className="field" value={f.source} onChange={set("source")}><option value="">All</option>{BOOKING_SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABELS[s]}</option>)}</select></Label>
        <Label text="Filter dates by"><select className="field" value={f.by} onChange={set("by")}><option value="arrival">Arrival</option><option value="departure">Departure</option></select></Label>
        <Label text="From"><input type="date" className="field" value={f.from} onChange={set("from")} /></Label>
        <Label text="To"><input type="date" className="field" value={f.to} onChange={set("to")} /></Label>
      </div>
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.items.length ? "No bookings match. Clear a filter or add a new booking." : false} />
      {data?.truncated ? <p className="mb-3 bg-[#fbeeb8] p-3">Showing the latest 500. Use the date filters to see older bookings.</p> : null}
      {data?.items.length ? (
        <Table label="Bookings" head={["Booking", "Guest", "Stay", "Rooms", "Status", "Payment", "Balance"]}>
          {data.items.map((b) => (
            <tr key={b.id}>
              <td><Link className="underline" href={`/admin/bookings/${b.id}`}>{b.id}</Link><br /><span className="text-charcoal/75">{SOURCE_LABELS[b.source as keyof typeof SOURCE_LABELS] ?? b.source}</span></td>
              <td>{b.guestName}<br /><span className="text-charcoal/75">+{b.phone}</span></td>
              <td className="whitespace-nowrap">{formatDate(b.arrival)}<br /><span className="text-charcoal/75">to {formatDate(b.departure)}</span></td>
              <td>{b.assigned.length ? b.assigned.map((a) => `${a.roomName} ${a.unit}`).join(", ") : "Not assigned"}</td>
              <td><Tag tone={b.status}>{STATUS_LABELS[b.status]}</Tag></td>
              <td><Tag tone={b.paymentStatus}>{PAYMENT_LABELS[b.paymentStatus]}</Tag></td>
              <td className="tabular-nums">{inr(b.balance)}</td>
            </tr>
          ))}
        </Table>
      ) : null}
    </Page>
  );
}
