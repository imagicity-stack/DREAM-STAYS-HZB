"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { ENQUIRY_LABELS, ENQUIRY_STATUSES, STATUS_LABELS } from "@/lib/booking-status";
import { formatDate, formatDateTime, todayAtProperty } from "@/lib/dates";
import { inr, plural } from "@/lib/format";
import type { Booking, Enquiry } from "@/lib/types";
import { guestMessage, whatsappUrl } from "@/lib/whatsapp";
import { useLive } from "./live";
import { ExportLink, Label, Modal, Notice, Page, State, Table, Tag, useAction, useApi } from "./ui";
import { useDelayed } from "./useDelayed";

const MAIL: Record<string, string> = { sent: "Sent", failed: "Failed", not_configured: "Not set up" };

function EnquiryPanel({ enquiry: e, onChange }: { enquiry: Enquiry; onChange: () => void }) {
  const [notes, setNotes] = useState(e.staffNotes);
  const { busy, error, done, run } = useAction();
  const patch = async (body: object, message: string) => { if (await run(() => api(`/api/admin/enquiries/${e.id}`, { method: "PATCH", body }), message)) onChange(); };
  return (
    <div className="space-y-4">
      <p><Tag tone={e.status}>{ENQUIRY_LABELS[e.status]}</Tag> <span className="ml-2 text-charcoal/75">{e.reference}, {formatDateTime(e.createdAt)}</span></p>
      <p><a className="underline" href={`tel:+${e.phone}`}>+{e.phone}</a>{e.email ? <>, <a className="underline" href={`mailto:${e.email}`}>{e.email}</a></> : null}</p>
      {e.arrival && e.departure ? <p>{formatDate(e.arrival)} to {formatDate(e.departure)}<br />{e.roomName ?? "Any room"}, {plural(e.roomCount ?? 1, "room")}, {plural(e.adults ?? 1, "adult")}{e.children ? `, ${plural(e.children, "child", "children")}` : ""}{e.estimate ? <><br />Estimate shown: {inr(e.estimate)}</> : null}{e.couponCode ? <><br />Coupon: {e.couponCode}</> : null}</p> : null}
      {e.message ? <p className="whitespace-pre-wrap bg-white p-4">{e.message}</p> : null}
      {e.emailStatus ? <p className="text-[0.9rem] text-charcoal/80">Email to guest: {MAIL[e.emailStatus.guest] ?? e.emailStatus.guest}. Email to staff: {MAIL[e.emailStatus.staff] ?? e.emailStatus.staff}.</p> : null}
      <Label text="Staff notes" help="Guests never see these"><textarea className="field" rows={3} value={notes} onChange={(x) => setNotes(x.target.value)} /></Label>
      <Notice error={error} done={done} />
      <div className="flex flex-wrap gap-2">
        {e.bookingId ? <Link className="abtn abtn-main" href={`/admin/bookings/${e.bookingId}`}>Open booking {e.bookingId}</Link> : e.kind === "stay" ? <Link className="abtn abtn-main" href={`/admin/bookings/new?enquiry=${e.id}`}>Convert to booking</Link> : null}
        <a className="abtn" target="_blank" rel="noopener noreferrer" href={whatsappUrl(e.phone, guestMessage("reply", e))}>Reply on WhatsApp</a>
        <button type="button" className="abtn" disabled={busy} onClick={() => void patch({ staffNotes: notes }, "Notes saved.")}>Save notes</button>
        {e.status !== "converted" ? (["new_enquiry", "pending_confirmation", "closed", "spam"] as const).filter((s) => s !== e.status).map((s) => <button key={s} type="button" className="abtn" disabled={busy} onClick={() => void patch({ status: s }, `Marked as ${ENQUIRY_LABELS[s].toLowerCase()}.`)}>Mark {ENQUIRY_LABELS[s].toLowerCase()}</button>) : null}
      </div>
    </div>
  );
}

