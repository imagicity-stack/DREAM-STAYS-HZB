"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { addDays, addMonths, eachNight, formatDate, monthStart, nightsBetween, weekday } from "@/lib/dates";
import { cx } from "@/lib/format";

interface Props {
  today: string; arrival: string; departure: string; roomId?: string; maxNights: number; maxAdvanceDays: number;
  onChange: (arrival: string, departure: string) => void;
}
const HEAD = [["Mon", 1], ["Tue", 2], ["Wed", 3], ["Thu", 4], ["Fri", 5], ["Sat", 6], ["Sun", 0]] as const;

/** Range picker. Nights with nothing free cannot start or sit inside a stay, but you can leave on one. */
export function Calendar({ today, arrival, departure, roomId, maxNights, maxAdvanceDays, onChange }: Props) {
  const [month, setMonth] = useState(monthStart(arrival || today));
  const [soldOut, setSoldOut] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState(false);
  const [cursor, setCursor] = useState(arrival || today);
  const grid = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(false);
  const last = addDays(today, maxAdvanceDays);

  useEffect(() => {
    const stop = new AbortController();
    const q = new URLSearchParams({ from: month, to: addMonths(month, 3), ...(roomId ? { roomId } : {}) });
    api<{ soldOut: string[] }>(`/api/availability/calendar?${q}`, { signal: stop.signal })
      .then((r) => { setSoldOut(new Set(r.soldOut)); setProblem(false); })
      .catch((e: Error) => { if (e.name !== "AbortError") setProblem(true); });
    return () => stop.abort();
  }, [month, roomId]);
  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    grid.current?.querySelector<HTMLElement>(`[data-date="${cursor}"]`)?.focus();
  }, [cursor, month]);

  const picking = Boolean(arrival && !departure);
  const canLeave = (d: string) => picking && d > arrival && nightsBetween(arrival, d) <= maxNights && eachNight(arrival, d).every((n) => !soldOut.has(n));
  const disabled = (d: string) => d < today || d > last || (soldOut.has(d) && !canLeave(d));

  const pick = (d: string) => {
    setCursor(d);
    if (canLeave(d)) onChange(arrival, d);
    else if (!soldOut.has(d)) onChange(d, "");
  };
  const onKey = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = addDays(cursor, step);
    if (next < today || next > last) return;
    moveFocus.current = true;
    setCursor(next);
    if (next < month) setMonth(monthStart(next));
    if (next >= addMonths(month, 2)) setMonth(addMonths(month, 1));
  };

  const renderMonth = (start: string, extra?: string) => {
    const days = nightsBetween(start, addMonths(start, 1));
    const lead = (weekday(start) + 6) % 7;
    return (
      <div key={start} className={extra}>
        <p className="mb-3 text-center font-medium">{formatDate(start, { month: "long", year: "numeric" })}</p>
        <div className="grid grid-cols-7 text-center text-[0.8rem] text-charcoal/75" aria-hidden>{HEAD.map(([h]) => <span key={h} className="py-1">{h}</span>)}</div>
        <div className="grid grid-cols-7 gap-y-1">
          {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const d = addDays(start, i);
            const off = disabled(d);
            const edge = d === arrival || d === departure;
            const within = arrival && departure && d > arrival && d < departure;
            return (
              <button
                key={d} type="button" data-date={d} tabIndex={d === cursor ? 0 : -1} aria-disabled={off} onClick={() => { if (!off) pick(d); }} aria-pressed={edge}
                aria-label={`${formatDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${d === arrival ? ", arrival" : d === departure ? ", departure" : ""}${soldOut.has(d) ? ", nothing free" : ""}`}
                className={cx("aspect-square min-h-10 w-full text-[0.98rem] tabular-nums transition-colors", edge ? "bg-forest text-ivory" : within ? "bg-sage-pale" : !off && "hover:bg-sage-pale", off && !edge && "cursor-not-allowed text-charcoal/45", soldOut.has(d) && d >= today && !edge && "line-through")}
              >{i + 1}</button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="relative" ref={grid} onKeyDown={onKey} role="group" aria-label="Choose arrival and departure dates">
        <button type="button" className="absolute left-0 top-[-0.6rem] z-10 grid size-11 place-items-center disabled:opacity-30" disabled={month <= monthStart(today)} onClick={() => setMonth(addMonths(month, -1))} aria-label="Earlier month"><ChevronLeft size={20} aria-hidden /></button>
        <button type="button" className="absolute right-0 top-[-0.6rem] z-10 grid size-11 place-items-center disabled:opacity-30" disabled={addMonths(month, 1) > last} onClick={() => setMonth(addMonths(month, 1))} aria-label="Later month"><ChevronRight size={20} aria-hidden /></button>
        <div className="grid gap-10 md:grid-cols-2">{renderMonth(month)}{renderMonth(addMonths(month, 1), "hidden md:block")}</div>
      </div>
      <p className="mt-4 min-h-6" aria-live="polite">
        {arrival && departure ? `${formatDate(arrival)} to ${formatDate(departure)}, ${nightsBetween(arrival, departure)} ${nightsBetween(arrival, departure) === 1 ? "night" : "nights"}` : arrival ? `Arriving ${formatDate(arrival)}. Now choose when you leave.` : "Choose your arrival date."}
      </p>
      {problem ? <p className="small mt-1 text-charcoal/80">Free dates could not load. You can still choose dates, and we will check them in the next step.</p> : null}
    </div>
  );
}
