import { Readable } from "node:stream";
import { can } from "@/lib/permissions";
import { AppError, notFound } from "@/server/errors";
import { bucket } from "@/server/firebase";
import { adminRoute } from "@/server/http";
import { getMedia } from "@/server/media";

/** Private files for signed-in staff: library thumbnails, crops and draft previews. */
export const GET = adminRoute(null, "view", async ({ req, params, staff, query }) => {
  if (!can(staff.role, "content", "view") && !can(staff.role, "rooms", "manage")) throw new AppError(403, "forbidden", "Your role does not allow this.");
  const m = await getMedia(params.id!);
  const width = Number(query.get("w"));
  const variant = width ? (m.variants.find((v) => v.width >= width) ?? m.variants.at(-1)) : undefined;
  if (width && !variant) throw notFound("That file");
  const file = bucket().file(variant?.path ?? m.originalPath);
  const headers: Record<string, string> = {
    "Content-Type": variant ? "image/webp" : m.contentType, "Cache-Control": "private, max-age=600", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "bytes",
  };
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && !variant) {
    const start = Number(range[1]);
    // Short chunks keep each response small. The player asks for the next one.
    const end = Math.min(range[2] ? Number(range[2]) : m.size - 1, start + 3_000_000, m.size - 1);
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${m.size}` } });
    const [chunk] = await file.download({ start, end });
    return new Response(new Uint8Array(chunk), { status: 206, headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${m.size}`, "Content-Length": String(chunk.length) } });
  }
  return new Response(Readable.toWeb(file.createReadStream()) as ReadableStream, { headers });
});
