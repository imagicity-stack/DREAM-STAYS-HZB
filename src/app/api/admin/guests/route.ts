import type { Booking, Enquiry } from "@/lib/types";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";

export const GET = adminRoute("bookings", "view", async ({ query }) => {
  const [guests, bookings, enquiries] = await Promise.all([
    db().collection("guests").orderBy("updatedAt", "desc").limit(500).get(),
    db().collection("bookings").select("guestId", "status", "departure").get(),
    db().collection("enquiries").select("guestId").get(),
  ]);
  const stays = new Map<string, { count: number; last: string }>();
  for (const d of bookings.docs) {
    const b = d.data() as Booking;
    if (b.status !== "checked_out" && b.status !== "checked_in") continue;
    const s = stays.get(b.guestId) ?? { count: 0, last: "" };
    stays.set(b.guestId, { count: s.count + 1, last: b.departure > s.last ? b.departure : s.last });
  }
  const asked = new Map<string, number>();
  for (const d of enquiries.docs) {
    const id = (d.data() as Enquiry).guestId;
    asked.set(id, (asked.get(id) ?? 0) + 1);
  }
  const text = (query.get("q") ?? "").trim().toLowerCase();
  const repeat = query.get("repeat") === "1";
  const items = guests.docs.map((d) => {
    const g = d.data() as { name: string; phone: string; email?: string };
    return { id: d.id, name: g.name, phone: g.phone, email: g.email ?? "", stays: stays.get(d.id)?.count ?? 0, lastStay: stays.get(d.id)?.last ?? "", enquiries: asked.get(d.id) ?? 0 };
  }).filter((g) => (!repeat || g.stays > 1) && (!text || [g.name, g.phone, g.email].some((v) => v.toLowerCase().includes(text))));
  return { items };
});
