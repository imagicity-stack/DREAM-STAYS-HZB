import { randomUUID } from "node:crypto";
import { z } from "zod";
import { COLLECTIONS, SINGLETONS } from "@/content/collections";
import { can } from "@/lib/permissions";
import { notFound } from "@/server/errors";
import { listEntries, reorder, resolveTarget, saveDraft } from "@/server/content";
import { db } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { assertCan } from "@/server/session";

export const GET = adminRoute(null, "view", async ({ params, staff }) => {
  const name = params.collection!;
  if (["websiteContent", "seoSettings", "settings"].includes(name)) {
    const mine = SINGLETONS.filter((s) => s.collection === name && can(staff.role, s.capability, s.level ?? "manage"));
    if (!mine.length) assertCan(staff, "settings", "manage");
    const entries = await listEntries(name);
    return { items: mine.map((s) => entries.find((e) => e.id === s.id) ?? { id: s.id, status: "default", hasDraft: false }) };
  }
  const def = Object.hasOwn(COLLECTIONS, name) ? COLLECTIONS[name] : undefined;
  if (!def) throw notFound("That content");
  assertCan(staff, def.capability, "view");
  const items = await listEntries(name);
  if (name === "testimonials") {
    const mods = items.length ? await db().getAll(...items.map((i) => db().doc(`testimonials/${i.id}/private/moderation`))) : [];
    items.forEach((item, i) => { item.moderation = mods[i]?.data() ?? { stayVerified: false, decision: "pending", history: [] }; });
  }
  return { items };
});

export const POST = adminRoute(null, "manage", async ({ params, staff, body }) => {
  const input = await body(z.union([z.object({ order: z.array(z.string().max(100)).max(500) }), z.object({ data: z.record(z.string(), z.unknown()) })]));
  const id = randomUUID().slice(0, 13);
  const target = resolveTarget(params.collection!, id);
  assertCan(staff, target.capability, target.level);
  if ("order" in input) return reorder(params.collection!, input.order, staff);
  await saveDraft(target, input.data, staff);
  return { id };
});
