"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { api, ApiError } from "@/lib/api";
import { contactSchema } from "@/lib/contact-schema";
import { formatDate, todayAtProperty } from "@/lib/dates";
import { cx, inr, plural } from "@/lib/format";
import type { Quote } from "@/lib/pricing";
import type { ContactView } from "@/lib/site-types";
import { appCheckHeaders, startAppCheck } from "@/lib/firebase-client";
import { whatsappText, whatsappUrl } from "@/lib/whatsapp";
import { Calendar } from "./Calendar";
import { PriceBreakdown } from "./PriceBreakdown";

interface Option { roomId: string; name: string; available: boolean; reason?: string; capacity: number; quote: Quote | null }
interface Result { nights: number; options: Option[]; alternatives: { arrival: string; departure: string; roomId: string; name: string }[]; couponMessage?: string }
type Contact = z.infer<typeof contactSchema>;

export interface EnquiryProps {
  rooms: { id: string; name: string }[];
  initialRoom?: string;
  contact: Pick<ContactView, "phone" | "whatsapp">;
  rules: { maxNights: number; maxAdvanceDays: number };
  note: string;
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3 py-2">
      <span>{label}</span>
      <span className="flex items-center">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)} className="grid size-11 place-items-center border border-[#8d8371] disabled:opacity-35"><Minus size={15} aria-hidden /></button>
        <output className="w-11 text-center tabular-nums">{value}</output>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)} className="grid size-11 place-items-center border border-[#8d8371] disabled:opacity-35"><Plus size={15} aria-hidden /></button>
      </span>
    </div>
  );
}

const Field = ({ label, error, children, id }: { label: string; error?: string; children: React.ReactNode; id: string }) => (
  <div><label className="field-label" htmlFor={id}>{label}</label>{children}{error ? <p id={`${id}-error`} className="field-error">{error}</p> : null}</div>
);

