import "server-only";
import { createHash, randomInt } from "node:crypto";
import { FieldValue, type DocumentReference, type Transaction } from "firebase-admin/firestore";
import { z } from "zod";
import {
  BOOKING_SOURCES, BOOKING_STATUSES, canTransition, holdsInventory, paymentStatus, STATUS_LABELS, type BookingStatus,
} from "@/lib/booking-status";
import { addDays, eachNight, isISODate, nightsBetween, todayAtProperty } from "@/lib/dates";
import { emailInput, nameInput, phoneInput } from "@/lib/contact-schema";
import { normalisePhone } from "@/lib/format";
import { buildQuote, discountRejection, minimumNights, type Discount, type Quote, type RatePlan } from "@/lib/pricing";
import type { AssignedUnit, Booking, Enquiry } from "@/lib/types";
import { DEFAULT_SETTINGS } from "@/content/defaults";
import { activityEntry, notify, touch, type Actor } from "./activity";
import { conflict, invalid, notFound } from "./errors";
import { db, nowIso } from "./firebase";

// ---------------------------------------------------------------- shared input

export const isoDate = z.string().refine(isISODate, "Choose a valid date");

export interface RoomRecord extends RatePlan {
  id: string;
  name: string;
  slug: string;
  status: string;
  hidden?: boolean;
  capacity: number;
  maxAdults?: number | null;
  unitLabels: string[];
}
interface BookingRules { weekendDays: number[]; maxNights: number; maxAdvanceDays: number; taxPercent: number }

export async function loadRules(): Promise<BookingRules> {
  const [b, o] = await db().getAll(db().doc("settings/booking"), db().doc("settings/operations"));
  const booking = { ...DEFAULT_SETTINGS.booking, ...b!.data() } as { weekendDays: string[]; maxNights: number; maxAdvanceDays: number };
  return {
    weekendDays: booking.weekendDays.map(Number), maxNights: booking.maxNights, maxAdvanceDays: booking.maxAdvanceDays,
    taxPercent: Number(o!.data()?.taxPercent ?? 0),
  };
}

export async function loadRooms(includeHidden: boolean): Promise<RoomRecord[]> {
  const snap = await db().collection("rooms").where("status", "==", "published").get();
  return snap.docs.map((d) => ({ ...(d.data() as RoomRecord), id: d.id })).filter((r) => includeHidden || !r.hidden)
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ------------------------------------------------------------------- inventory

export interface UnitHold {
  type: "booking" | "blocked" | "maintenance";
  state?: "confirmed" | "occupied";
  bookingId?: string;
  note?: string;
}
export interface InventoryDoc { roomId: string; date: string; units: Record<string, UnitHold> }

const inventoryRef = (roomId: string, date: string) => db().doc(`roomInventory/${roomId}_${date}`);

export async function readInventory(from: string, toExclusive: string): Promise<Map<string, InventoryDoc>> {
  const snap = await db().collection("roomInventory").where("date", ">=", from).where("date", "<", toExclusive).get();
  return new Map(snap.docs.map((d) => [d.id, d.data() as InventoryDoc]));
}

export function freeUnits(room: Pick<RoomRecord, "id" | "unitLabels">, nights: string[], inventory: Map<string, InventoryDoc>): string[] {
  return room.unitLabels.filter((u) => nights.every((n) => !inventory.get(`${room.id}_${n}`)?.units[u]));
}

// ------------------------------------------------------------------ availability

export const staySearch = z.object({
  arrival: isoDate,
  departure: isoDate,
  adults: z.coerce.number().int().min(1, "At least one adult").max(40),
  children: z.coerce.number().int().min(0).max(40).default(0),
  rooms: z.coerce.number().int().min(1, "At least one room").max(10),
  roomId: z.string().max(100).optional(),
  coupon: z.string().trim().max(30).optional(),
});
export type StaySearch = z.infer<typeof staySearch>;

export function checkStayDates(s: { arrival: string; departure: string }, rules: BookingRules, today = todayAtProperty()) {
  if (s.arrival < today) throw invalid("Arrival is in the past.", { fields: { arrival: "Choose today or a later date" } });
  if (s.departure <= s.arrival) throw invalid("Departure must be after arrival.", { fields: { departure: "Choose a date after arrival" } });
  if (nightsBetween(s.arrival, s.departure) > rules.maxNights)
    throw invalid(`Stays online are limited to ${rules.maxNights} nights.`, { fields: { departure: `Choose up to ${rules.maxNights} nights` } });
  if (nightsBetween(today, s.arrival) > rules.maxAdvanceDays)
    throw invalid("Those dates are too far ahead.", { fields: { arrival: `Choose a date within ${rules.maxAdvanceDays} days` } });
}

export async function findCoupon(code?: string | null): Promise<Discount | null> {
  if (!code) return null;
  const snap = await db().collection("coupons").where("code", "==", code.toUpperCase().replace(/\s+/g, "")).get();
  const doc = snap.docs.find((d) => d.data().status === "published");
  return doc ? ({ ...doc.data(), id: doc.id } as Discount) : null;
}

async function activeOffers(): Promise<Discount[]> {
  const snap = await db().collection("offers").where("status", "==", "published").get();
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Discount).filter((o) => o.active);
}

