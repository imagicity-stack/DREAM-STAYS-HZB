import { z } from "zod";
import { adminRoute } from "@/server/http";
import { finaliseInput, finaliseUpload, listMedia, reorderMedia } from "@/server/media";

export const maxDuration = 60;

export const GET = adminRoute("content", "view", async () => ({ items: await listMedia() }));
export const POST = adminRoute("content", "manage", async ({ staff, body }) => finaliseUpload(await body(finaliseInput), staff), 58_000);
export const PATCH = adminRoute("content", "manage", async ({ staff, body }) => {
  await reorderMedia((await body(z.object({ order: z.array(z.string().max(100)).max(500) }))).order, staff);
});
