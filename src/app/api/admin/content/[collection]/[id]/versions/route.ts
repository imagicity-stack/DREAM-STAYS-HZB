import { listVersions, resolveTarget } from "@/server/content";
import { adminRoute } from "@/server/http";
import { assertCan } from "@/server/session";

export const GET = adminRoute(null, "view", async ({ params, staff }) => {
  const t = resolveTarget(params.collection!, params.id!);
  assertCan(staff, t.capability, t.level);
  return { items: await listVersions(t) };
});
