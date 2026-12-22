import { z } from "zod";
import { FieldValue } from "firebase-admin/firestore";
import { logActivity } from "@/server/activity";
import { getEntry, resolveTarget, saveDraft, setStatus } from "@/server/content";
import { invalid, notFound } from "@/server/errors";
import { db, nowIso } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { assertCan } from "@/server/session";
import type { Booking } from "@/lib/types";

const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("verify"), bookingId: z.string().trim().toUpperCase().max(40), evidence: z.string().trim().max(300).default("") }),
  z.object({ action: z.literal("decide"), decision: z.enum(["approved", "rejected"]), reason: z.string().trim().max(300).default("") }),
  z.object({ action: z.literal("rating"), rating: z.number().int().min(1).max(5), reason: z.string().trim().min(5, "Say why the rating is changing").max(300) }),
]);

export const POST = adminRoute("content", "manage", async ({ params, staff, body }) => {
  const change = await body(input);
  const t = resolveTarget("testimonials", params.id!);
  const entry = await getEntry(t);
  const ref = db().doc(`testimonials/${params.id}/private/moderation`);
  const record = (detail: string) => FieldValue.arrayUnion({ at: nowIso(), by: staff.name, detail });
  if (change.action === "verify") {
    // Checking a stay reads guest records, so it needs booking access too.
    assertCan(staff, "bookings", "view");
    if (change.bookingId) {
      const b = (await db().doc(`bookings/${change.bookingId}`).get()).data() as Booking | undefined;
      if (!b) throw notFound("That booking");
      if (b.status !== "checked_out" && b.status !== "checked_in") throw invalid("That booking has no completed stay.");
    } else if (change.evidence.length < 5) throw invalid("Enter a booking ID, or say how you verified the stay.", { fields: { evidence: "Say how you verified it" } });
    await ref.set({ stayVerified: true, bookingId: change.bookingId, evidence: change.evidence, history: record("Stay verified") }, { merge: true });
  } else if (change.action === "decide") {
    await ref.set({ decision: change.decision, history: record(`${change.decision === "approved" ? "Approved" : "Rejected"}${change.reason ? `: ${change.reason}` : ""}`) }, { merge: true });
    if (change.decision === "rejected" && entry.status === "published") await setStatus(t, "unpublished", staff);
  } else {
    await saveDraft(t, { ...entry.data, rating: change.rating }, staff, entry.order);
    await ref.set({ history: record(`Rating changed from ${entry.data.rating} to ${change.rating}: ${change.reason}`) }, { merge: true });
  }
  await logActivity(staff, `review.${change.action}`, `testimonials/${params.id}`);
});
