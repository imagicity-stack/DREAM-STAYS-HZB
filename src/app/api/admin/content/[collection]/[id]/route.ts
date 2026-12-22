import { z } from "zod";
import { discardDraft, getEntry, publish, removeEntry, resolveTarget, restoreVersion, saveDraft, setStatus } from "@/server/content";
import { invalid } from "@/server/errors";
import { adminRoute } from "@/server/http";
import { assertCan } from "@/server/session";

export const GET = adminRoute(null, "view", async ({ params, staff }) => {
  const t = resolveTarget(params.collection!, params.id!);
  assertCan(staff, t.capability, t.singleton ? t.level : "view");
  return getEntry(t);
});

export const PUT = adminRoute(null, "manage", async ({ params, staff, body }) => {
  const t = resolveTarget(params.collection!, params.id!);
  assertCan(staff, t.capability, t.level);
  const current = await getEntry(t);
  const { data } = await body(z.object({ data: z.record(z.string(), z.unknown()) }));
  if (t.collection === "testimonials" && current.data.rating && data.rating !== current.data.rating)
    throw invalid("Use “Change rating” so the reason is recorded.", { fields: { rating: "A reason is needed" } });
  await saveDraft(t, data, staff);
});

export const POST = adminRoute(null, "manage", async ({ params, staff, body }) => {
  const t = resolveTarget(params.collection!, params.id!);
  assertCan(staff, t.capability, t.level);
  const { action, versionId } = await body(z.object({
    action: z.enum(["publish", "unpublish", "archive", "unarchive", "discard", "restore"]),
    versionId: z.string().max(100).optional(),
  }));
  if (action === "publish") await publish(t, staff);
  else if (action === "unpublish") await setStatus(t, "unpublished", staff);
  else if (action === "archive") await setStatus(t, "archived", staff);
  else if (action === "unarchive") await setStatus(t, "unpublished", staff);
  else if (action === "discard") await discardDraft(t, staff);
  else await restoreVersion(t, versionId ?? "-", staff);
}, 60_000);

export const DELETE = adminRoute(null, "manage", async ({ params, staff }) => {
  const t = resolveTarget(params.collection!, params.id!);
  assertCan(staff, t.capability, t.level);
  await removeEntry(t, staff);
});
