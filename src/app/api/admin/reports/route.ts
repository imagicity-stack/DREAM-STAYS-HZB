import { z } from "zod";
import { revenueReport } from "@/server/dashboard";
import { adminRoute } from "@/server/http";
import { isoDate } from "@/server/reservations";

export const GET = adminRoute("revenue", "view", async ({ query }) => {
  const { from, to } = z.object({ from: isoDate, to: isoDate }).parse(Object.fromEntries(query));
  return revenueReport(from, to);
});
