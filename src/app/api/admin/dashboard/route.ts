import { z } from "zod";
import { nightsBetween } from "@/lib/dates";
import { dashboard } from "@/server/dashboard";
import { invalid } from "@/server/errors";
import { adminRoute } from "@/server/http";
import { isoDate } from "@/server/reservations";

export const GET = adminRoute("dashboard", "limited", async ({ staff, query }) => {
  const { from, to } = z.object({ from: isoDate, to: isoDate }).parse(Object.fromEntries(query));
  const span = nightsBetween(from, to);
  if (span < 0 || span > 366) throw invalid("Choose a range of up to one year.");
  return dashboard(staff, from, to);
});
