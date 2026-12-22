import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";

export const GET = adminRoute("dashboard", "limited", async ({ staff }) => {
  const snap = await db().collection("notifications").where("roles", "array-contains", staff.role).orderBy("createdAt", "desc").limit(50).get();
  return { items: snap.docs.map((d) => ({ id: d.id, type: d.data().type, title: d.data().title, link: d.data().link, createdAt: d.data().createdAt, read: (d.data().readBy as string[]).includes(staff.uid) })) };
});

export const PATCH = adminRoute("dashboard", "limited", async ({ staff, body }) => {
  const { ids } = await body(z.object({ ids: z.array(z.string().regex(/^[\w-]{1,60}$/)).min(1).max(50) }));
  const snaps = await db().getAll(...ids.map((id) => db().doc(`notifications/${id}`)));
  const batch = db().batch();
  for (const s of snaps) if (s.exists && (s.data()!.roles as string[]).includes(staff.role)) batch.update(s.ref, { readBy: FieldValue.arrayUnion(staff.uid) });
  await batch.commit();
});
