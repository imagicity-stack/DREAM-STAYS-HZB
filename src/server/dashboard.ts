import "server-only";
import { holdsInventory } from "@/lib/booking-status";
import { addDays, addMonths, eachNight, monthStart, todayAtProperty } from "@/lib/dates";
import { can } from "@/lib/permissions";
import type { Booking, Enquiry, Payment, StaffSession } from "@/lib/types";
import { db } from "./firebase";
import { freeUnits, loadRooms, readInventory, type InventoryDoc, type RoomRecord } from "./reservations";

/** Start of a property-calendar day as a UTC timestamp string. */
export const dayStart = (date: string) => new Date(`${date}T00:00:00+05:30`).toISOString();

/**
 * Occupied room nights divided by sellable room nights. Blocked and
 * maintenance nights are not sellable. Returns null when nothing was sellable.
 */
export function occupancy(rooms: Pick<RoomRecord, "id" | "unitLabels">[], nights: string[], inventory: Map<string, InventoryDoc>) {
  let sellable = 0;
  let occupied = 0;
  for (const room of rooms)
    for (const n of nights) {
      const units = inventory.get(`${room.id}_${n}`)?.units ?? {};
      for (const u of room.unitLabels) {
        const hold = units[u];
        if (hold && hold.type !== "booking") continue;
        sellable++;
        if (hold) occupied++;
      }
    }
  return { occupied, sellable, rate: sellable ? occupied / sellable : null };
}

export function conversion(enquiries: Pick<Enquiry, "kind" | "status" | "guestId" | "arrival" | "departure" | "bookingId">[], confirmed: (id: string) => boolean) {
  // The same guest asking twice about the same dates counts once.
  const unique = new Map<string, boolean>();
  for (const e of enquiries) {
    if (e.kind !== "stay" || e.status === "spam") continue;
    const key = `${e.guestId}|${e.arrival}|${e.departure}`;
    unique.set(key, Boolean(unique.get(key)) || Boolean(e.bookingId && confirmed(e.bookingId)));
  }
  const converted = [...unique.values()].filter(Boolean).length;
  return { unique: unique.size, converted, rate: unique.size ? converted / unique.size : null };
}

