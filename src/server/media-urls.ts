import type { MediaRecord, ResolvedMedia } from "@/lib/types";
import { storageBucket } from "./env";

export function publicFileUrl(path: string): string {
  const emulator = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
  const origin = emulator ? `http://${emulator.replace(/^https?:\/\//, "")}` : "https://firebasestorage.googleapis.com";
  return `${origin}/v0/b/${storageBucket()}/o/${encodeURIComponent(path)}?alt=media`;
}

const staffFileUrl = (m: MediaRecord, width?: number) =>
  `/api/admin/media/${m.id}/file?v=${m.version}${width ? `&w=${width}` : ""}`;

/** Drafts resolve only for signed-in previews, through a session-checked route. */
export function resolveMedia(m: MediaRecord, preview: boolean, poster?: MediaRecord): ResolvedMedia | null {
  const isPublic = m.status === "published";
  if (!isPublic && !preview) return null;
  const image = (r: MediaRecord) =>
    r.variants.map((v) => ({ w: v.width, url: r.status === "published" ? publicFileUrl(v.path) : staffFileUrl(r, v.width) }));
  const posterSrcs = poster && (poster.status === "published" || preview) ? image(poster) : [];
  return {
    id: m.id, kind: m.kind, alt: m.alt, width: m.width, height: m.height, focalX: m.focalX, focalY: m.focalY,
    srcs: m.kind === "image" ? image(m) : posterSrcs,
    ...(m.kind === "video"
      ? { videoUrl: isPublic ? publicFileUrl(m.originalPath) : staffFileUrl(m), posterUrl: posterSrcs.at(-1)?.url }
      : {}),
  };
}
