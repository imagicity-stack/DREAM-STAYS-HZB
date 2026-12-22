import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { addDays, todayAtProperty } from "@/lib/dates";
import type { StaffSession } from "@/lib/types";
import { dashboard, revenueReport } from "@/server/dashboard";
import { db } from "@/server/firebase";
import { changeStatus, createBooking, createEnquiry, enquiryInput, recordPayment, searchStay, setBlock, soldOutNights, updateBooking, type BookingInput } from "@/server/reservations";

const today = todayAtProperty();
const day = (n: number) => addDays(today, n);
const asha = { uid: "a", name: "Asha" };
const ravi = { uid: "b", name: "Ravi" };
const manager: StaffSession = { ...asha, email: "", role: "manager" };
const booking = (o: Partial<BookingInput> = {}): BookingInput => ({
  guestName: "Test Guest", phone: "9876543210", email: "", arrival: day(10), departure: day(12), lines: [{ roomId: "garden", count: 1 }], adults: 2, children: 0,
  source: "phone", platform: "", couponCode: null, specialRequests: "", staffNotes: "", totalOverride: null, ...o,
});
const held = async () => {
  const snap = await db().collection("roomInventory").get();
  return snap.docs.flatMap((d) => Object.entries(d.data().units as Record<string, { type: string; bookingId?: string }>).map(([unit, u]) => `${d.id}:${unit}:${u.type}`)).sort();
};
const pay = (amount: number, o = {}) => ({ type: "payment" as const, amount, method: "upi" as const, reference: "", date: today, idempotencyKey: randomUUID(), ...o });
const enquiry = (o = {}) => enquiryInput.parse({ kind: "stay", arrival: day(10), departure: day(12), adults: 2, children: 0, rooms: 1, roomId: "garden", name: "Meera Das", phone: "9812345678", email: "meera@example.com", message: "", idempotencyKey: randomUUID(), ...o });

beforeEach(async () => {
  await fetch("http://127.0.0.1:8080/emulator/v1/projects/demo-dream-stays/databases/(default)/documents", { method: "DELETE" });
  const room = { status: "published", hidden: false, capacity: 3, maxAdults: null, baseRate: 2000, weekendRate: null, minNights: 1, seasons: [] };
  await db().doc("rooms/garden").set({ ...room, name: "Garden", slug: "garden", unitLabels: ["101"] });
  await db().doc("rooms/family").set({ ...room, name: "Family", slug: "family", unitLabels: ["201", "202"], baseRate: 3000 });
});

describe("confirming stays", () => {
  it("lets only one of two staff confirm the same dates", async () => {
    const [one, two] = await Promise.all([createBooking(booking(), "pending_confirmation", asha), createBooking(booking({ phone: "9000000001" }), "pending_confirmation", ravi)]);
    expect(await held()).toEqual([]);
    const results = await Promise.allSettled([changeStatus(one.id, "confirmed", asha), changeStatus(two.id, "confirmed", ravi)]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const failed = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(failed.reason.status).toBe(409);
    expect((await held()).length).toBe(2);
    const statuses = (await db().collection("bookings").get()).docs.map((d) => d.data().status).sort();
    expect(statuses).toEqual(["confirmed", "pending_confirmation"]);
  });
  it("survives eight confirmations at once", async () => {
    const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => createBooking(booking({ phone: `90000000${10 + i}`, lines: [{ roomId: "family", count: 1 }] }), "confirmed", asha)));
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(2);
    expect((await held()).length).toBe(4);
  });
  it("rejects a partial overlap without writing any night", async () => {
    await createBooking(booking({ arrival: day(12), departure: day(14) }), "confirmed", asha);
    const before = await held();
    await expect(createBooking(booking({ arrival: day(10), departure: day(13), phone: "9000000002" }), "confirmed", ravi)).rejects.toMatchObject({ status: 409, details: { nights: [day(12)] } });
    expect(await held()).toEqual(before);
    expect((await db().collection("bookings").get()).size).toBe(1);
  });
  it("rejects a two room stay when one room is taken", async () => {
    await createBooking(booking(), "confirmed", asha);
    const before = await held();
    await expect(createBooking(booking({ lines: [{ roomId: "family", count: 1 }, { roomId: "garden", count: 1 }], phone: "9000000003" }), "confirmed", ravi)).rejects.toMatchObject({ status: 409 });
    expect(await held()).toEqual(before);
  });
  it("allows a new guest on the day another leaves", async () => {
    await createBooking(booking(), "confirmed", asha);
    const next = await createBooking(booking({ arrival: day(12), departure: day(13), phone: "9000000004" }), "confirmed", ravi);
    expect(next.status).toBe("confirmed");
  });
  it("creates one booking when a click is repeated", async () => {
    const idempotencyKey = randomUUID();
    const [a, b] = await Promise.all([createBooking(booking(), "confirmed", asha, { idempotencyKey }), createBooking(booking(), "confirmed", asha, { idempotencyKey })]);
    expect(a.id).toBe(b.id);
    expect((await db().collection("bookings").get()).size).toBe(1);
  });
});