export async function dashboard(staff: StaffSession, from: string, to: string) {
  const fs = db();
  const end = addDays(to, 1);
  const today = todayAtProperty();
  const canBookings = can(staff.role, "bookings", "view");
  const canRevenue = can(staff.role, "revenue", "view");
  const canContent = can(staff.role, "content", "view");
  const canActivity = can(staff.role, "activity", "view");

  const notifications = fs.collection("notifications").where("roles", "array-contains", staff.role).orderBy("createdAt", "desc").limit(8).get();
  const activity = canActivity ? fs.collection("activityLogs").orderBy("at", "desc").limit(10).get() : null;
  const drafts = canContent ? fs.collection("contentVersions").where("kind", "==", "draft").get() : null;

  let bookings: Record<string, unknown> | null = null;
  if (canBookings) {
    const week = addDays(today, 8);
    const [enq, arrivals, departures, rooms, inventory, todayInv, open, payments] = await Promise.all([
      fs.collection("enquiries").where("createdAt", ">=", dayStart(from)).where("createdAt", "<", dayStart(end)).get(),
      fs.collection("bookings").where("arrival", ">=", today).where("arrival", "<", week).get(),
      fs.collection("bookings").where("departure", ">=", today).where("departure", "<", week).get(),
      loadRooms(true), readInventory(from, end), readInventory(today, addDays(today, 1)),
      canRevenue ? fs.collection("bookings").where("balance", ">", 0).get() : null,
      canRevenue ? fs.collection("payments").where("date", ">=", monthStart(to)).where("date", "<", addMonths(to, 1)).get() : null,
    ]);
    const enquiries = enq.docs.map((d) => d.data() as Enquiry);
    const inRange = await fs.collection("bookings").where("arrival", ">=", from).where("arrival", "<", end).get();
    const confirmedAt = new Set(enquiries.filter((e) => (e as Enquiry & { confirmedAt?: string }).confirmedAt).map((e) => e.bookingId));
    const brief = (d: Booking & { id: string }) => ({ id: d.id, guestName: d.guestName, arrival: d.arrival, departure: d.departure, status: d.status, rooms: d.assigned.map((a) => `${a.roomName} ${a.unit}`).join(", ") });
    const list = (s: typeof arrivals) => s.docs.map((d) => ({ ...(d.data() as Booking), id: d.id }));
    const net = (payments?.docs ?? []).map((d) => d.data() as Payment).reduce((n, p) => n + (p.type === "payment" ? p.amount : -p.amount), 0);
    bookings = {
      enquiries: {
        total: enquiries.filter((e) => e.status !== "spam").length,
        fresh: enquiries.filter((e) => e.status === "new_enquiry").length,
        pending: enquiries.filter((e) => e.status === "pending_confirmation").length,
        messages: enquiries.filter((e) => e.kind === "message" && e.status !== "spam").length,
      },
      confirmedStays: inRange.docs.filter((d) => holdsInventory((d.data() as Booking).status)).length,
      arrivals: list(arrivals).filter((b) => b.status === "confirmed").map(brief).sort((a, b) => a.arrival.localeCompare(b.arrival)),
      departures: list(departures).filter((b) => b.status === "checked_in").map(brief).sort((a, b) => a.departure.localeCompare(b.departure)),
      availability: rooms.map((r) => ({ id: r.id, name: r.name, free: freeUnits(r, [today], todayInv).length, total: r.unitLabels.length })),
      occupancy: occupancy(rooms, eachNight(from, end), inventory),
      conversion: conversion(enquiries, (id) => confirmedAt.has(id)),
      ...(canRevenue ? {
        revenue: { month: monthStart(to), net },
        outstanding: (open?.docs ?? []).map((d) => d.data() as Booking).filter((b) => holdsInventory(b.status)).reduce((n, b) => n + b.balance, 0),
      } : {}),
    };
  }
  const [n, a, d] = await Promise.all([notifications, activity, drafts]);
  return {
    range: { from, to },
    bookings,
    drafts: d ? d.size : null,
    notifications: n.docs.map((x) => ({ id: x.id, title: x.data().title, link: x.data().link, createdAt: x.data().createdAt, read: (x.data().readBy as string[]).includes(staff.uid) })),
    activity: a ? a.docs.map((x) => ({ id: x.id, ...x.data() })) : null,
  };
}

export async function revenueReport(from: string, to: string) {
  const fs = db();
  const [paySnap, openSnap] = await Promise.all([
    fs.collection("payments").where("date", ">=", from).where("date", "<=", to).get(),
    fs.collection("bookings").where("balance", ">", 0).get(),
  ]);
  const payments = paySnap.docs.map((d) => ({ ...(d.data() as Payment), id: d.id }));
  const sum = (list: Payment[]) => list.reduce((n, p) => n + p.amount, 0);
  const received = sum(payments.filter((p) => p.type === "payment"));
  const refunded = sum(payments.filter((p) => p.type === "refund"));
  const group = (key: (p: Payment) => string) => {
    const out: Record<string, number> = {};
    for (const p of payments) out[key(p)] = (out[key(p)] ?? 0) + (p.type === "payment" ? p.amount : -p.amount);
    return Object.entries(out).map(([label, net]) => ({ label, net })).sort((a, b) => a.label.localeCompare(b.label));
  };
  const outstanding = openSnap.docs.map((d) => ({ ...(d.data() as Booking), id: d.id })).filter((b) => holdsInventory(b.status))
    .map((b) => ({ id: b.id, guestName: b.guestName, arrival: b.arrival, total: b.total, balance: b.balance })).sort((a, b) => a.arrival.localeCompare(b.arrival));
  return {
    received, refunded, net: received - refunded, byMonth: group((p) => p.date.slice(0, 7)), byMethod: group((p) => p.method),
    outstanding, outstandingTotal: outstanding.reduce((n, b) => n + b.balance, 0),
  };
}