export interface RoomOption {
  roomId: string; name: string; slug: string; capacity: number; free: number;
  available: boolean; reason?: string; quote: Quote | null;
}

function fits(room: RoomRecord, s: { adults: number; children: number; rooms: number }): string | undefined {
  if (s.adults + s.children > room.capacity * s.rooms) return `Sleeps ${room.capacity} in each room. Add a room or choose a larger one.`;
  if (room.maxAdults && s.adults > room.maxAdults * s.rooms) return `Takes up to ${room.maxAdults} adults in each room.`;
}

export async function searchStay(s: StaySearch) {
  const today = todayAtProperty();
  const rules = await loadRules();
  checkStayDates(s, rules, today);
  const windowFrom = [addDays(s.arrival, -14), today].sort().at(-1)!;
  const windowTo = addDays(s.departure, 21);
  const [allRooms, inventory, offers, coupon] = await Promise.all([
    loadRooms(false), readInventory(windowFrom, windowTo), activeOffers(), findCoupon(s.coupon),
  ]);
  const rooms = s.roomId ? allRooms.filter((r) => r.id === s.roomId) : allRooms;
  if (s.roomId && !rooms.length) throw notFound("That room");
  const nights = eachNight(s.arrival, s.departure);

  const evaluate = (room: RoomRecord, arrival: string, dates: string[]) => {
    const free = freeUnits(room, dates, inventory).length;
    const min = minimumNights(room, arrival);
    const reason = fits(room, s) ?? (dates.length < min ? `Needs at least ${min} nights for these dates.` : free < s.rooms ? (free ? `Only ${free} left for these dates.` : "Taken for these dates.") : undefined);
    return { free, reason };
  };

  let couponMessage: string | undefined;
  if (s.coupon && !coupon) couponMessage = "We could not find that code.";
  const options: RoomOption[] = rooms.map((room) => {
    const { free, reason } = evaluate(room, s.arrival, nights);
    const quote = buildQuote({
      lines: [{ roomId: room.id, name: room.name, count: s.rooms, plan: room }],
      arrival: s.arrival, departure: s.departure, today, weekendDays: rules.weekendDays, taxPercent: rules.taxPercent, offers, coupon,
    });
    if (coupon && quote) {
      const why = discountRejection(coupon, { ...s, today, subtotal: quote.subtotal, roomIds: [room.id], weekendDays: rules.weekendDays });
      if (why) couponMessage = why;
    }
    return { roomId: room.id, name: room.name, slug: room.slug, capacity: room.capacity, free, available: !reason, reason, quote };
  });

  const alternatives: { arrival: string; departure: string; roomId: string; name: string }[] = [];
  if (!options.some((o) => o.available)) {
    const length = nights.length;
    const shifts = Array.from({ length: 14 }, (_, i) => [i + 1, -(i + 1)]).flat();
    for (const shift of shifts) {
      if (alternatives.length >= 3) break;
      const arrival = addDays(s.arrival, shift);
      if (arrival < today) continue;
      const dates = eachNight(arrival, addDays(arrival, length));
      const room = rooms.find((r) => !evaluate(r, arrival, dates).reason);
      if (room) alternatives.push({ arrival, departure: addDays(arrival, length), roomId: room.id, name: room.name });
    }
  }
  return { nights: nights.length, options, alternatives, couponMessage };
}