export function Enquiries({ open: first, status: startStatus, canExport }: { open?: string; status?: string; canExport: boolean }) {
  const [f, setF] = useState({ q: "", status: startStatus ?? "", kind: "" });
  const [open, setOpen] = useState(first ?? "");
  const tick = useLive();
  const query = useDelayed(new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString());
  const { data, error, loading, reload } = useApi<{ items: Enquiry[]; truncated: boolean }>(`/api/admin/enquiries?${query}`, tick);
  const single = useApi<{ items: Enquiry[] }>(open ? `/api/admin/enquiries?id=${open}` : null, tick);
  const current = single.data?.items.find((e) => e.id === open);
  return (
    <Page title="Enquiries" actions={canExport ? <ExportLink kind="enquiries" /> : null}>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Label text="Search"><input type="search" className="field" placeholder="Name, phone or reference" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} /></Label>
        <Label text="Status"><select className="field" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All</option>{ENQUIRY_STATUSES.map((s) => <option key={s} value={s}>{ENQUIRY_LABELS[s]}</option>)}</select></Label>
        <Label text="Type"><select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="">All</option><option value="stay">Stay enquiry</option><option value="message">Website message</option></select></Label>
      </div>
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.items.length ? "No enquiries match." : false} />
      {data?.truncated ? <p className="mb-3 bg-[#fbeeb8] p-3">Showing the latest 500.</p> : null}
      {data?.items.length ? (
        <Table label="Enquiries" head={["Received", "Guest", "Asking about", "Status", ""]}>
          {data.items.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{formatDateTime(e.createdAt)}<br /><span className="text-charcoal/75">{e.reference}</span></td><td>{e.name}<br /><span className="text-charcoal/75">+{e.phone}</span></td><td>{e.arrival && e.departure ? <>{formatDate(e.arrival)} to {formatDate(e.departure)}<br /><span className="text-charcoal/75">{e.roomName ?? "Any room"}</span></> : <span className="line-clamp-2 max-w-sm">{e.message}</span>}</td><td><Tag tone={e.status}>{ENQUIRY_LABELS[e.status]}</Tag></td><td><button type="button" className="abtn" aria-label={`Open enquiry from ${e.name}`} onClick={() => setOpen(e.id)}>Open</button></td></tr>)}
        </Table>
      ) : null}
      {open ? <Modal title={current?.name ?? "Enquiry"} onClose={() => setOpen("")}>{current ? <EnquiryPanel key={current.id} enquiry={current} onChange={() => { single.reload(); reload(); }} /> : <State loading={single.loading} error={single.error || (single.data ? "That enquiry could not be found." : "")} />}</Modal> : null}
    </Page>
  );
}

interface GuestRow { id: string; name: string; phone: string; email: string; stays: number; lastStay: string; enquiries: number }
export function Guests({ canExport }: { canExport: boolean }) {
  const [q, setQ] = useState("");
  const [repeat, setRepeat] = useState(false);
  const { data, error, loading, reload } = useApi<{ items: GuestRow[] }>(`/api/admin/guests?${useDelayed(new URLSearchParams({ q, ...(repeat ? { repeat: "1" } : {}) }).toString())}`);
  return (
    <Page title="Guests" actions={canExport ? <ExportLink kind="guests" /> : null}>
      <div className="mb-5 flex flex-wrap items-end gap-6"><Label text="Search" className="w-72"><input type="search" className="field" placeholder="Name, phone or email" value={q} onChange={(e) => setQ(e.target.value)} /></Label><label className="flex items-center gap-2 pb-2"><input type="checkbox" className="size-5" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />Repeat guests only</label></div>
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.items.length ? "No guests match." : false} />
      {data?.items.length ? <Table label="Guests" head={["Guest", "Phone", "Email", "Stays", "Last stay", "Enquiries"]}>{data.items.map((g) => <tr key={g.id}><td><Link className="underline" href={`/admin/guests/${g.id}`}>{g.name}</Link></td><td>+{g.phone}</td><td>{g.email}</td><td className="tabular-nums">{g.stays}</td><td>{g.lastStay ? formatDate(g.lastStay) : "None yet"}</td><td className="tabular-nums">{g.enquiries}</td></tr>)}</Table> : null}
    </Page>
  );
}

interface FollowUp { id: string; guestId: string; guestName: string; phone: string; dueDate: string; note: string; done: boolean }
interface GuestData { guest: { id: string; name: string; phone: string; email?: string; notes?: string }; bookings: Booking[]; enquiries: Enquiry[]; followUps: FollowUp[] }

