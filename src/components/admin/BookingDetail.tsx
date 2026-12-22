"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { nextStatuses, SOURCE_LABELS, STATUS_LABELS, type BookingStatus } from "@/lib/booking-status";
import { formatDate, formatDateTime, nightsBetween, todayAtProperty } from "@/lib/dates";
import { inr, plural } from "@/lib/format";
import type { Booking, Payment } from "@/lib/types";
import { guestMessage, whatsappUrl } from "@/lib/whatsapp";
import { PriceBreakdown } from "../site/PriceBreakdown";
import { BookingForm } from "./BookingForm";
import { PAYMENT_LABELS } from "./Bookings";
import { useLive } from "./live";
import { Label, Modal, Notice, Page, State, Tag, useAction, useApi } from "./ui";

export const METHODS: Record<string, string> = { cash: "Cash", upi: "UPI", card: "Card", bank_transfer: "Bank transfer", platform: "Booking platform" };
const VERBS: Record<BookingStatus, string> = {
  new_enquiry: "Reopen", pending_confirmation: "Mark as pending", confirmed: "Confirm stay", checked_in: "Check in", checked_out: "Check out", cancelled: "Cancel booking", no_show: "Mark as no show",
};
const EFFECT: Partial<Record<BookingStatus, string>> = {
  confirmed: "Every night is checked again. If they are all free, the rooms are held and the price is saved.",
  checked_out: "If the guest leaves early, the remaining nights open up again.",
  cancelled: "The rooms open up again. Recorded payments stay as they are, so add a refund separately if you give one.",
  no_show: "The rooms open up again. Recorded payments stay as they are.",
};

function PaymentForm({ booking, onDone }: { booking: Booking; onDone: () => void }) {
  const [key] = useState(() => crypto.randomUUID());
  const [f, setF] = useState({ type: "payment", amount: "", method: "upi", reference: "", date: todayAtProperty() });
  const { busy, error, fields, run } = useAction();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((v) => ({ ...v, [k]: e.target.value }));
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/api/admin/bookings/${booking.id}/payments`, { body: { ...f, amount: Number(f.amount), idempotencyKey: key } }))) onDone(); }}>
      <Label text="Type"><select className="field" value={f.type} onChange={set("type")}><option value="payment">Payment received</option><option value="refund">Refund given</option></select></Label>
      <Label text="Amount in rupees" error={fields.amount}><input type="number" min={1} step={1} required className="field" value={f.amount} onChange={set("amount")} /></Label>
      <Label text="Method"><select className="field" value={f.method} onChange={set("method")}>{Object.entries(METHODS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Label>
      <Label text="Date" error={fields.date}><input type="date" required max={todayAtProperty()} className="field" value={f.date} onChange={set("date")} /></Label>
      <Label text="Reference (optional)" help="Such as a UPI reference. Never enter card numbers." className="sm:col-span-2"><input className="field" value={f.reference} onChange={set("reference")} /></Label>
      <div className="sm:col-span-2"><Notice error={error} /><button className="abtn abtn-main" disabled={busy}>{busy ? "Saving" : "Record"}</button></div>
    </form>
  );
}

function StatusForm({ booking, to, onDone }: { booking: Booking; to: BookingStatus; onDone: () => void }) {
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  return (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/api/admin/bookings/${booking.id}/status`, { body: { status: to, note } }))) onDone(); }}>
      <p>{EFFECT[to] ?? `${booking.guestName}, ${formatDate(booking.arrival)} to ${formatDate(booking.departure)}.`}</p>
      <Label text="Note (optional)"><input className="field" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} /></Label>
      <Notice error={error} />
      <button className={to === "cancelled" || to === "no_show" ? "abtn abtn-danger" : "abtn abtn-main"} disabled={busy}>{busy ? "Saving" : VERBS[to]}</button>
    </form>
  );
}

const Row = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="flex justify-between gap-6 border-b border-[#ebe5d9] py-2 last:border-0"><dt className="text-charcoal/75">{k}</dt><dd className="text-right">{children}</dd></div>;

