import { z } from "zod";
import { nightsBetween } from "@/lib/dates";
import type { Booking } from "@/lib/types";
import { can } from "@/lib/permissions";
import { AppError, invalid } from "@/server/errors";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { blockInput, isoDate, loadRooms, readInventory, setBlock } from "@/server/reservations";

export const GET = adminRoute("bookings", "view", async ({ query }) => {
  const { from, to } = z.object({ from: isoDate, to: isoDate }).parse(Object.fromEntries(query));
  if (nightsBetween(from, to) < 1 || nightsBetween(from, to) > 62) throw invalid("Choose up to two months.");
  const [rooms, inventory, pending] = await Promise.all([
    loadRooms(true), readInventory(from, to),
    db().collection("bookings").where("status", "in", ["new_enquiry", "pending_confirmation"]).get(),
  ]);
  const ids = [...new Set([...inventory.values()].flatMap((d) => Object.values(d.units).flatMap((u) => (u.bookingId ? [u.bookingId] : []))))];
  const snaps = ids.length ? await db().getAll(...ids.map((id) => db().doc(`bookings/${id}`))) : [];
  const brief = (b: Booking, id: string) => ({ id, guestName: b.guestName, arrival: b.arrival, departure: b.departure, status: b.status, lines: b.lines });
  return {
    rooms: rooms.map((r) => ({ id: r.id, name: r.name, unitLabels: r.unitLabels })),
    inventory: [...inventory.values()],
    bookings: snaps.filter((s) => s.exists).map((s) => brief(s.data() as Booking, s.id)),
    pending: pending.docs.map((d) => brief(d.data() as Booking, d.id)).filter((b) => b.arrival < to && b.departure > from),
  };
});

export const POST = adminRoute("rooms", "view", async ({ staff, body }) => {
  const { action, ...rest } = await body(blockInput.extend({ action: z.enum(["block", "clear"]) }));
  if (!can(staff.role, "rooms", "manage")) throw new AppError(403, "forbidden", "Only managers can block rooms.");
  await setBlock(rest, action, staff);
});