function GuestForm({ guest, onDone }: { guest: GuestData["guest"]; onDone: () => void }) {
  const [f, setF] = useState({ name: guest.name, email: guest.email ?? "", notes: guest.notes ?? "" });
  const { busy, error, fields, done, run } = useAction();
  return (
    <form className="space-y-4 bg-white p-5" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api(`/api/admin/guests/${guest.id}`, { method: "PATCH", body: f }), "Saved.")) onDone(); }}>
      <h2 className="font-serif text-[1.5rem] text-forest">Details</h2>
      <Label text="Name" error={fields.name}><input className="field" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Label>
      <Label text="Email" error={fields.email}><input className="field" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Label>
      <Label text="Internal notes" help="Guests never see these"><textarea className="field" rows={5} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Label>
      <Notice error={error} done={done} /><button className="abtn abtn-main" disabled={busy}>Save</button>
    </form>
  );
}
function FollowUpForm({ guestId, onDone }: { guestId: string; onDone: () => void }) {
  const [dueDate, setDue] = useState(todayAtProperty());
  const [note, setNote] = useState("");
  const { busy, error, fields, run } = useAction();
  return (
    <form className="mt-4 grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api("/api/admin/followups", { body: { guestId, dueDate, note } }))) { setNote(""); onDone(); } }}>
      <Label text="Remind on" error={fields.dueDate}><input type="date" required className="field" value={dueDate} onChange={(e) => setDue(e.target.value)} /></Label>
      <Label text="About" error={fields.note}><input required className="field" value={note} onChange={(e) => setNote(e.target.value)} /></Label>
      <button className="abtn" disabled={busy}>Add reminder</button>
      <div className="sm:col-span-3"><Notice error={error} /></div>
    </form>
  );
}
export function GuestDetail({ id }: { id: string }) {
  const { data, error, loading, reload } = useApi<GuestData>(`/api/admin/guests/${id}`, useLive());
  const { error: actionError, run } = useAction();
  if (!data) return <Page title="Guest"><State loading={loading} error={error} retry={reload} /></Page>;
  const g = data.guest;
  const stays = data.bookings.filter((b) => b.status === "checked_out" || b.status === "checked_in").length;
  return (
    <Page title={g.name} intro={`+${g.phone}. ${stays ? `${plural(stays, "stay")} so far.` : "No completed stay yet."}`} actions={<a className="abtn" target="_blank" rel="noopener noreferrer" href={whatsappUrl(g.phone, guestMessage("reply", { name: g.name }))}>WhatsApp</a>}>
      <Notice error={actionError} />
      <div className="grid gap-6 xl:grid-cols-2">
        <GuestForm guest={g} onDone={reload} />
        <section className="bg-white p-5"><h2 className="font-serif text-[1.5rem] text-forest">Reminders</h2>
          {data.followUps.length ? <ul>{data.followUps.map((f) => <li key={f.id} className="flex items-center justify-between gap-4 border-b border-[#ebe5d9] py-2"><span className={f.done ? "line-through opacity-70" : ""}>{f.note}<span className="block text-[0.88rem]">{formatDate(f.dueDate)}</span></span><button type="button" className="abtn" onClick={async () => { if (await run(() => api("/api/admin/followups", { method: "PATCH", body: { id: f.id, done: !f.done } }))) reload(); }}>{f.done ? "Reopen" : "Done"}</button></li>)}</ul> : <p className="mt-2 text-charcoal/80">No reminders.</p>}
          <FollowUpForm guestId={id} onDone={reload} />
        </section>
        <section className="bg-white p-5"><h2 className="font-serif text-[1.5rem] text-forest">Bookings</h2>{data.bookings.length ? <ul>{data.bookings.map((b) => <li key={b.id} className="flex justify-between gap-4 border-b border-[#ebe5d9] py-2 last:border-0"><Link className="underline" href={`/admin/bookings/${b.id}`}>{formatDate(b.arrival)} to {formatDate(b.departure)}</Link><Tag tone={b.status}>{STATUS_LABELS[b.status]}</Tag></li>)}</ul> : <p className="mt-2 text-charcoal/80">None yet.</p>}</section>
        <section className="bg-white p-5"><h2 className="font-serif text-[1.5rem] text-forest">Enquiries</h2>{data.enquiries.length ? <ul>{data.enquiries.map((e) => <li key={e.id} className="flex justify-between gap-4 border-b border-[#ebe5d9] py-2 last:border-0"><Link className="underline" href={`/admin/enquiries?open=${e.id}`}>{e.reference}</Link><span>{formatDateTime(e.createdAt)}</span></li>)}</ul> : <p className="mt-2 text-charcoal/80">None yet.</p>}</section>
      </div>
    </Page>
  );
}

export function FollowUps() {
  const [done, setDone] = useState(false);
  const { data, error, loading, reload } = useApi<{ items: FollowUp[] }>(`/api/admin/followups?done=${done ? 1 : 0}`, useLive());
  const { error: actionError, run } = useAction();
  const today = todayAtProperty();
  return (
    <Page title="Follow-ups" intro="Add a reminder from a guest's profile." actions={<label className="flex items-center gap-2"><input type="checkbox" className="size-5" checked={done} onChange={(e) => setDone(e.target.checked)} />Show finished</label>}>
      <Notice error={actionError} />
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.items.length ? (done ? "Nothing finished yet." : "Nothing to follow up. Nice work.") : false} />
      {data?.items.length ? <Table label="Follow-ups" head={["Due", "Guest", "About", ""]}>{data.items.map((f) => <tr key={f.id}><td className="whitespace-nowrap">{formatDate(f.dueDate)}{!f.done && f.dueDate < today ? <><br /><Tag tone="cancelled">Overdue</Tag></> : !f.done && f.dueDate === today ? <><br /><Tag tone="draft">Today</Tag></> : null}</td><td><Link className="underline" href={`/admin/guests/${f.guestId}`}>{f.guestName}</Link></td><td>{f.note}</td><td className="whitespace-nowrap"><a className="abtn mr-2" target="_blank" rel="noopener noreferrer" href={whatsappUrl(f.phone, guestMessage("reply", { name: f.guestName }))}>WhatsApp</a><button type="button" className="abtn" onClick={async () => { if (await run(() => api("/api/admin/followups", { method: "PATCH", body: { id: f.id, done: !f.done } }))) reload(); }}>{f.done ? "Reopen" : "Done"}</button></td></tr>)}</Table> : null}
    </Page>
  );
}
