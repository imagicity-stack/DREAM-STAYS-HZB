import "server-only";
import type { MediaRecord } from "@/lib/types";
import { bucket, db, nowIso } from "./firebase";
import { invalid } from "./errors";

/**
 * Storage rules allow a public read only when an object's own metadata says
 * visibility=published, so this updates the files as well as the record.
 */
export async function setMediaVisibility(ids: string[], status: "published" | "draft") {
  const unique = [...new Set(ids)];
  if (!unique.length) return;
  const snaps = await db().getAll(...unique.map((id) => db().doc(`media/${id}`)));
  const missing = snaps.filter((s) => !s.exists);
  if (missing.length && status === "published") throw invalid("A chosen photo no longer exists. Pick another one and publish again.");
  for (const snap of snaps) {
    if (!snap.exists) continue;
    const m = snap.data() as MediaRecord;
    if (status === "published" && m.kind === "image" && !m.alt.trim())
      throw invalid(`Add alt text to “${m.title}” in the media library before publishing.`);
    if (m.status === status) continue;
    // Original image files stay private. Guests only ever need the WebP versions.
    const paths = m.kind === "video" ? [m.originalPath] : m.variants.map((v) => v.path);
    await Promise.all(paths.map((p) => bucket().file(p).setMetadata({ metadata: { visibility: status } })));
    await snap.ref.update({ status, updatedAt: nowIso() });
    if (status === "published" && m.posterId) await setMediaVisibility([m.posterId], "published");
  }
}