describe("changing stays", () => {
  it("moves nights when dates change, and keeps the old ones if it cannot", async () => {
    const b = await createBooking(booking(), "confirmed", asha);
    await createBooking(booking({ arrival: day(20), departure: day(22), phone: "9000000005" }), "confirmed", ravi);
    await updateBooking(b.id, booking({ arrival: day(11), departure: day(13) }), asha);
    expect(await held()).toEqual([11, 12, 20, 21].map((n) => `garden_${day(n)}:101:booking`).sort());
    await expect(updateBooking(b.id, booking({ arrival: day(19), departure: day(21) }), asha)).rejects.toMatchObject({ status: 409 });
    expect(await held()).toEqual([11, 12, 20, 21].map((n) => `garden_${day(n)}:101:booking`).sort());
  });
  it("keeps the confirmed price after a rate change", async () => {
    const b = await createBooking(booking(), "confirmed", asha);
    expect(b.total).toBe(4000);
    await db().doc("rooms/garden").update({ baseRate: 9000 });
    expect((await updateBooking(b.id, booking({ staffNotes: "Late arrival" }), asha)).total).toBe(4000);
    expect((await updateBooking(b.id, booking({ departure: day(13) }), asha)).total).toBe(27000);
  });
  it("opens the rooms again on cancellation and records who did it", async () => {
    const b = await createBooking(booking(), "confirmed", asha);
    const after = await changeStatus(b.id, "cancelled", ravi, "Guest changed plans");
    expect(await held()).toEqual([]);
    expect(after.history.map((h) => [h.status, h.by])).toEqual([["confirmed", "Asha"], ["cancelled", "Ravi"]]);
    await expect(changeStatus(b.id, "confirmed", asha)).rejects.toMatchObject({ status: 409 });
  });
  it("checks in, then frees the unused nights on an early check-out", async () => {
    const b = await createBooking(booking({ arrival: today, departure: day(3) }), "confirmed", asha);
    await changeStatus(b.id, "checked_in", asha);
    expect(((await db().doc(`roomInventory/garden_${today}`).get()).data() as { units: Record<string, { state: string }> }).units["101"]!.state).toBe("occupied");
    await changeStatus(b.id, "checked_out", asha);
    expect(await held()).toEqual([`garden_${today}:101:booking`]);
  });
});

describe("blocks", () => {
  it("cannot cover a confirmed stay, and stops new ones", async () => {
    await createBooking(booking(), "confirmed", asha);
    const block = { roomId: "garden", units: ["101"], from: day(9), to: day(10), type: "maintenance" as const, note: "" };
    await expect(setBlock(block, "block", asha)).rejects.toMatchObject({ status: 409 });
    await setBlock({ ...block, from: day(5), to: day(6) }, "block", asha);
    await expect(createBooking(booking({ arrival: day(6), departure: day(7), phone: "9000000006" }), "confirmed", ravi)).rejects.toMatchObject({ status: 409 });
    expect(await soldOutNights(day(4), day(8), "garden")).toEqual([day(5), day(6)]);
    await setBlock({ ...block, from: day(5), to: day(12) }, "clear", asha);
    expect((await held()).length).toBe(2);
  });
});