/** Dates with nothing left to book, for greying out the calendar. */
export async function soldOutNights(from: string, toExclusive: string, roomId?: string): Promise<string[]> {
  const [rooms, inventory] = await Promise.all([loadRooms(false), readInventory(from, toExclusive)]);
  const wanted = roomId ? rooms.filter((r) => r.id === roomId) : rooms;
  if (!wanted.length) return [];
  return eachNight(from, toExclusive).filter((n) => wanted.every((r) => freeUnits(r, [n], inventory).length === 0));
}

// ------------------------------------------------------------------------ guests

export const guestIdFor = (phone: string) => `g_${createHash("sha256").update(normalisePhone(phone)).digest("hex").slice(0, 24)}`;

function writeGuest(tx: Transaction, g: { name: string; phone: string; email: string }, existing: boolean): string {
  const id = guestIdFor(g.phone);
  tx.set(db().doc(`guests/${id}`), {
    name: g.name, phone: normalisePhone(g.phone), ...(g.email ? { email: g.email.toLowerCase() } : {}), updatedAt: nowIso(),
    ...(existing ? {} : { createdAt: nowIso(), notes: "" }),
  }, { merge: true });
  return id;
}

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const code = (n: number) => Array.from({ length: n }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const reference = (prefix: string) => `${prefix}-${todayAtProperty().slice(2, 7).replace("-", "")}-${code(6)}`;

// --------------------------------------------------------------------- enquiries

const contactFields = {
  name: nameInput,
  phone: phoneInput,
  email: emailInput,
  message: z.string().trim().max(2000).default(""),
  idempotencyKey: z.uuid(),
  // Hidden from people. Bots fill it in.
  website: z.string().max(200).default(""),
};
export const enquiryInput = z.discriminatedUnion("kind", [
  staySearch.extend({ kind: z.literal("stay"), ...contactFields }),
  z.object({ kind: z.literal("message"), ...contactFields, message: z.string().trim().min(5, "Write a short message").max(2000) }),
]);

export async function createEnquiry(input: z.infer<typeof enquiryInput>): Promise<{ enquiry: Enquiry; created: boolean }> {
  const id = `e_${createHash("sha256").update(input.idempotencyKey).digest("hex").slice(0, 24)}`;
  const ref = db().doc(`enquiries/${id}`);
  const already = await ref.get();
  if (already.exists) return { enquiry: { ...(already.data() as Enquiry), id }, created: false };

  let stay: Partial<Enquiry> = {};
  if (input.kind === "stay") {
    const result = await searchStay(input);
    const chosen = input.roomId ? result.options[0] : result.options.find((o) => o.available);
    if (!chosen?.available)
      throw conflict(chosen?.reason ? `That selection is no longer available. ${chosen.reason}` : "Those dates are no longer available.", { alternatives: result.alternatives });
    stay = {
      arrival: input.arrival, departure: input.departure, roomCount: input.rooms, adults: input.adults, children: input.children,
      ...(input.roomId ? { roomId: chosen.roomId, roomName: chosen.name } : {}),
      couponCode: input.coupon && !result.couponMessage ? input.coupon.toUpperCase() : null,
      estimate: chosen.quote?.total ?? null,
    };
  }
  const at = nowIso();
  const guestRef = db().doc(`guests/${guestIdFor(input.phone)}`);
  const result = await db().runTransaction(async (tx) => {
    const [existing, guest] = await tx.getAll(ref, guestRef);
    if (existing!.exists) return { enquiry: { ...(existing!.data() as Enquiry), id }, created: false };
    const enquiry: Omit<Enquiry, "id"> = {
      reference: reference("ENQ"), kind: input.kind, status: "new_enquiry", guestId: guestRef.id,
      name: input.name, phone: normalisePhone(input.phone), email: input.email.toLowerCase(), message: input.message,
      staffNotes: "", bookingId: null, createdAt: at, updatedAt: at, ...stay,
    };
    // A public form may create a guest profile but never overwrite one staff already keep.
    if (!guest!.exists) writeGuest(tx, input, false);
    tx.create(ref, enquiry);
    return { enquiry: { ...enquiry, id }, created: true };
  });
  if (result.created)
    await notify({
      type: "enquiry", title: input.kind === "stay" ? `New stay enquiry ${result.enquiry.reference}` : `New message ${result.enquiry.reference}`,
      link: `/admin/enquiries?open=${id}`, roles: ["super_admin", "manager", "receptionist"],
    });
  return result;
}

// ---------------------------------------------------------------------- bookings

const lineInput = z.array(z.object({ roomId: z.string().min(1).max(100), count: z.number().int().min(1).max(20) })).min(1, "Choose at least one room").max(10)
  .refine((l) => new Set(l.map((x) => x.roomId)).size === l.length, "List each room once and raise its count");

export const bookingInput = z.object({
  guestName: z.string().trim().min(2, "Enter the guest's name").max(100),
  phone: phoneInput,
  email: z.union([emailInput, z.literal("")]).default(""),
  arrival: isoDate,
  departure: isoDate,
  lines: lineInput,
  adults: z.number().int().min(1).max(100),
  children: z.number().int().min(0).max(100).default(0),
  source: z.enum(BOOKING_SOURCES),
  platform: z.string().trim().max(80).default(""),
  couponCode: z.string().trim().max(30).nullable().default(null),
  specialRequests: z.string().trim().max(2000).default(""),
  staffNotes: z.string().trim().max(4000).default(""),
  totalOverride: z.number().int().min(0).max(100_000_000).nullable().default(null),
});
export type BookingInput = z.infer<typeof bookingInput>;

interface Priced { snapshot: Quote | null; total: number; overridden: boolean }

/** All reads. Call before any write in the transaction. */
async function priceInTx(tx: Transaction, b: Pick<BookingInput, "arrival" | "departure" | "lines" | "adults" | "children" | "couponCode">, override: number | null, creditUse?: Quote | null, bookedOn?: string): Promise<Priced & { rooms: Map<string, RoomRecord> }> {
  const fs = db();
  const roomSnaps = await tx.getAll(...b.lines.map((l) => fs.doc(`rooms/${l.roomId}`)));
  const rooms = new Map<string, RoomRecord>();
  for (const s of roomSnaps) {
    if (!s.exists || s.data()!.status !== "published") throw invalid("A selected room is not published, so it cannot be booked.", { fields: { lines: "Choose a published room" } });
    rooms.set(s.id, { ...(s.data() as RoomRecord), id: s.id });
  }
  const capacity = b.lines.reduce((n, l) => n + rooms.get(l.roomId)!.capacity * l.count, 0);
  if (b.adults + b.children > capacity) throw invalid(`The selected rooms sleep ${capacity}.`, { fields: { adults: "Too many guests for these rooms" } });

  const [bookingRules, operations] = await tx.getAll(fs.doc("settings/booking"), fs.doc("settings/operations"));
  const offersSnap = await tx.get(fs.collection("offers").where("status", "==", "published"));
  const used = new Set(creditUse?.discounts.map((d) => d.id));
  // A booking that already counted against a limit must not lose its own discount when re-priced.
  const credit = (d: Discount): Discount => (used.has(d.id) ? { ...d, usageCount: Math.max(0, (d.usageCount ?? 0) - 1) } : d);
  let coupon: Discount | null = null;
  if (b.couponCode) {
    const snap = await tx.get(fs.collection("coupons").where("code", "==", b.couponCode.toUpperCase()));
    const doc = snap.docs.find((d) => d.data().status === "published");
    if (!doc) throw invalid("That coupon code does not exist.", { fields: { couponCode: "Check the code" } });
    coupon = credit({ ...doc.data(), id: doc.id } as Discount);
  }
  const weekendDays = ((bookingRules!.data()?.weekendDays ?? DEFAULT_SETTINGS.booking!.weekendDays) as string[]).map(Number);
  const today = bookedOn ?? todayAtProperty();
  const snapshot = buildQuote({
    lines: b.lines.map((l) => ({ roomId: l.roomId, name: rooms.get(l.roomId)!.name, count: l.count, plan: rooms.get(l.roomId)! })),
    arrival: b.arrival, departure: b.departure, today, weekendDays, taxPercent: Number(operations!.data()?.taxPercent ?? 0),
    offers: offersSnap.docs.map((d) => credit({ ...d.data(), id: d.id } as Discount)), coupon,
  });
  if (coupon && snapshot) {
    const why = discountRejection(coupon, { arrival: b.arrival, departure: b.departure, today, subtotal: snapshot.subtotal, roomIds: b.lines.map((l) => l.roomId), weekendDays });
    if (why) throw invalid(why, { fields: { couponCode: why } });
  }
  return { rooms, snapshot, total: override ?? snapshot?.total ?? 0, overridden: override !== null };
}

interface Holding { arrival: string; departure: string; assigned: AssignedUnit[] }

/**
 * Reads every affected night, drops this booking's old holds, then assigns
 * units that are free for the whole stay. Throws before writing anything if a
 * night is taken. The returned function performs the writes.
 */
async function planInventory(
  tx: Transaction, bookingId: string, previous: Holding | null,
  next: { arrival: string; departure: string; lines: { roomId: string; count: number }[]; rooms: Map<string, RoomRecord>; state: "confirmed" | "occupied" } | null,
): Promise<{ assigned: AssignedUnit[]; write: () => void }> {
  const refs = new Map<string, DocumentReference>();
  for (const a of previous?.assigned ?? []) for (const n of eachNight(previous!.arrival, previous!.departure)) refs.set(`${a.roomId}_${n}`, inventoryRef(a.roomId, n));
  const nights = next ? eachNight(next.arrival, next.departure) : [];
  for (const l of next?.lines ?? []) for (const n of nights) refs.set(`${l.roomId}_${n}`, inventoryRef(l.roomId, n));
  const snaps = refs.size ? await tx.getAll(...refs.values()) : [];
  const state = new Map<string, InventoryDoc>();
  for (const s of snaps) {
    const split = s.id.lastIndexOf("_");
    const data = s.data() as InventoryDoc | undefined;
    const units = Object.fromEntries(Object.entries(data?.units ?? {}).filter(([, u]) => u.bookingId !== bookingId));
    state.set(s.id, { roomId: s.id.slice(0, split), date: s.id.slice(split + 1), units });
  }
  const assigned: AssignedUnit[] = [];
  for (const line of next?.lines ?? []) {
    const room = next!.rooms.get(line.roomId)!;
    const free = freeUnits(room, nights, state);
    if (free.length < line.count) {
      const clashes = nights.filter((n) => freeUnits(room, [n], state).length < line.count);
      throw conflict(`${room.name} is not free for the whole stay. Nothing was changed.`, { roomId: room.id, nights: clashes });
    }
    const kept = (previous?.assigned ?? []).filter((a) => a.roomId === line.roomId).map((a) => a.unit).filter((u) => free.includes(u));
    const chosen = [...kept, ...free.filter((u) => !kept.includes(u))].slice(0, line.count);
    for (const unit of chosen) {
      assigned.push({ roomId: room.id, roomName: room.name, unit });
      for (const n of nights) state.get(`${room.id}_${n}`)!.units[unit] = { type: "booking", state: next!.state, bookingId };
    }
  }
  return {
    assigned,
    write: () => {
      for (const [id, doc] of state) {
        if (Object.keys(doc.units).length) tx.set(refs.get(id)!, doc);
        else tx.delete(refs.get(id)!);
      }
    },
  };
}

/** Counts offers and coupons when a stay is confirmed and gives them back when it is released. */
function writeUsage(tx: Transaction, before: Quote | null, after: Quote | null) {
  const change = new Map<string, number>();
  for (const [quote, step] of [[before, -1], [after, 1]] as const)
    for (const d of quote?.discounts ?? []) {
      const path = `${d.kind === "offer" ? "offers" : "coupons"}/${d.id}`;
      change.set(path, (change.get(path) ?? 0) + step);
    }
  for (const [path, n] of change) if (n) tx.set(db().doc(path), { usageCount: FieldValue.increment(n) }, { merge: true });
}

const log = (tx: Transaction, actor: Actor, action: string, id: string, detail = "") =>
  tx.set(db().collection("activityLogs").doc(), activityEntry(actor, action, `bookings/${id}`, detail));

export const money = (b: { total: number; received: number; refunded: number }) => ({
  balance: b.total - (b.received - b.refunded),
  paymentStatus: paymentStatus(b.total, b.received, b.refunded),
});

function assertBookingDates(b: { arrival: string; departure: string }) {
  if (b.departure <= b.arrival) throw invalid("Departure must be after arrival.", { fields: { departure: "Choose a date after arrival" } });
  if (nightsBetween(b.arrival, b.departure) > 90) throw invalid("Split stays longer than 90 nights into separate bookings.", { fields: { departure: "Choose up to 90 nights" } });
}

export async function createBooking(
  input: BookingInput, status: "new_enquiry" | "pending_confirmation" | "confirmed", actor: Actor,
  options: { enquiryId?: string; idempotencyKey?: string } = {},
): Promise<Booking> {
  assertBookingDates(input);
  const id = options.enquiryId ? undefined : options.idempotencyKey;
  // A repeated click or retry lands on the same marker and returns the first booking.
  const marker = id ? db().doc(`bookingKeys/${createHash("sha256").update(id).digest("hex").slice(0, 32)}`) : null;
  const ref = db().doc(`bookings/${reference("DS")}`);
  const booking = await db().runTransaction(async (tx) => {
    if (marker) {
      const seen = (await tx.get(marker)).data();
      if (seen) return { ...((await tx.get(db().doc(`bookings/${seen.bookingId}`))).data() as Booking), id: seen.bookingId as string };
    }
    if ((await tx.get(ref)).exists) throw conflict("Please try that again.");
    const enquiryRef = options.enquiryId ? db().doc(`enquiries/${options.enquiryId}`) : null;
    if (enquiryRef) {
      const enquiry = (await tx.get(enquiryRef)).data() as Enquiry | undefined;
      if (!enquiry) throw notFound("That enquiry");
      if (enquiry.bookingId) throw conflict(`This enquiry is already booking ${enquiry.bookingId}.`, { bookingId: enquiry.bookingId });
    }
    const guest = await tx.get(db().doc(`guests/${guestIdFor(input.phone)}`));
    const priced = await priceInTx(tx, input, input.totalOverride);
    const plan = status === "confirmed"
      ? await planInventory(tx, ref.id, null, { ...input, rooms: priced.rooms, state: "confirmed" })
      : { assigned: [], write: () => {} };

    const at = nowIso();
    const { totalOverride: _o, lines, ...rest } = input;
    void _o;
    const data = {
      ...rest, phone: normalisePhone(input.phone), email: input.email.toLowerCase(), couponCode: input.couponCode?.toUpperCase() ?? null,
      lines, roomIds: lines.map((l) => l.roomId), assigned: plan.assigned, status, guestId: guestIdFor(input.phone),
      total: priced.total, received: 0, refunded: 0, ...money({ total: priced.total, received: 0, refunded: 0 }),
      priceSnapshot: priced.snapshot, totalOverridden: priced.overridden, enquiryId: options.enquiryId ?? null,
      history: [{ status, at, by: actor.name }], createdAt: at, updatedAt: at,
    };
    plan.write();
    writeGuest(tx, { name: input.guestName, phone: input.phone, email: input.email }, guest.exists);
    tx.create(ref, data);
    if (marker) tx.create(marker, { bookingId: ref.id, createdAt: at });
    if (enquiryRef) tx.update(enquiryRef, { status: "converted", bookingId: ref.id, updatedAt: at, ...(status === "confirmed" ? { confirmedAt: at } : {}) });
    if (status === "confirmed") writeUsage(tx, null, priced.overridden ? null : priced.snapshot);
    log(tx, actor, "booking.created", ref.id, STATUS_LABELS[status]);
    return { ...data, id: ref.id } as Booking;
  });
  await touch();
  return booking;
}

export async function updateBooking(id: string, input: BookingInput, actor: Actor): Promise<Booking> {
  assertBookingDates(input);
  const ref = db().doc(`bookings/${id}`);
  const result = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("That booking");
    const current = { ...(snap.data() as Booking), id };
    if (["checked_out", "cancelled", "no_show"].includes(current.status))
      throw conflict(`A ${STATUS_LABELS[current.status].toLowerCase()} booking cannot be edited.`);
    if (current.status === "checked_in" && input.arrival !== current.arrival) throw invalid("The guest has already checked in, so arrival is fixed.", { fields: { arrival: "Keep the original arrival" } });
    const guest = await tx.get(db().doc(`guests/${guestIdFor(input.phone)}`));
    const holding = holdsInventory(current.status);
    const priced = await priceInTx(tx, input, input.totalOverride, holding && !current.totalOverridden ? current.priceSnapshot : null, todayAtProperty(new Date(current.createdAt)));
    const sameStay = current.arrival === input.arrival && current.departure === input.departure &&
      JSON.stringify(current.lines) === JSON.stringify(input.lines) && (current.couponCode ?? null) === (input.couponCode?.toUpperCase() ?? null);
    // A confirmed price is a promise. Rate changes made later do not touch it.
    const keep = holding && sameStay && input.totalOverride === null && !current.totalOverridden;
    const snapshot = keep ? current.priceSnapshot : priced.snapshot;
    const total = keep ? current.total : priced.total;
    const plan = holding
      ? await planInventory(tx, id, current, { ...input, rooms: priced.rooms, state: current.status === "checked_in" ? "occupied" : "confirmed" })
      : { assigned: current.assigned, write: () => {} };
    const { totalOverride: _o, ...rest } = input;
    void _o;
    const change = {
      ...rest, phone: normalisePhone(input.phone), email: input.email.toLowerCase(), couponCode: input.couponCode?.toUpperCase() ?? null,
      roomIds: input.lines.map((l) => l.roomId), assigned: plan.assigned, guestId: guestIdFor(input.phone),
      total, ...money({ total, received: current.received, refunded: current.refunded }),
      priceSnapshot: snapshot, totalOverridden: priced.overridden, updatedAt: nowIso(),
    };
    plan.write();
    writeGuest(tx, { name: input.guestName, phone: input.phone, email: input.email }, guest.exists);
    tx.update(ref, change);
    if (holding) writeUsage(tx, current.totalOverridden ? null : current.priceSnapshot, priced.overridden ? null : snapshot);
    log(tx, actor, "booking.updated", id, sameStay ? "" : "Dates or rooms changed");
    return { ...current, ...change };
  });
  await touch();
  return result as Booking;
}

