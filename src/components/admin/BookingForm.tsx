"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { BOOKING_SOURCES, SOURCE_LABELS, STATUS_LABELS } from "@/lib/booking-status";
import { addDays, todayAtProperty } from "@/lib/dates";
import type { Booking, Enquiry } from "@/lib/types";
import { Label, Notice, State, useAction, useApi } from "./ui";

interface Room { id: string; name: string; unitLabels: string[] }
type Initial = Partial<Booking> & { enquiryId?: string | null };

export const fromEnquiry = (e: Enquiry): Initial => ({
  guestName: e.name, phone: e.phone, email: e.email, arrival: e.arrival, departure: e.departure, adults: e.adults, children: e.children,
  lines: e.roomId ? [{ roomId: e.roomId, count: e.roomCount ?? 1 }] : undefined, couponCode: e.couponCode, specialRequests: e.message, source: "website", enquiryId: e.id,
});

/** Used for a new booking, an enquiry being converted, and edits. */
export function BookingForm({ initial = {}, editing, onSaved }: { initial?: Initial; editing?: boolean; onSaved?: () => void }) {
  const router = useRouter();
  const today = todayAtProperty();
  const { data, error: roomError, loading, reload } = useApi<{ rooms: Room[] }>(`/api/admin/calendar?from=${today}&to=${addDays(today, 1)}`);
  const [key] = useState(() => crypto.randomUUID());
  const [f, setF] = useState({
    guestName: initial.guestName ?? "", phone: initial.phone ? `+${initial.phone}` : "", email: initial.email ?? "", arrival: initial.arrival ?? "", departure: initial.departure ?? "",
    adults: String(initial.adults ?? 2), children: String(initial.children ?? 0), source: initial.source ?? "phone", platform: initial.platform ?? "", couponCode: initial.couponCode ?? "",
    specialRequests: initial.specialRequests ?? "", staffNotes: initial.staffNotes ?? "", totalOverride: initial.totalOverridden ? String(initial.total) : "",
  });
  const [lines, setLines] = useState(initial.lines ?? [{ roomId: "", count: 1 }]);
  const [status, setStatus] = useState("pending_confirmation");
  const { busy, error, fields, run } = useAction();
  const input = (k: keyof typeof f, more: React.InputHTMLAttributes<HTMLInputElement> = {}) => <input className="field" value={f[k]} onChange={(e) => setF((v) => ({ ...v, [k]: e.target.value }))} aria-invalid={Boolean(fields[k])} {...more} />;

  const save = () => run(async () => {
    const booking = {
      ...f, adults: Number(f.adults), children: Number(f.children || 0), couponCode: f.couponCode.trim() || null,
      totalOverride: f.totalOverride.trim() === "" ? null : Number(f.totalOverride), lines: lines.filter((l) => l.roomId),
    };
    if (editing) {
      await api(`/api/admin/bookings/${initial.id}`, { method: "PATCH", body: booking });
      onSaved?.();
    } else {
      const made = await api<Booking>("/api/admin/bookings", { body: { status, enquiryId: initial.enquiryId ?? undefined, idempotencyKey: key, booking } });
      router.push(`/admin/bookings/${made.id}`);
    }
  });

  if (!data) return <State loading={loading} error={roomError} retry={reload} />;
  if (!data.rooms.length) return <State empty="Publish at least one room before you take a booking." />;
  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="Guest name" error={fields.guestName}>{input("guestName", { required: true })}</Label>
        <Label text="Phone" error={fields.phone}>{input("phone", { required: true, type: "tel" })}</Label>
        <Label text="Email (optional)" error={fields.email}>{input("email", { type: "email" })}</Label>
        <Label text="Source" error={fields.source}><select className="field" value={f.source} onChange={(e) => setF((v) => ({ ...v, source: e.target.value }))}>{BOOKING_SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABELS[s]}</option>)}</select></Label>
        {f.source === "third_party" ? <Label text="Platform name" error={fields.platform}>{input("platform")}</Label> : null}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Label text="Arrival" error={fields.arrival}>{input("arrival", { type: "date", required: true })}</Label>
        <Label text="Departure" error={fields.departure}>{input("departure", { type: "date", required: true, min: f.arrival ? addDays(f.arrival, 1) : undefined })}</Label>
        <Label text="Adults" error={fields.adults}>{input("adults", { type: "number", min: 1, required: true })}</Label>
        <Label text="Children" error={fields.children}>{input("children", { type: "number", min: 0 })}</Label>
      </div>
      <fieldset><legend className="mb-1 text-[0.92rem] font-medium">Rooms</legend>
        <div className="space-y-2">{lines.map((l, i) => (
          <div key={i} className="flex gap-2">
            <select aria-label={`Room ${i + 1}`} className="field min-w-0 grow" value={l.roomId} required onChange={(e) => setLines((v) => v.map((x, j) => (j === i ? { ...x, roomId: e.target.value } : x)))}><option value="">Choose a room</option>{data.rooms.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.unitLabels.length} in total)</option>)}</select>
            <input aria-label={`How many of room ${i + 1}`} type="number" min={1} max={20} className="field !w-20" value={l.count} onChange={(e) => setLines((v) => v.map((x, j) => (j === i ? { ...x, count: Number(e.target.value) } : x)))} />
            {lines.length > 1 ? <button type="button" className="abtn" onClick={() => setLines((v) => v.filter((_, j) => j !== i))}>Remove</button> : null}
          </div>
        ))}</div>
        {fields.lines ? <p role="alert" className="field-error">{fields.lines}</p> : null}
        <button type="button" className="link mt-2" onClick={() => setLines((v) => [...v, { roomId: "", count: 1 }])}>Add another room</button>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="Coupon code (optional)" error={fields.couponCode}>{input("couponCode")}</Label>
        <Label text="Agreed total in rupees (optional)" help="Leave empty to use the rates and offers" error={fields.totalOverride}>{input("totalOverride", { type: "number", min: 0, step: 1 })}</Label>
        <Label text="Special requests" error={fields.specialRequests}><textarea rows={3} className="field" value={f.specialRequests} onChange={(e) => setF((v) => ({ ...v, specialRequests: e.target.value }))} /></Label>
        <Label text="Staff notes" help="Guests never see these" error={fields.staffNotes}><textarea rows={3} className="field" value={f.staffNotes} onChange={(e) => setF((v) => ({ ...v, staffNotes: e.target.value }))} /></Label>
      </div>
      {editing ? null : <Label text="Save as" help={status === "confirmed" ? "This checks every night and holds the rooms." : "This does not hold any rooms yet."} className="max-w-sm"><select className="field" value={status} onChange={(e) => setStatus(e.target.value)}>{(["new_enquiry", "pending_confirmation", "confirmed"] as const).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select></Label>}
      <Notice error={error} />
      <button className="abtn abtn-main" disabled={busy}>{busy ? "Saving" : editing ? "Save changes" : "Save booking"}</button>
    </form>
  );
}
