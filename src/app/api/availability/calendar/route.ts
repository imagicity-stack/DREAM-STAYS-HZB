import { z } from "zod";
import { nightsBetween } from "@/lib/dates";
import { invalid } from "@/server/errors";
import { publicRoute } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { isoDate, soldOutNights } from "@/server/reservations";

const query = z.object({ from: isoDate, to: isoDate, roomId: z.string().max(100).optional() });

export const GET = publicRoute(async (req) => {
  await rateLimit(req, "calendar", 200, 300);
  const q = query.parse(Object.fromEntries([...new URL(req.url).searchParams].filter(([, v]) => v !== "")));
  const span = nightsBetween(q.from, q.to);
  if (span < 1 || span > 100) throw invalid("Ask for up to 100 days at a time.");
  return { soldOut: await soldOutNights(q.from, q.to, q.roomId) };
});