export const statusInput = z.object({ status: z.enum(BOOKING_STATUSES), note: z.string().trim().max(500).default("") });

export async function changeStatus(id: string, to: BookingStatus, actor: Actor, note = ""): Promise<Booking> {
  const ref = db().doc(`bookings/${id}`);
  const result = await db().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw notFound("That booking");
    const b = { ...(snap.data() as Booking), id };
    if (b.status === to) throw conflict(`This booking is already ${STATUS_LABELS[to].toLowerCase()}.`);
    if (!canTransition(b.status, to)) throw conflict(`A ${STATUS_LABELS[b.status].toLowerCase()} booking cannot become ${STATUS_LABELS[to].toLowerCase()}.`);
    const today = todayAtProperty();
    const at = nowIso();
    const change: Record<string, unknown> = { status: to, updatedAt: at, history: FieldValue.arrayUnion({ status: to, at, by: actor.name, ...(note ? { note } : {}) }) };
    let writeInventory = () => {};
    let usage: [Quote | null, Quote | null] = [null, null];

    if (to === "confirmed") {
      const priced = await priceInTx(tx, b as unknown as BookingInput, b.totalOverridden ? b.total : null);
      const plan = await planInventory(tx, id, null, { ...b, rooms: priced.rooms, state: "confirmed" });
      writeInventory = plan.write;
      Object.assign(change, { assigned: plan.assigned, priceSnapshot: priced.snapshot, total: priced.total, ...money({ ...b, total: priced.total }) });
      usage = [null, priced.overridden ? null : priced.snapshot];
    } else if (to === "checked_in") {
      if (today < b.arrival) throw conflict("This stay has not started yet. Change the arrival date first if the guest is early.");
      if (today >= b.departure) throw conflict("This stay's dates have passed. Mark it as a no show, or change its dates.");
      const rooms = new Map((await tx.getAll(...b.lines.map((l) => db().doc(`rooms/${l.roomId}`)))).map((s) => [s.id, { ...(s.data() as RoomRecord), id: s.id }]));
      writeInventory = (await planInventory(tx, id, b, { ...b, rooms, state: "occupied" })).write;
    } else if (to === "checked_out") {
      // Leaving early frees tonight onwards. Nights already slept stay on record for occupancy.
      if (today < b.departure) {
        const left: Holding = { arrival: today > b.arrival ? today : addDays(b.arrival, 1), departure: b.departure, assigned: b.assigned };
        if (left.arrival < left.departure) writeInventory = (await planInventory(tx, id, left, null)).write;
      }
    } else if (holdsInventory(b.status)) {
      writeInventory = (await planInventory(tx, id, b, null)).write;
      change.assigned = [];
      usage = [b.totalOverridden ? null : b.priceSnapshot, null];
    }
    const enquiryRef = to === "confirmed" && b.enquiryId ? db().doc(`enquiries/${b.enquiryId}`) : null;
    writeInventory();
    writeUsage(tx, ...usage);
    tx.update(ref, change);
    if (enquiryRef) tx.update(enquiryRef, { confirmedAt: at });
    log(tx, actor, "booking.status", id, `${STATUS_LABELS[b.status]} to ${STATUS_LABELS[to]}`);
    return id;
  });
  await touch();
  return { ...((await db().doc(`bookings/${result}`).get()).data() as Booking), id };
}

