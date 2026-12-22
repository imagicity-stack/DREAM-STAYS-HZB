import { randomUUID } from "node:crypto";
import { z } from "zod";
import { notify } from "@/server/activity";
import { AppError } from "@/server/errors";
import { db, nowIso } from "@/server/firebase";
import { publicRoute, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { assertSameOrigin } from "@/server/session";

const input = z.object({
  guestName: z.string().trim().min(2, "Enter your name").max(80),
  stayDate: z.string().trim().min(3, "Tell us when you stayed").max(40),
  bookingId: z.string().trim().max(40).default(""),
  rating: z.number().int().min(1, "Choose a rating").max(5),
  text: z.string().trim().min(20, "Write at least 20 characters").max(1500),
  consent: z.literal(true, { error: "We need your permission to publish this" }),
  website: z.string().max(200).default(""),
});

export const POST = publicRoute(async (req) => {
  assertSameOrigin(req);
  await rateLimit(req, "review", 4, 3600);
  const r = input.parse(await readJson(req, 10_000));
  if (r.website) throw new AppError(422, "invalid", "We could not accept this review.");
  const id = randomUUID();
  const at = nowIso();
  const batch = db().batch();
  batch.set(db().doc(`contentVersions/draft__testimonials__${id}`), {
    collection: "testimonials", docId: id, kind: "draft", by: "guest", byName: "Guest submission", createdAt: at, order: Date.now(),
    data: { guestName: r.guestName, stayDate: r.stayDate, text: r.text, rating: r.rating, source: "Dream Stays website", portraitId: null, portraitPermission: false, featured: false },
  });
  batch.set(db().doc(`testimonials/${id}/private/moderation`), { bookingId: r.bookingId.toUpperCase(), stayVerified: false, decision: "pending", submittedAt: at, history: [] });
  await batch.commit();
  await notify({ type: "review", title: "A guest review is waiting for moderation", link: `/admin/content/testimonials?open=${id}`, roles: ["super_admin", "manager", "content_editor"] });
  return { ok: true };
});
