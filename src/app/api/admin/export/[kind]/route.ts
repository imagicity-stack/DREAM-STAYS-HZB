import { todayAtProperty } from "@/lib/dates";
import { logActivity } from "@/server/activity";
import { toCsv } from "@/server/csv";
import { notFound } from "@/server/errors";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";

const KINDS: Record<string, { order: string; columns: [string, string][] }> = {
  bookings: { order: "arrival", columns: [["id", "Booking ID"], ["status", "Status"], ["guestName", "Guest"], ["phone", "Phone"], ["email", "Email"], ["arrival", "Arrival"], ["departure", "Departure"], ["rooms", "Rooms"], ["adults", "Adults"], ["children", "Children"], ["total", "Total"], ["paid", "Received less refunds"], ["balance", "Balance"], ["paymentStatus", "Payment status"], ["source", "Source"], ["createdAt", "Created"]] },
  enquiries: { order: "createdAt", columns: [["reference", "Reference"], ["kind", "Kind"], ["status", "Status"], ["name", "Name"], ["phone", "Phone"], ["email", "Email"], ["arrival", "Arrival"], ["departure", "Departure"], ["bookingId", "Booking ID"], ["createdAt", "Created"]] },
  guests: { order: "updatedAt", columns: [["name", "Name"], ["phone", "Phone"], ["email", "Email"], ["createdAt", "First seen"]] },
  payments: { order: "date", columns: [["date", "Date"], ["type", "Type"], ["amount", "Amount"], ["method", "Method"], ["reference", "Reference"], ["bookingId", "Booking ID"], ["guestName", "Guest"], ["recordedBy", "Recorded by"]] },
};

export const GET = adminRoute("exports", "manage", async ({ params, staff }) => {
  const kind = Object.hasOwn(KINDS, params.kind!) ? KINDS[params.kind!] : undefined;
  if (!kind) throw notFound("That export");
  const snap = await db().collection(params.kind!).orderBy(kind.order, "desc").limit(10_000).get();
  const rows = snap.docs.map((d) => {
    const v: Record<string, unknown> = { ...d.data(), id: d.id };
    if (params.kind === "bookings") {
      v.rooms = (v.assigned as { roomName: string; unit: string }[]).map((a) => `${a.roomName} ${a.unit}`).join("; ");
      v.paid = Number(v.received) - Number(v.refunded);
    }
    return v;
  });
  await logActivity(staff, "export.csv", params.kind!, `${rows.length} rows`);
  return new Response(toCsv(rows, kind.columns), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="dream-stays-${params.kind}-${todayAtProperty()}.csv"`, "Cache-Control": "no-store" },
  });
});
