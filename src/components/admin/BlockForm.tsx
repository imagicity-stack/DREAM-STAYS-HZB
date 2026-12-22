"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { todayAtProperty } from "@/lib/dates";
import { Label, Notice, useAction } from "./ui";

export function BlockForm({ rooms, initial, onDone }: { rooms: { id: string; name: string; unitLabels: string[] }[]; initial?: { roomId: string; unit: string; date: string }; onDone?: () => void }) {
  const [roomId, setRoomId] = useState(initial?.roomId ?? rooms[0]?.id ?? "");
  const room = rooms.find((r) => r.id === roomId);
  const [units, setUnits] = useState<string[]>(initial ? [initial.unit] : (room?.unitLabels ?? []));
  const [from, setFrom] = useState(initial?.date ?? todayAtProperty());
  const [to, setTo] = useState(initial?.date ?? todayAtProperty());
  const [type, setType] = useState("blocked");
  const [note, setNote] = useState("");
  const { busy, error, fields, done, run } = useAction();
  const go = async (action: "block" | "clear") => {
    if (await run(() => api("/api/admin/calendar", { body: { action, roomId, units, from, to, type, note } }), action === "block" ? "Those nights are blocked." : "Those nights are open again. Confirmed stays were left alone.")) onDone?.();
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go("block"); }}>
      <Label text="Room"><select className="field" value={roomId} onChange={(e) => { setRoomId(e.target.value); setUnits(rooms.find((r) => r.id === e.target.value)?.unitLabels ?? []); }}>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Label>
      <fieldset><legend className="mb-1 text-[0.92rem] font-medium">Physical rooms</legend><div className="flex flex-wrap gap-x-5">{room?.unitLabels.map((u) => <label key={u} className="flex items-center gap-2 py-1.5"><input type="checkbox" className="size-5" checked={units.includes(u)} onChange={(e) => setUnits((v) => (e.target.checked ? [...v, u] : v.filter((x) => x !== u)))} />{u}</label>)}</div>{fields.units ? <p className="field-error">{fields.units}</p> : null}</fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <Label text="First night" error={fields.from}><input type="date" required className="field" value={from} onChange={(e) => { setFrom(e.target.value); if (e.target.value > to) setTo(e.target.value); }} /></Label>
        <Label text="Last night" error={fields.to}><input type="date" required min={from} className="field" value={to} onChange={(e) => setTo(e.target.value)} /></Label>
        <Label text="Reason"><select className="field" value={type} onChange={(e) => setType(e.target.value)}><option value="blocked">Blocked</option><option value="maintenance">Maintenance</option></select></Label>
        <Label text="Note (optional)"><input className="field" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></Label>
      </div>
      <Notice error={error} done={done} />
      <div className="flex flex-wrap gap-2"><button className="abtn abtn-main" disabled={busy}>Block these nights</button><button type="button" className="abtn" disabled={busy} onClick={() => void go("clear")}>Open these nights</button></div>
    </form>
  );
}
