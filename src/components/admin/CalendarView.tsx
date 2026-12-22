"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, addMonths, eachNight, formatDate, monthStart, todayAtProperty, weekday } from "@/lib/dates";
import { cx } from "@/lib/format";
import { STATUS_LABELS, type BookingStatus } from "@/lib/booking-status";
import { BlockForm } from "./BlockForm";
import { useLive } from "./live";
import { Label, Modal, Page, State, useApi } from "./ui";

interface Brief { id: string; guestName: string; arrival: string; departure: string; status: BookingStatus; lines: { roomId: string; count: number }[] }
interface Hold { type: "booking" | "blocked" | "maintenance"; state?: string; bookingId?: string; note?: string }
interface Data { rooms: { id: string; name: string; unitLabels: string[] }[]; inventory: { roomId: string; date: string; units: Record<string, Hold> }[]; bookings: Brief[]; pending: Brief[] }

/** Colour always comes with a word or its short form, never alone. */
const CELL = {
  available: { label: "Available", short: "Free", cls: "bg-[#d6e9d9] text-[#1d4d2a]" },
  pending: { label: "Pending", short: "Pend", cls: "bg-[#fbeeb8] text-[#5c4700]" },
  confirmed: { label: "Confirmed", short: "Conf", cls: "bg-[#c6daf3] text-[#173f6d]" },
  occupied: { label: "Occupied", short: "Occ", cls: "bg-[#d9c8ee] text-[#4b2478]" },
  maintenance: { label: "Maintenance", short: "Mnt", cls: "bg-[#d5d5d0] text-[#33332f]" },
  blocked: { label: "Blocked", short: "Blk", cls: "bg-[#f3c6bd] text-[#7c2315]" },
} as const;
type Kind = keyof typeof CELL;
const kindOf = (h?: Hold): Kind => (!h ? "available" : h.type === "booking" ? (h.state === "occupied" ? "occupied" : "confirmed") : h.type);
type View = "day" | "week" | "month";