// ---------------------------------------------------------------------- payments

export const paymentInput = z.object({
  type: z.enum(["payment", "refund"]),
  amount: z.number({ error: "Enter an amount" }).int("Use whole rupees").min(1, "Enter an amount").max(100_000_000),
  method: z.enum(["cash", "upi", "card", "bank_transfer", "platform"]),
  reference: z.string().trim().max(120).default(""),
  date: isoDate,
  idempotencyKey: z.uuid(),
});

export async function recordPayment(bookingId: string, input: z.infer<typeof paymentInput>, actor: Actor) {
  if (input.date > todayAtProperty()) throw invalid("A payment cannot be dated in the future.", { fields: { date: "Choose today or earlier" } });
  const ref = db().doc(`bookings/${bookingId}`);
  const payRef = db().doc(`payments/p_${createHash("sha256").update(`${bookingId}|${input.idempotencyKey}`).digest("hex").slice(0, 28)}`);
  await db().runTransaction(async (tx) => {
    const [snap, done] = await tx.getAll(ref, payRef);
    if (!snap!.exists) throw notFound("That booking");
    if (done!.exists) return;
    const b = snap!.data() as Booking;
    const received = b.received + (input.type === "payment" ? input.amount : 0);
    const refunded = b.refunded + (input.type === "refund" ? input.amount : 0);
    if (refunded > received) throw invalid("A refund cannot be more than the amount received.", { fields: { amount: `Up to ${b.received - b.refunded}` } });
    const { idempotencyKey: _k, ...payment } = input;
    void _k;
    tx.create(payRef, { ...payment, bookingId, guestId: b.guestId, guestName: b.guestName, recordedBy: actor.name, createdAt: nowIso() });
    tx.update(ref, { received, refunded, ...money({ total: b.total, received, refunded }), updatedAt: nowIso() });
    log(tx, actor, `payment.${input.type}`, bookingId);
  });
  await touch();
}

