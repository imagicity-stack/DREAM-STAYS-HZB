import { mediaReferences } from "@/server/content";
import { adminRoute } from "@/server/http";
import { deleteMedia, getMedia, mediaPatch, updateMedia } from "@/server/media";

export const maxDuration = 60;

export const GET = adminRoute("content", "view", async ({ params }) => {
  const [media, usedIn] = await Promise.all([getMedia(params.id!), mediaReferences(params.id!)]);
  return { media, usedIn };
});
export const PATCH = adminRoute("content", "manage", async ({ params, staff, body }) => updateMedia(params.id!, await body(mediaPatch), staff), 58_000);
export const DELETE = adminRoute("content", "manage", async ({ params, staff }) => deleteMedia(params.id!, staff));
