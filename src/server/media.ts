import "server-only";
import { randomUUID } from "node:crypto";
import sharp, { type Region } from "sharp";
import { z } from "zod";
import { isMediaFolder } from "@/lib/media-folders";
import type { MediaRecord, MediaVariant, StaffSession } from "@/lib/types";
import { logActivity } from "./activity";
import { mediaReferences, refreshPublicPages } from "./content";
import { conflict, invalid, notFound } from "./errors";
import { bucket, db, nowIso } from "./firebase";
import { setMediaVisibility } from "./media-visibility";

const WIDTHS = [320, 640, 1080, 1600, 2400];
const IMAGE_MAX = 25 * 1024 * 1024;
const VIDEO_MAX = 200 * 1024 * 1024;
const PIXELS_MAX = 80_000_000;

const folderInput = z.string().refine(isMediaFolder, "Choose a folder from the list");
const cropShape = z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1), width: z.number().min(0.05).max(1), height: z.number().min(0.05).max(1) })
  .refine((c) => c.x + c.width <= 1.001 && c.y + c.height <= 1.001, "The crop runs outside the photo");

export const finaliseInput = z.object({
  incomingPath: z.string().max(300),
  folder: folderInput,
  title: z.string().trim().min(1).max(160),
  alt: z.string().trim().max(300).default(""),
  replaceId: z.string().max(100).optional(),
  posterId: z.string().max(100).nullable().optional(),
  width: z.number().int().min(1).max(10000).optional(),
  height: z.number().int().min(1).max(10000).optional(),
});

/** Reads the file's own signature. The browser's content type is not trusted. */
function sniff(head: Buffer): { kind: "image" | "video"; type: string; ext: string } | null {
  const hex = head.toString("hex");
  const ascii = head.toString("latin1");
  if (hex.startsWith("ffd8ff")) return { kind: "image", type: "image/jpeg", ext: "jpg" };
  if (hex.startsWith("89504e470d0a1a0a")) return { kind: "image", type: "image/png", ext: "png" };
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return { kind: "image", type: "image/webp", ext: "webp" };
  if (ascii.slice(4, 8) === "ftyp") {
    const brand = ascii.slice(8, 12);
    if (/^avi[fs]/.test(brand)) return { kind: "image", type: "image/avif", ext: "avif" };
    if (/^(isom|iso[2-6]|mp4[12]|avc1|M4V |dash)/.test(brand)) return { kind: "video", type: "video/mp4", ext: "mp4" };
    return null;
  }
  if (hex.startsWith("1a45dfa3")) return { kind: "video", type: "video/webm", ext: "webm" };
  return null;
}

