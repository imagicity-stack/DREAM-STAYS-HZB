import { adminRoute } from "@/server/http";
import { paymentInput, recordPayment } from "@/server/reservations";

export const POST = adminRoute("bookings", "manage", async ({ params, staff, body }) => {
  await recordPayment(params.id!, await body(paymentInput), staff);
});
