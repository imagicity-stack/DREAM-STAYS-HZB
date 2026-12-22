import { z } from "zod";
import type { Booking, Enquiry } from "@/lib/types";
import { logActivity } from "@/server/activity";
import { notFound } from "@/server/errors";
import { db, nowIso } from "@/server/firebase";
import { adminRoute } from "@/server/http";

export const GET = adminRoute("bookings", "view", async ({ params }) => {
  const [guest, bookings, enquiries, followUps] = await Promise.all([
    db().doc(`guests/${params.id}`).get(),
    db().collection("bookings").where("guestId", "==", params.id).get(),
    db().collection("enquiries").where("guestId", "==", params.id).get(),
    db().collection("followUps").where("guestId", "==", params.id).get(),
  ]);
  if (!guest.exists) throw notFound("That guest");
  return {
    guest: { ...guest.data(), id: guest.id },
    bookings: bookings.docs.map((d) => ({ ...(d.data() as Booking), id: d.id })).sort((a, b) => b.arrival.localeCompare(a.arrival)),
    enquiries: enquiries.docs.map((d) => ({ ...(d.data() as Enquiry), id: d.id })).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    followUps: followUps.docs.map((d) => ({ ...d.data(), id: d.id })),
  };
});

export const PATCH = adminRoute("bookings", "manage", async ({ params, staff, body }) => {
  const change = await body(z.object({ name: z.string().trim().min(2).max(100), email: z.union([z.email(), z.literal("")]), notes: z.string().trim().max(4000) }));
  const ref = db().doc(`guests/${params.id}`);
  if (!(await ref.get()).exists) throw notFound("That guest");
  await ref.update({ ...change, updatedAt: nowIso() });
  await logActivity(staff, "guest.updated", `guests/${params.id}`);
});
