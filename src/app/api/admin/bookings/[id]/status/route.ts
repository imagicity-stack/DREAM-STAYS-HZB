import { adminRoute } from "@/server/http";
import { changeStatus, statusInput } from "@/server/reservations";

export const POST = adminRoute("bookings", "manage", async ({ params, staff, body }) => {
  const { status, note } = await body(statusInput);
  return changeStatus(params.id!, status, staff, note);
});
