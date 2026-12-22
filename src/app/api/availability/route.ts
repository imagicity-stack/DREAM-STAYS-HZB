import { publicRoute } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { searchStay, staySearch } from "@/server/reservations";

export const GET = publicRoute(async (req) => {
  await rateLimit(req, "availability", 120, 300);
  const input = Object.fromEntries([...new URL(req.url).searchParams].filter(([, v]) => v !== ""));
  return searchStay(staySearch.parse(input));
});
