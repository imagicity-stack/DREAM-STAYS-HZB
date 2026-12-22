import { z } from "zod";
import { logActivity, touch } from "@/server/activity";
import { notFound } from "@/server/errors";
import { db, nowIso } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { isoDate } from "@/server/reservations";

export const GET = adminRoute("bookings", "view", async ({ query }) => {
  const snap = await db().collection("followUps").where("done", "==", query.get("done") === "1").get();
  return { items: snap.docs.map((d) => ({ ...d.data(), id: d.id }) as { id: string; dueDate: string }).sort((a, b) => a.dueDate.localeCompare(b.dueDate)) };
});

export const POST = adminRoute("bookings", "manage", async ({ staff, body }) => {
  const input = await body(z.object({ guestId: z.string().regex(/^[\w-]{1,60}$/), dueDate: isoDate, note: z.string().trim().min(2, "Write what to follow up on").max(500) }));
  const guest = (await db().doc(`guests/${input.guestId}`).get()).data();
  if (!guest) throw notFound("That guest");
  const ref = await db().collection("followUps").add({ ...input, guestName: guest.name, phone: guest.phone, done: false, createdBy: staff.name, createdAt: nowIso() });
  await logActivity(staff, "followup.created", `followUps/${ref.id}`);
  await touch();
  return { id: ref.id };
});

export const PATCH = adminRoute("bookings", "manage", async ({ staff, body }) => {
  const { id, done } = await body(z.object({ id: z.string().regex(/^[\w-]{1,60}$/), done: z.boolean() }));
  await db().doc(`followUps/${id}`).update({ done, doneAt: done ? nowIso() : null });
  await logActivity(staff, done ? "followup.done" : "followup.reopened", `followUps/${id}`);
  await touch();
});
