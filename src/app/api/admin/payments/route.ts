import { z } from "zod";
import type { Payment } from "@/lib/types";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { isoDate } from "@/server/reservations";

export const GET = adminRoute("revenue", "view", async ({ query }) => {
  const { from, to } = z.object({ from: isoDate, to: isoDate }).parse({ from: query.get("from"), to: query.get("to") });
  const snap = await db().collection("payments").where("date", ">=", from).where("date", "<=", to).orderBy("date", "desc").limit(1000).get();
  return { items: snap.docs.map((d) => ({ ...(d.data() as Payment), id: d.id })), truncated: snap.size === 1000 };
});