export function CalendarView({ canBlock }: { canBlock: boolean }) {
  const today = todayAtProperty();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);
  const [roomId, setRoomId] = useState("");
  const [only, setOnly] = useState("");
  const [block, setBlock] = useState<{ roomId: string; unit: string; date: string } | null>(null);
  const from = view === "month" ? monthStart(anchor) : view === "week" ? addDays(anchor, -((weekday(anchor) + 6) % 7)) : anchor;
  const to = view === "month" ? addMonths(from, 1) : addDays(from, view === "week" ? 7 : 1);
  const { data, error, loading, reload } = useApi<Data>(`/api/admin/calendar?from=${from}&to=${to}`, useLive());
  const move = (n: number) => setAnchor(view === "month" ? addMonths(anchor, n) : addDays(anchor, view === "week" ? n * 7 : n));
  const days = eachNight(from, to);
  const holds = new Map(data?.inventory.map((d) => [`${d.roomId}_${d.date}`, d.units]));
  const bookings = new Map(data?.bookings.map((b) => [b.id, b]));
  const rooms = data?.rooms.filter((r) => !roomId || r.id === roomId) ?? [];
  const pendingOn = (room: string, d: string) => data?.pending.filter((b) => b.arrival <= d && d < b.departure && b.lines.some((l) => l.roomId === room)) ?? [];
  const title = view === "month" ? formatDate(from, { month: "long", year: "numeric" }) : view === "week" ? `${formatDate(from)} to ${formatDate(addDays(to, -1))}` : formatDate(from, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const cell = (room: Data["rooms"][number], unit: string, d: string, wide: boolean) => {
    const hold = holds.get(`${room.id}_${d}`)?.[unit];
    const kind = kindOf(hold);
    const b = hold?.bookingId ? bookings.get(hold.bookingId) : undefined;
    const edge = b ? (b.arrival === d ? "Arrives" : addDays(b.departure, -1) === d ? "Last night" : "") : "";
    const text = wide ? CELL[kind].label : CELL[kind].short;
    const inner = <><span className="block">{text}</span>{b && view !== "month" ? <span className="block truncate text-[0.82rem]">{b.guestName}{edge ? `, ${edge.toLowerCase()}` : ""}</span> : hold?.note && view !== "month" ? <span className="block truncate text-[0.82rem]">{hold.note}</span> : null}</>;
    const cls = cx("block h-full w-full px-1.5 py-2 text-left", CELL[kind].cls, only && only !== kind && "opacity-20", b?.arrival === d && "border-l-4 border-l-[#173f6d]", view === "month" && "!px-0.5 text-center text-[0.76rem]");
    const name = `${room.name} ${unit}, ${formatDate(d)}: ${CELL[kind].label}${b ? `, ${b.guestName}${edge ? `, ${edge}` : ""}` : hold?.note ? `, ${hold.note}` : ""}`;
    if (b) return <Link href={`/admin/bookings/${b.id}`} className={cls} aria-label={name} title={name}>{inner}</Link>;
    if (canBlock) return <button type="button" className={cls} aria-label={`${name}. Change`} title={name} onClick={() => setBlock({ roomId: room.id, unit, date: d })}>{inner}</button>;
    return <span className={cls} title={name}>{inner}</span>;
  };

  return (
    <Page title="Calendar" intro="Arrival night counts, departure night does not. All dates are Indian time.">
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div role="group" aria-label="View" className="flex">{(["day", "week", "month"] as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} className={cx("abtn -ml-px first:ml-0", view === v && "abtn-main")} onClick={() => setView(v)}>{v[0]!.toUpperCase() + v.slice(1)}</button>)}</div>
        <div className="flex gap-1"><button type="button" className="abtn" onClick={() => move(-1)}>Previous</button><button type="button" className="abtn" onClick={() => setAnchor(today)}>Today</button><button type="button" className="abtn" onClick={() => move(1)}>Next</button></div>
        <Label text="Go to date"><input type="date" className="field" value={anchor} onChange={(e) => e.target.value && setAnchor(e.target.value)} /></Label>
        <Label text="Room"><select className="field" value={roomId} onChange={(e) => setRoomId(e.target.value)}><option value="">All rooms</option>{data?.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Label>
        <Label text="Highlight"><select className="field" value={only} onChange={(e) => setOnly(e.target.value)}><option value="">Everything</option>{Object.entries(CELL).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Label>
      </div>
      <h2 className="mb-3 font-serif text-[1.6rem] text-forest" aria-live="polite">{title}</h2>
      <ul className="mb-4 flex flex-wrap gap-2 text-[0.88rem]" aria-label="Key">{Object.entries(CELL).map(([k, v]) => <li key={k} className={cx("px-2 py-0.5", v.cls)}>{v.label} ({v.short})</li>)}</ul>
      <State loading={loading && !data} error={error} retry={reload} empty={data && !data.rooms.length ? "Publish a room to see it here." : false} />
      {data?.rooms.length ? (
        <div className="overflow-x-auto bg-white" role="region" aria-label="Room calendar" tabIndex={0} aria-busy={loading}>
          <table className={cx("w-full border-separate border-spacing-[2px]", view === "month" ? "min-w-[76rem]" : view === "week" ? "min-w-[52rem]" : "")}>
            <thead><tr><th scope="col" className="sticky left-0 z-10 bg-white p-2 text-left font-medium">Room</th>{days.map((d) => <th key={d} scope="col" className={cx("p-1 text-center text-[0.85rem] font-medium", d === today && "bg-forest text-ivory")}>{formatDate(d, view === "month" ? { day: "numeric" } : { weekday: "short", day: "numeric", month: "short" })}</th>)}</tr></thead>
            <tbody>{rooms.map((r) => [
              ...r.unitLabels.map((u) => <tr key={r.id + u}><th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white p-2 text-left font-normal">{r.name} {u}</th>{days.map((d) => <td key={d} className="h-12 max-w-0 p-0">{cell(r, u, d, view !== "month")}</td>)}</tr>),
              days.some((d) => pendingOn(r.id, d).length) ? <tr key={`${r.id}-p`}><th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white p-2 text-left text-[0.88rem] font-normal text-charcoal/80">{r.name}, waiting</th>{days.map((d) => { const p = pendingOn(r.id, d); return <td key={d} className="h-9 max-w-0 p-0">{p.length ? <Link href={p.length === 1 ? `/admin/bookings/${p[0]!.id}` : "/admin/bookings?status=pending_confirmation"} title={p.map((b) => `${b.guestName}: ${STATUS_LABELS[b.status]}`).join(", ")} className={cx("block h-full truncate px-1 py-1.5 text-center text-[0.82rem]", CELL.pending.cls, only && only !== "pending" && "opacity-20")}>{view === "month" ? `${CELL.pending.short}${p.length > 1 ? ` ${p.length}` : ""}` : `${CELL.pending.label}: ${p.map((b) => b.guestName).join(", ")}`}</Link> : null}</td>; })}</tr> : null,
            ])}</tbody>
          </table>
        </div>
      ) : null}
      <p className="mt-3 text-[0.9rem] text-charcoal/80">Pending bookings show in a row of their own because they do not hold a room.</p>
      {block && data ? <Modal title="Block or open dates" onClose={() => setBlock(null)}><BlockForm rooms={data.rooms} initial={block} onDone={() => { setBlock(null); reload(); }} /></Modal> : null}
    </Page>
  );
}
