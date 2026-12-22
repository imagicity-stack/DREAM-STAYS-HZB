/**
 * Loads the starter text and sample records as DRAFTS. Nothing goes live, and
 * nothing that already exists is changed, so it is safe to run again.
 */
import { DEFAULT_CONTENT, DEFAULT_SEO, DEFAULT_SETTINGS, SAMPLE_COLLECTIONS } from "../src/content/defaults";
import { db } from "./firebase";

const at = new Date().toISOString();
let added = 0;
let kept = 0;
async function draft(collection: string, id: string, data: Record<string, unknown>, order: number) {
  const ref = db.doc(`contentVersions/draft__${collection}__${id}`);
  const [live, existing] = await db.getAll(db.doc(`${collection}/${id}`), ref);
  if (live!.exists || existing!.exists) { kept++; return; }
  await ref.create({ collection, docId: id, kind: "draft", data, order, by: "script", byName: "Setup script", createdAt: at });
  added++;
}
for (const [collection, group] of [["websiteContent", DEFAULT_CONTENT], ["seoSettings", DEFAULT_SEO], ["settings", DEFAULT_SETTINGS]] as const)
  for (const [i, [id, data]] of Object.entries(group).entries()) await draft(collection, id, data, i);
for (const [collection, items] of Object.entries(SAMPLE_COLLECTIONS)) {
  // Example reviews are layout samples only. They must never enter the review queue.
  if (collection === "testimonials") continue;
  for (const [i, { id, ...data }] of items.entries()) await draft(collection, id, data, i);
}
console.log(`Added ${added} drafts. Left ${kept} existing records alone. Publish them from /admin once the owner has checked them.`);
