"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, addMonths, formatDate, monthStart, todayAtProperty } from "@/lib/dates";
import { inr } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { METHODS } from "./BookingDetail";
import { useLive } from "./live";
import { ExportLink, Label, Page, State, Table, useApi } from "./ui";

function useRange(months: number) {
  const today = todayAtProperty();
  const [from, setFrom] = useState(addMonths(monthStart(today), 1 - months));
  const [to, setTo] = useState(addDays(addMonths(today, 1), -1));
  const ok = Boolean(from && to && from <= to);
  return { query: ok ? `from=${from}&to=${to}` : null, inputs: <><Label text="From"><input type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></Label><Label text="To"><input type="date" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></Label></> };
}
const badRange = "Choose a start date that is before the end date.";

export function Payments({ canExport }: { canExport: boolean }) {
  const { query, inputs } = useRange(1);
  const { data, error, loading, reload } = useApi<{ items: Payment[]; truncated: boolean }>(query && `/api/admin/payments?${query}`, useLive());
  return (
    <Page title="Payments" intro="Record a payment from its booking." actions={<>{inputs}{canExport ? <ExportLink kind="payments" /> : null}</>}>
      <State loading={loading && !data} error={query ? error : badRange} retry={query ? reload : undefined} empty={data && !data.items.length ? "No payments in this period." : false} />
      {data?.truncated ? <p className="mb-3 bg-[#fbeeb8] p-3">Showing 1,000 payments. Choose a shorter period to see the rest.</p> : null}
      {data?.items.length ? <Table label="Payments" head={["Date", "Guest", "Booking", "Type", "Method", "Recorded by", "Amount"]}>{data.items.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{formatDate(p.date)}</td><td>{p.guestName}</td><td><Link className="underline" href={`/admin/bookings/${p.bookingId}`}>{p.bookingId}</Link></td><td>{p.type === "refund" ? "Refund" : "Payment"}</td><td>{METHODS[p.method] ?? p.method}{p.reference ? <><br /><span className="text-charcoal/75">{p.reference}</span></> : null}</td><td>{p.recordedBy}</td><td className="tabular-nums">{p.type === "refund" ? "- " : ""}{inr(p.amount)}</td></tr>)}</Table> : null}
    </Page>
  );
}

interface Report { received: number; refunded: number; net: number; byMonth: { label: string; net: number }[]; byMethod: { label: string; net: number }[]; outstanding: { id: string; guestName: string; arrival: string; total: number; balance: number }[]; outstandingTotal: number }

function Bars({ title, rows }: { title: string; rows: { label: string; net: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.net));
  return (
    <section className="bg-white p-5"><h2 className="mb-3 font-serif text-[1.5rem] text-forest">{title}</h2>
      <dl className="space-y-3">{rows.map((r) => <div key={r.label}><div className="flex justify-between gap-4"><dt>{r.label}</dt><dd className="tabular-nums">{inr(r.net)}</dd></div><div aria-hidden className="mt-1 h-2 bg-sage-pale"><div className="h-full bg-forest" style={{ width: `${(Math.max(0, r.net) / max) * 100}%` }} /></div></div>)}</dl>
    </section>
  );
}
export function Reports() {
  const { query, inputs } = useRange(6);
  const { data, error, loading, reload } = useApi<Report>(query && `/api/admin/reports?${query}`, useLive());
  return (
    <Page title="Revenue report" intro="Payments received less refunds, by the date the money moved." actions={inputs}>
      <State loading={loading && !data} error={query ? error : badRange} retry={query ? reload : undefined} />
      {data ? <>
        <dl className="mb-8 grid gap-6 sm:grid-cols-3">{([["Received", data.received], ["Refunded", data.refunded], ["Recorded revenue", data.net]] as const).map(([k, v]) => <div key={k} className="border-t border-[#cfc6b6] pt-3"><dt>{k}</dt><dd className="font-serif text-[2.1rem] text-forest tabular-nums">{inr(v)}</dd></div>)}</dl>
        {data.byMonth.length ? <div className="grid gap-6 xl:grid-cols-2"><Bars title="By month" rows={data.byMonth.map((m) => ({ ...m, label: formatDate(`${m.label}-01`, { month: "long", year: "numeric" }) }))} /><Bars title="By method" rows={data.byMethod.map((m) => ({ ...m, label: METHODS[m.label] ?? m.label }))} /></div> : <State empty="No payments in this period." />}
        <p className="mt-6">Balances are not counted as revenue. {inr(data.outstandingTotal)} is still outstanding. <Link className="underline" href="/admin/balances">See balances</Link></p>
      </> : null}
    </Page>
  );
}
export function Balances() {
  const today = todayAtProperty();
  const { data, error, loading, reload } = useApi<Report>(`/api/admin/reports?from=${monthStart(today)}&to=${today}`, useLive());
  return (
    <Page title="Outstanding balances" intro={data ? `${inr(data.outstandingTotal)} across confirmed, current and past stays.` : undefined}>
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.outstanding.length ? "Every confirmed stay is fully paid." : false} />
      {data?.outstanding.length ? <Table label="Outstanding balances" head={["Booking", "Guest", "Arrival", "Total", "Balance"]}>{data.outstanding.map((b) => <tr key={b.id}><td><Link className="underline" href={`/admin/bookings/${b.id}`}>{b.id}</Link></td><td>{b.guestName}</td><td>{formatDate(b.arrival)}</td><td className="tabular-nums">{inr(b.total)}</td><td className="tabular-nums">{inr(b.balance)}</td></tr>)}</Table> : null}
    </Page>
  );
}
