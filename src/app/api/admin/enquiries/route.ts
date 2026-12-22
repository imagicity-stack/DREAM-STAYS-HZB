import type { Enquiry } from "@/lib/types";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";

export const GET = adminRoute("bookings", "view", async ({ query }) => {
  const one = query.get("id");
  if (one) {
    const doc = /^[\w-]{1,60}$/.test(one) ? await db().doc(`enquiries/${one}`).get() : null;
    return { items: doc?.exists ? [{ ...(doc.data() as Enquiry), id: doc.id }] : [], truncated: false };
  }
  const snap = await db().collection("enquiries").orderBy("createdAt", "desc").limit(500).get();
  const status = query.get("status");
  const kind = query.get("kind");
  const text = (query.get("q") ?? "").trim().toLowerCase();
  const items = snap.docs.map((d) => ({ ...(d.data() as Enquiry), id: d.id }))
    .filter((e) => (!status || e.status === status) && (!kind || e.kind === kind))
    .filter((e) => !text || [e.reference, e.name, e.phone, e.email].some((v) => v.toLowerCase().includes(text)));
  return { items, truncated: snap.size === 500 };
});