export function Enquiry({ rooms, initialRoom, contact, rules, note }: EnquiryProps) {
  const [today] = useState(() => todayAtProperty());
  const [arrival, setArrival] = useState("");
  const [departure, setDeparture] = useState("");
  const [party, setParty] = useState({ adults: 2, children: 0, rooms: 1 });
  const [roomId, setRoomId] = useState(initialRoom && rooms.some((r) => r.id === initialRoom) ? initialRoom : "");
  const [coupon, setCoupon] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<{ reference: string; estimate: number | null } | null>(null);
  const key = useRef("");
  const outcome = useRef<HTMLDivElement>(null);
  const form = useForm<Contact>({ resolver: zodResolver(contactSchema), defaultValues: { name: "", phone: "", email: "", message: "", website: "" }, mode: "onTouched" });
  const { errors, isSubmitting } = form.formState;

  useEffect(() => { if (result || receipt) outcome.current?.focus({ preventScroll: false }); }, [result, receipt]);

  // Any change to the stay clears old results, so nobody submits against stale availability.
  const change = (fn: () => void) => { fn(); setResult(null); setError(""); };

  const check = async (dates = { arrival, departure }, room = roomId) => {
    if (!dates.arrival || !dates.departure) return setError("Choose both your arrival and departure dates.");
    setChecking(true);
    setError("");
    try {
      const q = new URLSearchParams({ ...dates, adults: String(party.adults), children: String(party.children), rooms: String(party.rooms), ...(room ? { roomId: room } : {}), ...(coupon.trim() ? { coupon: coupon.trim() } : {}) });
      const r = await api<Result>(`/api/availability?${q}`);
      setResult(r);
      const free = r.options.filter((o) => o.available);
      if (!room && free.length === 1) setRoomId(free[0]!.roomId);
      void startAppCheck();
    } catch (e) {
      setError(Object.values((e as ApiError).details?.fields ?? {})[0] ?? (e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  const chosen = result?.options.find((o) => o.roomId === roomId && o.available);
  const anyFree = result?.options.some((o) => o.available);

  const send = form.handleSubmit(async (values) => {
    setError("");
    key.current ||= crypto.randomUUID();
    try {
      const r = await api<{ reference: string; estimate: number | null }>("/api/enquiries", {
        headers: await appCheckHeaders(),
        body: { kind: "stay", arrival, departure, ...party, ...(roomId ? { roomId } : {}), ...(coupon.trim() ? { coupon: coupon.trim() } : {}), ...values, idempotencyKey: key.current },
      });
      key.current = "";
      setReceipt(r);
    } catch (e) {
      const err = e as ApiError;
      for (const [name, message] of Object.entries(err.details?.fields ?? {})) if (name in values) form.setError(name as keyof Contact, { message });
      setError(err.message);
      if (err.status === 409) {
        // Someone took the room in between. Keep the contact details and show other dates.
        setResult({ nights: 0, options: [], alternatives: (err.details?.alternatives as Result["alternatives"]) ?? [] });
      }
    }
  });

  const values = form.watch();
  const draft = whatsappText({
    roomName: rooms.find((r) => r.id === roomId)?.name, arrival, departure, adults: party.adults, children: party.children, roomCount: party.rooms,
    name: values.name.trim() || undefined, phone: values.phone.trim() || undefined, reference: receipt?.reference,
  });
  const direct = contact.phone || contact.whatsapp ? (
    <div className="flex flex-wrap gap-3">
      {contact.whatsapp ? <a className="btn btn-line" target="_blank" rel="noopener noreferrer" href={whatsappUrl(contact.whatsapp, draft)}>Book via WhatsApp</a> : null}
      {contact.phone ? <a className="btn btn-line" href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>Call the Property</a> : null}
    </div>
  ) : null;

  if (receipt)
    return (
      <div ref={outcome} tabIndex={-1} className="bg-ivory p-6 outline-none sm:p-10" role="status">
        <h3 className="title text-forest">Enquiry received</h3>
        <p className="lead mt-5">Your reference is <strong className="whitespace-nowrap font-medium">{receipt.reference}</strong>. Please keep it.</p>
        <dl className="dashed-rows closed mt-7 text-earth">
          {[["Dates", `${formatDate(arrival)} to ${formatDate(departure)}`], ["Party", `${plural(party.adults, "adult")}${party.children ? `, ${plural(party.children, "child", "children")}` : ""}, ${plural(party.rooms, "room")}`], ["Room", rooms.find((r) => r.id === roomId)?.name ?? "Any suitable room"], ...(receipt.estimate ? [["Estimate", inr(receipt.estimate)]] : [])].map(([k, v]) => <div key={k} className="flex justify-between gap-6 py-3 text-charcoal"><dt>{k}</dt><dd className="text-right">{v}</dd></div>)}
        </dl>
        <p className="my-7">{note}</p>
        {direct}
        <button type="button" className="link mt-7" onClick={() => { setReceipt(null); setResult(null); setArrival(""); setDeparture(""); }}>Ask about other dates</button>
      </div>
    );

  return (
    <div className="bg-ivory p-5 text-charcoal sm:p-9">
      <Calendar today={today} arrival={arrival} departure={departure} roomId={roomId || undefined} {...rules} onChange={(a, d) => change(() => { setArrival(a); setDeparture(d); })} />
      <div className="mt-7 grid gap-x-10 gap-y-5 md:grid-cols-2">
        <div>
          <Stepper label="Adults" min={1} max={30} value={party.adults} onChange={(adults) => change(() => setParty({ ...party, adults }))} />
          <Stepper label="Children" min={0} max={20} value={party.children} onChange={(children) => change(() => setParty({ ...party, children }))} />
          <Stepper label="Rooms" min={1} max={10} value={party.rooms} onChange={(n) => change(() => setParty({ ...party, rooms: n }))} />
        </div>
        <div className="space-y-5">
          {rooms.length ? <Field id="eq-room" label="Preferred room"><select id="eq-room" className="field" value={roomId} onChange={(e) => change(() => setRoomId(e.target.value))}><option value="">Any room</option>{rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field> : null}
          <Field id="eq-code" label="Offer code (optional)"><input id="eq-code" className="field uppercase" value={coupon} maxLength={30} autoComplete="off" onChange={(e) => change(() => setCoupon(e.target.value))} /></Field>
        </div>
      </div>
      <button type="button" className={cx("btn mt-7 w-full", result && anyFree ? "btn-line text-forest" : "btn-solid")} disabled={checking} onClick={() => void check()}>{checking ? "Checking" : "Enquire About Availability"}</button>
      {error ? <div role="alert" className="mt-5 bg-[#f6e3dc] p-4 text-[#6f2115]"><p>{error}</p></div> : null}
      {error && !result ? <div className="mt-4">{direct}</div> : null}

      {result ? (
        <div ref={outcome} tabIndex={-1} className="mt-9 outline-none">
          {anyFree ? (
            <>
              <h3 className="heading text-forest">{chosen ? `${chosen.name} is free` : "Choose a room"}</h3>
              <fieldset className="mt-4"><legend className="sr-only">Rooms for your dates</legend>
                <div className="dashed-rows closed text-earth">
                  {result.options.map((o) => (
                    <label key={o.roomId} className={cx("flex items-start gap-4 py-4 text-charcoal", !o.available && "text-charcoal/70")}>
                      <input type="radio" name="room-choice" className="mt-1.5 size-4 accent-forest" disabled={!o.available} checked={roomId === o.roomId} onChange={() => setRoomId(o.roomId)} />
                      <span className="grow"><span className="block font-medium">{o.name}</span><span className="small">{o.available ? `Sleeps ${o.capacity} in each room` : o.reason}</span></span>
                      <span className="text-right tabular-nums">{o.available ? (o.quote ? inr(o.quote.total) : "Rate on request") : ""}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {result.couponMessage ? <p className="mt-4 text-[#8f2c1e]">{result.couponMessage}</p> : null}
              {chosen?.quote ? <div className="mt-6 bg-sage-pale p-5"><PriceBreakdown quote={chosen.quote} /></div> : chosen ? <p className="mt-6 bg-sage-pale p-5">The property will confirm the rate for these dates.</p> : null}

              <form noValidate onSubmit={send} className="mt-9 grid gap-5 sm:grid-cols-2">
                <h3 className="heading text-forest sm:col-span-2">Your details</h3>
                <Field id="eq-name" label="Full name" error={errors.name?.message}><input id="eq-name" className="field" autoComplete="name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? "eq-name-error" : undefined} {...form.register("name")} /></Field>
                <Field id="eq-phone" label="Phone" error={errors.phone?.message}><input id="eq-phone" type="tel" className="field" autoComplete="tel" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "eq-phone-error" : undefined} {...form.register("phone")} /></Field>
                <div className="sm:col-span-2"><Field id="eq-email" label="Email" error={errors.email?.message}><input id="eq-email" type="email" className="field" autoComplete="email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "eq-email-error" : undefined} {...form.register("email")} /></Field></div>
                <div className="sm:col-span-2"><Field id="eq-message" label="Special requests (optional)" error={errors.message?.message}><textarea id="eq-message" rows={3} className="field" {...form.register("message")} /></Field></div>
                <div className="absolute left-[-9999px]" aria-hidden="true"><label htmlFor="eq-website">Leave this empty</label><input id="eq-website" tabIndex={-1} autoComplete="off" {...form.register("website")} /></div>
                <p className="small sm:col-span-2">{note}</p>
                <div className="flex flex-wrap gap-3 sm:col-span-2">
                  <button type="submit" className="btn btn-solid grow sm:grow-0" disabled={isSubmitting}>{isSubmitting ? "Sending" : error ? "Try Again" : "Send an Enquiry"}</button>
                  {direct}
                </div>
              </form>
            </>
          ) : (
            <>
              <h3 className="heading text-forest">Nothing free for that choice</h3>
              {result.options.length ? <ul className="mt-3 space-y-1">{result.options.map((o) => <li key={o.roomId}>{o.name}: {o.reason}</li>)}</ul> : result.alternatives.length ? null : <p className="mt-3">There are no rooms open for online enquiries on those dates.</p>}
              {result.alternatives.length ? (
                <div className="mt-6"><p className="mb-3 font-medium">These dates are open:</p><div className="flex flex-col items-start gap-2">
                  {result.alternatives.map((a) => <button key={a.arrival} type="button" className="btn btn-line text-forest" onClick={() => { setArrival(a.arrival); setDeparture(a.departure); setRoomId(a.roomId); void check({ arrival: a.arrival, departure: a.departure }, a.roomId); }}>{formatDate(a.arrival, { day: "numeric", month: "short" })} to {formatDate(a.departure, { day: "numeric", month: "short" })}, {a.name}</button>)}
                </div></div>
              ) : null}
              <div className="mt-6">{direct}</div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
