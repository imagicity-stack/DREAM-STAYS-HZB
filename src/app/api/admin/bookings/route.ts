import { z } from "zod";
import type { Booking } from "@/lib/types";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { bookingInput, createBooking } from "@/server/reservations";

export const GET = adminRoute("bookings", "view", async ({ query }) => {
  const field = query.get("by") === "departure" ? "departure" : query.get("by") === "created" ? "createdAt" : "arrival";
  let q: FirebaseFirestore.Query = db().collection("bookings");
  if (query.get("from")) q = q.where(field, ">=", query.get("from"));
  if (query.get("to")) q = q.where(field, "<=", query.get("to"));
  const snap = await q.orderBy(field, "desc").limit(500).get();
  const status = query.get("status");
  const source = query.get("source");
  const text = (query.get("q") ?? "").trim().toLowerCase();
  const items = snap.docs.map((d) => ({ ...(d.data() as Booking), id: d.id }))
    .filter((b) => (!status || b.status === status) && (!source || b.source === source))
    .filter((b) => !text || [b.id, b.guestName, b.phone, b.email].some((v) => v.toLowerCase().includes(text)));
  return { items, truncated: snap.size === 500 };
});

export const POST = adminRoute("bookings", "manage", async ({ staff, body }) => {
  const { status, enquiryId, idempotencyKey, booking } = await body(z.object({
    status: z.enum(["new_enquiry", "pending_confirmation", "confirmed"]),
    enquiryId: z.string().regex(/^[\w-]{1,60}$/).optional(),
    idempotencyKey: z.uuid(),
    booking: bookingInput,
  }));
  return createBooking(booking, status, staff, { enquiryId, idempotencyKey });
});