describe("enquiries", () => {
  it("saves once for a repeated send and holds no nights", async () => {
    const input = enquiry();
    const [a, b] = await Promise.all([createEnquiry(input), createEnquiry(input)]);
    expect(a.enquiry.reference).toBe(b.enquiry.reference);
    expect([a.created, b.created].filter(Boolean).length).toBe(1);
    expect(a.enquiry.estimate).toBe(4000);
    expect(await held()).toEqual([]);
  });
  it("turns into one booking only", async () => {
    const { enquiry: e } = await createEnquiry(enquiry());
    const results = await Promise.allSettled([createBooking(booking(), "confirmed", asha, { enquiryId: e.id }), createBooking(booking({ lines: [{ roomId: "family", count: 1 }] }), "confirmed", ravi, { enquiryId: e.id })]);
    expect(results.filter((r) => r.status === "fulfilled").length).toBe(1);
    expect((await db().collection("bookings").get()).size).toBe(1);
  });
  it("refuses taken dates and offers others", async () => {
    await createBooking(booking(), "confirmed", asha);
    await expect(createEnquiry(enquiry())).rejects.toMatchObject({ status: 409 });
    const found = await searchStay({ arrival: day(10), departure: day(12), adults: 2, children: 0, rooms: 1, roomId: "garden" });
    expect(found.options[0]!.available).toBe(false);
    expect(found.alternatives[0]).toEqual({ arrival: day(12), departure: day(14), roomId: "garden", name: "Garden" });
  });
  it("does not let a public form overwrite a guest profile", async () => {
    await createBooking(booking({ guestName: "Meera Das", phone: "9812345678" }), "confirmed", asha);
    await createEnquiry(enquiry({ name: "Someone Else", roomId: "family" }));
    expect((await db().collection("guests").get()).docs.map((d) => d.data().name)).toEqual(["Meera Das"]);
  });
});

describe("coupons", () => {
  it("counts a limited code once and gives it back on cancellation", async () => {
    await db().doc("coupons/c").set({ code: "ONE", title: "One use", discountType: "flat", value: 500, active: true, usageLimit: 1, usageCount: 0, status: "published" });
    const b = await createBooking(booking({ couponCode: "one" }), "confirmed", asha);
    expect(b.total).toBe(3500);
    await expect(createBooking(booking({ couponCode: "ONE", arrival: day(20), departure: day(21), phone: "9000000007" }), "confirmed", ravi)).rejects.toMatchObject({ status: 422 });
    await changeStatus(b.id, "cancelled", asha);
    expect((await db().doc("coupons/c").get()).data()!.usageCount).toBe(0);
  });
});

describe("money and reports", () => {
  it("tracks payments, refunds, balance and revenue", async () => {
    const b = await createBooking(booking({ arrival: today, departure: day(2) }), "confirmed", asha);
    const first = pay(1500);
    await Promise.all([recordPayment(b.id, first, asha), recordPayment(b.id, first, asha)]);
    let now = (await db().doc(`bookings/${b.id}`).get()).data()!;
    expect([now.received, now.balance, now.paymentStatus]).toEqual([1500, 2500, "partial"]);
    await recordPayment(b.id, pay(500, { type: "refund" }), asha);
    await expect(recordPayment(b.id, pay(1001, { type: "refund" }), asha)).rejects.toMatchObject({ status: 422 });
    await expect(recordPayment(b.id, pay(10, { date: day(1) }), asha)).rejects.toMatchObject({ status: 422 });
    now = (await db().doc(`bookings/${b.id}`).get()).data()!;
    expect(now.balance).toBe(3000);
    expect(await revenueReport(today, today)).toMatchObject({ received: 1500, refunded: 500, net: 1000, outstandingTotal: 3000 });
    const d = (await dashboard(manager, today, today)).bookings as Record<string, unknown>;
    expect(d).toMatchObject({ revenue: { net: 1000 }, outstanding: 3000, confirmedStays: 1, occupancy: { occupied: 1, sellable: 3 } });
    const limited = (await dashboard({ ...manager, role: "receptionist" }, today, today)).bookings as Record<string, unknown>;
    expect(limited.revenue).toBeUndefined();
    expect(limited.outstanding).toBeUndefined();
    expect((await dashboard({ ...manager, role: "content_editor" }, today, today)).bookings).toBeNull();
    await changeStatus(b.id, "cancelled", asha);
    expect((await revenueReport(today, today)).outstandingTotal).toBe(0);
  });
});
