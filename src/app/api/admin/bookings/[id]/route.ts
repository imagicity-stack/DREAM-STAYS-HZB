import type { Booking, Payment } from "@/lib/types";
import { notFound } from "@/server/errors";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { bookingInput, updateBooking } from "@/server/reservations";

export const GET = adminRoute("bookings", "view", async ({ params }) => {
  const [snap, pays] = await Promise.all([
    db().doc(`bookings/${params.id}`).get(),
    db().collection("payments").where("bookingId", "==", params.id).get(),
  ]);
  if (!snap.exists) throw notFound("That booking");
  return {
    booking: { ...(snap.data() as Booking), id: snap.id },
    payments: pays.docs.map((d) => ({ ...(d.data() as Payment), id: d.id })).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
});

export const PATCH = adminRoute("bookings", "manage", async ({ params, staff, body }) => updateBooking(params.id!, await body(bookingInput), staff));
