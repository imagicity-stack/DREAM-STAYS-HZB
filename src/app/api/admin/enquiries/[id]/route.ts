import { z } from "zod";
import type { Enquiry } from "@/lib/types";
import { logActivity, touch } from "@/server/activity";
import { conflict, notFound } from "@/server/errors";
import { db, nowIso } from "@/server/firebase";
import { adminRoute } from "@/server/http";

const patch = z.object({
  status: z.enum(["new_enquiry", "pending_confirmation", "closed", "spam"]).optional(),
  staffNotes: z.string().trim().max(4000).optional(),
});

export const PATCH = adminRoute("bookings", "manage", async ({ params, staff, body }) => {
  const change = await body(patch);
  const ref = db().doc(`enquiries/${params.id}`);
  await db().runTransaction(async (tx) => {
    const e = (await tx.get(ref)).data() as Enquiry | undefined;
    if (!e) throw notFound("That enquiry");
    if (change.status && e.status === "converted") throw conflict("This enquiry is already a booking. Change the booking instead.");
    tx.update(ref, { ...change, updatedAt: nowIso() });
  });
  await logActivity(staff, "enquiry.updated", `enquiries/${params.id}`, change.status ?? "Notes");
  await touch();
});