async function buildVariants(source: Buffer, base: string, folder: string, crop: MediaRecord["crop"], published: boolean) {
  const upright = await sharp(source, { limitInputPixels: PIXELS_MAX, failOn: "error" }).rotate().toBuffer({ resolveWithObject: true })
    .catch(() => { throw invalid("That file is not a readable photo, or it is too large to process."); });
  let { width, height } = upright.info;
  let region: Region | null = null;
  if (crop) {
    region = { left: Math.round(crop.x * width), top: Math.round(crop.y * height), width: Math.round(crop.width * width), height: Math.round(crop.height * height) };
    region.width = Math.max(1, Math.min(region.width, width - region.left));
    region.height = Math.max(1, Math.min(region.height, height - region.top));
    ({ width, height } = region);
  }
  const widths = [...new Set(WIDTHS.filter((w) => w < width).concat(Math.min(width, 2400)))];
  const variants: MediaVariant[] = [];
  for (const w of widths) {
    let img = sharp(upright.data);
    if (region) img = img.extract(region);
    const out = await img.resize({ width: w, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    const path = w === 320 ? `dream-stays/thumbnails/${folder.replaceAll("/", "-")}-${base}-w320.webp` : `dream-stays/${folder}/${base}-w${w}.webp`;
    await bucket().file(path).save(out.data, {
      resumable: false,
      metadata: { contentType: "image/webp", cacheControl: "public, max-age=2592000", metadata: { visibility: published ? "published" : "draft" } },
    });
    variants.push({ width: out.info.width, height: out.info.height, path });
  }
  return { width, height, variants };
}

/** Old files are removed only after the record points at the new ones. */
async function deleteFiles(paths: string[]) {
  const results = await Promise.allSettled(paths.map((p) => bucket().file(p).delete({ ignoreNotFound: true })));
  const failed = results.filter((r) => r.status === "rejected").length;
  if (failed) console.error("[media] unused files left behind:", failed);
}
const filesOf = (m: MediaRecord) => [m.originalPath, ...m.variants.map((v) => v.path)];

export async function finaliseUpload(input: z.infer<typeof finaliseInput>, staff: StaffSession): Promise<MediaRecord> {
  if (!input.incomingPath.startsWith(`dream-stays/_incoming/${staff.uid}/`) || input.incomingPath.includes("..")) throw invalid("That upload does not belong to you.");
  const incoming = bucket().file(input.incomingPath);
  const [exists] = await incoming.exists();
  if (!exists) throw notFound("The uploaded file");
  const [meta] = await incoming.getMetadata();
  const size = Number(meta.size ?? 0);
  try {
    if (!size || size > VIDEO_MAX) throw invalid("Videos can be up to 200 MB.");
    const [head] = await incoming.download({ start: 0, end: 31 });
    const type = sniff(head);
    if (!type) throw invalid("Use a JPG, PNG, WebP or AVIF photo, or an MP4 or WebM video.");
    if (type.kind === "image" && size > IMAGE_MAX) throw invalid("Photos can be up to 25 MB.");

    const previous = input.replaceId ? await getMedia(input.replaceId) : null;
    if (previous && previous.kind !== type.kind) throw invalid(`Replace a ${previous.kind} with another ${previous.kind}.`);
    const id = previous?.id ?? randomUUID();
    const version = (previous?.version ?? 0) + 1;
    const folder = previous?.folder ?? input.folder;
    const base = `${id}-v${version}`;
    const published = previous?.status === "published";
    const originalPath = `dream-stays/${type.kind === "video" ? "videos" : `${folder}/originals`}/${base}.${type.ext}`;

    let shape: { width: number; height: number; variants: MediaVariant[] } = { width: input.width ?? 1920, height: input.height ?? 1080, variants: [] };
    if (type.kind === "image") {
      const [source] = await incoming.download();
      shape = await buildVariants(source, base, folder, null, published);
    }
    await incoming.copy(bucket().file(originalPath));
    await bucket().file(originalPath).setMetadata({
      contentType: type.type, cacheControl: "public, max-age=2592000",
      metadata: { visibility: published && type.kind === "video" ? "published" : "draft" },
    });
    const at = nowIso();
    const record: MediaRecord = {
      id, kind: type.kind, status: previous?.status ?? "draft", title: previous?.title ?? input.title, alt: previous?.alt || input.alt, folder,
      focalX: previous?.focalX ?? 50, focalY: previous?.focalY ?? 50, crop: null, ...shape, originalPath,
      posterId: input.posterId ?? previous?.posterId ?? null, contentType: type.type, size, version,
      order: previous?.order ?? Date.now(), createdAt: previous?.createdAt ?? at, updatedAt: at,
    };
    await db().doc(`media/${id}`).set(record);
    if (previous) await deleteFiles(filesOf(previous));
    await logActivity(staff, previous ? "media.replaced" : "media.uploaded", `media/${id}`);
    if (published) refreshPublicPages();
    return record;
  } finally {
    await incoming.delete({ ignoreNotFound: true }).catch(() => {});
  }
}

export async function getMedia(id: string): Promise<MediaRecord> {
  if (!/^[\w-]{1,100}$/.test(id)) throw notFound("That file");
  const snap = await db().doc(`media/${id}`).get();
  if (!snap.exists) throw notFound("That file");
  return { ...(snap.data() as MediaRecord), id };
}

export async function listMedia(): Promise<MediaRecord[]> {
  const snap = await db().collection("media").get();
  return snap.docs.map((d) => ({ ...(d.data() as MediaRecord), id: d.id })).sort((a, b) => a.order - b.order);
}

export const mediaPatch = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  alt: z.string().trim().max(300).optional(),
  folder: folderInput.optional(),
  focalX: z.number().min(0).max(100).optional(),
  focalY: z.number().min(0).max(100).optional(),
  posterId: z.string().max(100).nullable().optional(),
  crop: cropShape.nullable().optional(),
  status: z.enum(["draft", "published"]).optional(),
});

export async function updateMedia(id: string, patch: z.infer<typeof mediaPatch>, staff: StaffSession): Promise<MediaRecord> {
  const m = await getMedia(id);
  const { crop, status, ...fields } = patch;
  if (m.status === "published" && fields.alt === "") throw invalid("A published photo needs alt text.", { fields: { alt: "Describe what the photo shows" } });
  let change: Partial<MediaRecord> = { ...fields, updatedAt: nowIso() };
  let stale: string[] = [];
  if (crop !== undefined) {
    if (m.kind !== "image") throw invalid("Only photos can be cropped.");
    const [source] = await bucket().file(m.originalPath).download();
    const version = m.version + 1;
    const shape = await buildVariants(source, `${id}-v${version}`, m.folder, crop, m.status === "published");
    change = { ...change, crop, version, ...shape };
    stale = m.variants.map((v) => v.path);
  }
  await db().doc(`media/${id}`).update(change);
  await deleteFiles(stale);
  if (status && status !== m.status) {
    if (status === "draft") {
      const used = await mediaReferences(id);
      if (used.some((u) => !u.endsWith("(draft)"))) throw conflict("This file is on the live site. Remove it from those pages first.", { usedIn: used });
    }
    await setMediaVisibility([id], status);
  }
  await logActivity(staff, crop !== undefined ? "media.cropped" : "media.updated", `media/${id}`);
  refreshPublicPages();
  return getMedia(id);
}

export async function deleteMedia(id: string, staff: StaffSession) {
  const m = await getMedia(id);
  const usedIn = await mediaReferences(id);
  if (usedIn.length) throw conflict("This file is still in use. Remove it from these places first.", { usedIn });
  await db().doc(`media/${id}`).delete();
  await deleteFiles(filesOf(m));
  await logActivity(staff, "media.deleted", `media/${id}`);
}

export async function reorderMedia(ids: string[], staff: StaffSession) {
  const batch = db().batch();
  ids.forEach((id, i) => batch.update(db().doc(`media/${id}`), { order: i }));
  await batch.commit();
  await logActivity(staff, "media.reordered", "media");
}