export function BookingDetail({ id, canManage }: { id: string; canManage: boolean }) {
  const { data, error, loading, reload } = useApi<{ booking: Booking; payments: Payment[] }>(`/api/admin/bookings/${id}`, useLive());
  const [open, setOpen] = useState<"" | "edit" | "payment" | BookingStatus>("");
  const close = () => setOpen("");
  const done = () => { close(); reload(); };
  if (!data) return <Page title={id}><State loading={loading} error={error} retry={reload} /></Page>;
  const { booking: b, payments } = data;
  const editable = !["checked_out", "cancelled", "no_show"].includes(b.status);
  const messages = ([["Reply", "reply"], ...(b.status === "confirmed" ? [["Confirmation", "confirmed"], ["Arrival reminder", "arrival"]] : []), ...(b.status === "checked_out" ? [["Thank you", "thanks"]] : [])]) as [string, Parameters<typeof guestMessage>[0]][];
  return (
    <Page title={b.guestName} intro={`Booking ${b.id}`} actions={canManage ? <>
      {nextStatuses(b.status).map((s) => <button key={s} type="button" className={s === "cancelled" || s === "no_show" ? "abtn abtn-danger" : "abtn abtn-main"} onClick={() => setOpen(s)}>{VERBS[s]}</button>)}
      {editable ? <button type="button" className="abtn" onClick={() => setOpen("edit")}>Edit</button> : null}
      <button type="button" className="abtn" onClick={() => setOpen("payment")}>Record payment</button>
    </> : null}>
      <State error={error} retry={reload} />
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="bg-white p-5"><h2 className="mb-2 font-serif text-[1.5rem] text-forest">Stay</h2><dl>
          <Row k="Status"><Tag tone={b.status}>{STATUS_LABELS[b.status]}</Tag></Row>
          <Row k="Arrival">{formatDate(b.arrival)}</Row>
          <Row k="Departure">{formatDate(b.departure)} ({plural(nightsBetween(b.arrival, b.departure), "night")})</Row>
          <Row k="Rooms">{b.assigned.length ? b.assigned.map((a) => `${a.roomName} ${a.unit}`).join(", ") : "Assigned when confirmed"}</Row>
          <Row k="Guests">{plural(b.adults, "adult")}, {plural(b.children, "child", "children")}</Row>
          <Row k="Source">{SOURCE_LABELS[b.source as keyof typeof SOURCE_LABELS] ?? b.source}{b.platform ? `, ${b.platform}` : ""}</Row>
          <Row k="Created">{formatDateTime(b.createdAt)}</Row>
          <Row k="Last changed">{formatDateTime(b.updatedAt)}</Row>
        </dl></section>
        <section className="bg-white p-5"><h2 className="mb-2 font-serif text-[1.5rem] text-forest">Money</h2><dl>
          <Row k="Total">{inr(b.total)}{b.totalOverridden ? " (agreed)" : ""}</Row>
          <Row k="Received">{inr(b.received)}</Row>
          {b.refunded ? <Row k="Refunded">{inr(b.refunded)}</Row> : null}
          <Row k="Balance"><strong className="font-medium">{inr(b.balance)}</strong></Row>
          <Row k="Payment"><Tag tone={b.paymentStatus}>{PAYMENT_LABELS[b.paymentStatus]}</Tag></Row>
        </dl>
          {b.priceSnapshot ? <details className="mt-3"><summary className="cursor-pointer py-2 underline">{b.assigned.length ? "Price saved with this stay" : "Current estimate"}</summary><div className="pt-2"><PriceBreakdown quote={b.priceSnapshot} staff /></div></details> : <p className="mt-3 text-charcoal/80">These rooms have no nightly rate yet. Edit the booking to set an agreed total.</p>}
        </section>
        <section className="bg-white p-5"><h2 className="mb-2 font-serif text-[1.5rem] text-forest">Guest</h2>
          <p><a className="underline" href={`tel:+${b.phone}`}>+{b.phone}</a>{b.email ? <><br /><a className="underline" href={`mailto:${b.email}`}>{b.email}</a></> : null}</p>
          <div className="mt-3 flex flex-wrap gap-2">{messages.map(([label, kind]) => <a key={kind} className="abtn" target="_blank" rel="noopener noreferrer" href={whatsappUrl(b.phone, guestMessage(kind, { ...b, name: b.guestName }))}>WhatsApp: {label.toLowerCase()}</a>)}</div>
          <p className="mt-2 text-[0.88rem] text-charcoal/75">Opens a draft. Nothing is sent or recorded until you send it in WhatsApp.</p>
          <p className="mt-3"><Link className="underline" href={`/admin/guests/${b.guestId}`}>Guest profile</Link></p>
          {b.specialRequests ? <><h3 className="mt-4 font-medium">Special requests</h3><p className="whitespace-pre-wrap">{b.specialRequests}</p></> : null}
          {b.staffNotes ? <><h3 className="mt-4 font-medium">Staff notes</h3><p className="whitespace-pre-wrap">{b.staffNotes}</p></> : null}
        </section>
        <section className="bg-white p-5"><h2 className="mb-2 font-serif text-[1.5rem] text-forest">Payments</h2>
          {payments.length ? <ul>{payments.map((p) => <li key={p.id} className="flex justify-between gap-4 border-b border-[#ebe5d9] py-2 last:border-0"><span>{p.type === "refund" ? "Refund" : "Payment"}, {METHODS[p.method] ?? p.method}<span className="block text-[0.88rem] text-charcoal/75">{formatDate(p.date)}, recorded by {p.recordedBy}{p.reference ? `, ${p.reference}` : ""}</span></span><span className="tabular-nums">{p.type === "refund" ? "- " : ""}{inr(p.amount)}</span></li>)}</ul> : <p className="text-charcoal/80">Nothing recorded yet.</p>}
          <h2 className="mb-2 mt-6 font-serif text-[1.5rem] text-forest">History</h2>
          <ol>{[...b.history].reverse().map((h) => <li key={h.at + h.status} className="border-b border-[#ebe5d9] py-2 last:border-0">{STATUS_LABELS[h.status]}<span className="block text-[0.88rem] text-charcoal/75">{formatDateTime(h.at)} by {h.by}{h.note ? `. ${h.note}` : ""}</span></li>)}</ol>
        </section>
      </div>
      {open === "edit" ? <Modal title="Edit booking" wide onClose={close}><BookingForm initial={b} editing onSaved={done} /></Modal>
        : open === "payment" ? <Modal title="Record payment" onClose={close}><PaymentForm booking={b} onDone={done} /></Modal>
        : open ? <Modal title={VERBS[open]} onClose={close}><StatusForm booking={b} to={open} onDone={done} /></Modal> : null}
    </Page>
  );
}