// ------------------------------------------------------------------------ blocks

export const blockInput = z.object({
  roomId: z.string().min(1).max(100),
  units: z.array(z.string().min(1).max(80)).min(1, "Choose at least one room").max(50),
  from: isoDate,
  /** Last blocked night, inclusive. */
  to: isoDate,
  type: z.enum(["blocked", "maintenance"]),
  note: z.string().trim().max(200).default(""),
});

export async function setBlock(input: z.infer<typeof blockInput>, action: "block" | "clear", actor: Actor) {
  if (input.to < input.from) throw invalid("The last night is before the first.", { fields: { to: "Choose a later date" } });
  const nights = eachNight(input.from, addDays(input.to, 1));
  if (nights.length > 180) throw invalid("Block up to 180 nights at a time.", { fields: { to: "Choose a shorter range" } });
  await db().runTransaction(async (tx) => {
    const room = (await tx.get(db().doc(`rooms/${input.roomId}`))).data() as RoomRecord | undefined;
    if (!room) throw notFound("That room");
    const unknown = input.units.filter((u) => !room.unitLabels.includes(u));
    if (unknown.length) throw invalid(`${room.name} has no room called ${unknown.join(", ")}.`);
    const refs = nights.map((n) => inventoryRef(input.roomId, n));
    const snaps = await tx.getAll(...refs);
    const booked = snaps.filter((s) => input.units.some((u) => (s.data() as InventoryDoc | undefined)?.units[u]?.type === "booking"));
    if (booked.length && action === "block")
      throw conflict("There is a confirmed stay in that range. Nothing was blocked.", { nights: booked.map((s) => (s.data() as InventoryDoc).date) });
    snaps.forEach((s, i) => {
      const units = { ...((s.data() as InventoryDoc | undefined)?.units ?? {}) };
      for (const u of input.units) {
        if (units[u]?.type === "booking") continue;
        if (action === "block") units[u] = { type: input.type, ...(input.note ? { note: input.note } : {}) };
        else delete units[u];
      }
      if (Object.keys(units).length) tx.set(refs[i]!, { roomId: input.roomId, date: nights[i], units });
      else if (s.exists) tx.delete(refs[i]!);
    });
    tx.set(db().collection("activityLogs").doc(), activityEntry(actor, `inventory.${action}`, `rooms/${input.roomId}`, `${input.from} to ${input.to}`));
  });
  await touch();
}
