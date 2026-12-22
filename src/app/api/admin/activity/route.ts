import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";

export const GET = adminRoute("activity", "manage", async ({ query }) => {
  let q = db().collection("activityLogs").orderBy("at", "desc");
  if (query.get("before")) q = q.startAfter(query.get("before"));
  const snap = await q.limit(100).get();
  return { items: snap.docs.map((d) => ({ id: d.id, ...d.data() })), more: snap.size === 100 };
});
