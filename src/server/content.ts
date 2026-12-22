import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { COLLECTIONS, singletonDef } from "@/content/collections";
import { DEFAULT_CONTENT, DEFAULT_SEO, DEFAULT_SETTINGS } from "@/content/defaults";
import { mediaIdsIn, zodFor, type Field } from "@/content/fields";
import type { Capability, Level } from "@/lib/permissions";
import type { StaffSession } from "@/lib/types";
import { todayAtProperty } from "@/lib/dates";
import { logActivity } from "./activity";
import { conflict, invalid, notFound } from "./errors";
import { db, nowIso } from "./firebase";
import { setMediaVisibility } from "./media-visibility";

/**
 * Live records sit in their own collection with status "published",
 * "unpublished" or "archived". Drafts and history sit in contentVersions,
 * which no public rule can read.
 */
export type RecordStatus = "draft" | "published" | "unpublished" | "archived";
type Doc = Record<string, unknown>;

export interface ContentEntry {
  id: string;
  status: RecordStatus;
  hasDraft: boolean;
  data: Doc;
  live: Doc | null;
  order: number;
  updatedAt: string;
  publishedAt?: string;
  moderation?: Doc;
}

export const CONTENT_TAG = "content";
export function refreshPublicPages() {
  revalidateTag(CONTENT_TAG, { expire: 0 });
  revalidatePath("/", "layout");
}

const draftRef = (collection: string, id: string) => db().doc(`contentVersions/draft__${collection}__${id}`);

export interface Target {
  collection: string;
  id: string;
  fields: Field[];
  capability: Capability;
  level: Exclude<Level, "none">;
  singleton: boolean;
  label: string;
}

export function resolveTarget(collection: string, id: string): Target {
  const single = singletonDef(collection, id);
  if (single)
    return { collection, id, fields: single.fields, capability: single.capability, level: single.level ?? "manage", singleton: true, label: single.label };
  const def = Object.hasOwn(COLLECTIONS, collection) ? COLLECTIONS[collection] : undefined;
  if (!def || !/^[\w-]{1,100}$/.test(id)) throw notFound("That content");
  return { collection, id, fields: def.fields, capability: def.capability, level: def.level ?? "manage", singleton: false, label: def.singular };
}

const META = ["status", "order", "updatedAt", "publishedAt", "id", "createdAt", "usageCount"];
const strip = (doc: Doc | undefined): Doc | null =>
  doc ? Object.fromEntries(Object.entries(doc).filter(([k]) => !META.includes(k))) : null;

const defaultFor = (t: Target): Doc =>
  (t.collection === "websiteContent" ? DEFAULT_CONTENT[t.id] : t.collection === "seoSettings" ? DEFAULT_SEO[t.id] : t.collection === "settings" ? DEFAULT_SETTINGS[t.id] : undefined) ?? {};

function toEntry(id: string, live: Doc | undefined, draft: Doc | undefined, fallback: Doc = {}): ContentEntry {
  return {
    id,
    status: live ? ((live.status as RecordStatus) ?? "published") : "draft",
    hasDraft: Boolean(draft),
    data: { ...fallback, ...(strip(live) ?? {}), ...((draft?.data as Doc) ?? {}) },
    live: strip(live),
    order: Number(live?.order ?? draft?.order ?? 0),
    updatedAt: String(draft?.createdAt ?? live?.updatedAt ?? ""),
    publishedAt: live?.publishedAt as string | undefined,
  };
}

export async function listEntries(collection: string): Promise<ContentEntry[]> {
  const [live, drafts] = await Promise.all([
    db().collection(collection).get(),
    db().collection("contentVersions").where("collection", "==", collection).where("kind", "==", "draft").get(),
  ]);
  const liveMap = new Map(live.docs.map((d) => [d.id, d.data()]));
  const draftMap = new Map(drafts.docs.map((d) => [d.data().docId as string, d.data()]));
  const ids = new Set([...liveMap.keys(), ...draftMap.keys()]);
  return [...ids].map((id) => toEntry(id, liveMap.get(id), draftMap.get(id))).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
}

export async function getEntry(t: Target): Promise<ContentEntry> {
  const [live, draft] = await db().getAll(db().doc(`${t.collection}/${t.id}`), draftRef(t.collection, t.id));
  if (!live!.exists && !draft!.exists && !t.singleton) throw notFound(t.label);
  return toEntry(t.id, live!.data(), draft!.data(), defaultFor(t));
}

export async function saveDraft(t: Target, input: unknown, staff: StaffSession, order?: number) {
  const data = zodFor(t.fields, false).parse(input);
  if (t.collection === "coupons" && data.code) data.code = String(data.code).toUpperCase().replace(/\s+/g, "");
  const ref = draftRef(t.collection, t.id);
  const existing = (await ref.get()).data();
  await ref.set({
    collection: t.collection, docId: t.id, kind: "draft", data, by: staff.uid, byName: staff.name, createdAt: nowIso(),
    order: order ?? existing?.order ?? Date.now(),
  });
  await logActivity(staff, "content.draft_saved", `${t.collection}/${t.id}`);
}

async function extraPublishChecks(t: Target, data: Doc) {
  const firestore = db();
  if (t.collection === "destinations" && data.verified !== true)
    throw invalid("Turn on “Details verified” before publishing this destination.", { fields: { verified: "Verify the details first" } });
  if (t.collection === "testimonials") {
    const mod = (await firestore.doc(`testimonials/${t.id}/private/moderation`).get()).data();
    if (!mod?.stayVerified) throw invalid("Verify the guest's stay before publishing this review.");
    if (mod.decision !== "approved") throw invalid("Approve this review before publishing it.");
    if (data.portraitId && data.portraitPermission !== true)
      throw invalid("Confirm the guest agreed to the photo, or remove it.", { fields: { portraitPermission: "Permission is needed" } });
  }
  if (t.collection === "rooms") {
    const clash = await firestore.collection("rooms").where("slug", "==", data.slug).get();
    if (clash.docs.some((d) => d.id !== t.id && d.data().status !== "archived"))
      throw invalid("Another room already uses that web address.", { fields: { slug: "Choose a different address" } });
    for (const [i, s] of ((data.seasons as { from: string; to: string }[]) ?? []).entries())
      if (s.to < s.from) throw invalid("A season ends before it starts.", { fields: { [`seasons.${i}.to`]: "Choose a later date" } });
    const units = data.unitLabels as string[];
    if (new Set(units).size !== units.length) throw invalid("Each physical room needs its own label.", { fields: { unitLabels: "Remove the repeated label" } });
    // Removing a physical room must not orphan nights that are already held.
    const held = await firestore.collection("roomInventory").where("roomId", "==", t.id).where("date", ">=", todayAtProperty()).get();
    const inUse = new Set(held.docs.flatMap((d) => Object.keys((d.data().units as Doc) ?? {})));
    const missing = [...inUse].filter((u) => !units.includes(u));
    if (missing.length) throw conflict(`Room ${missing.join(", ")} still has future stays or blocks. Move or clear them first.`);
  }
  if (t.collection === "coupons" || t.collection === "offers") {
    if (data.discountType === "percent" && Number(data.value) > 100) throw invalid("A percentage cannot be more than 100.", { fields: { value: "Use 100 or less" } });
    if (data.validFrom && data.validTo && String(data.validTo) < String(data.validFrom))
      throw invalid("The offer ends before it starts.", { fields: { validTo: "Choose a later date" } });
  }
  if (t.collection === "coupons") {
    const clash = await firestore.collection("coupons").where("code", "==", data.code).get();
    if (clash.docs.some((d) => d.id !== t.id && d.data().status === "published")) throw invalid("That code is already in use.", { fields: { code: "Choose another code" } });
  }
  if (t.collection === "settings" && t.id === "contact" && data.mapEmbedUrl) {
    const url = new URL(String(data.mapEmbedUrl), "https://invalid.example");
    if (!/^(www|maps)\.google\.com$/.test(url.hostname) || !url.pathname.startsWith("/maps"))
      throw invalid("Use the embed link from Google Maps.", { fields: { mapEmbedUrl: "This must start with https://www.google.com/maps" } });
  }
}

export async function publish(t: Target, staff: StaffSession) {
  const firestore = db();
  const entry = await getEntry(t);
  const data = zodFor(t.fields, true).parse(entry.data) as Doc;
  await extraPublishChecks(t, data);
  const mediaIds = mediaIdsIn(t.fields, data);
  // Publish the photos first. If that fails, the old page stays exactly as it was.
  if (!COLLECTIONS[t.collection]?.private) await setMediaVisibility(mediaIds, "published");
  const liveRef = firestore.doc(`${t.collection}/${t.id}`);
  const at = nowIso();
  await firestore.runTransaction(async (tx) => {
    const live = (await tx.get(liveRef)).data();
    tx.set(liveRef, {
      ...data,
      ...(t.collection === "offers" || t.collection === "coupons" ? { usageCount: live?.usageCount ?? 0 } : {}),
      status: "published", order: entry.order, publishedAt: at, updatedAt: at, createdAt: live?.createdAt ?? at,
    });
    tx.create(firestore.doc(`contentVersions/${randomUUID()}`), {
      collection: t.collection, docId: t.id, kind: "published", data, order: entry.order, by: staff.uid, byName: staff.name, createdAt: at,
    });
    tx.delete(draftRef(t.collection, t.id));
  });
  await logActivity(staff, "content.published", `${t.collection}/${t.id}`);
  refreshPublicPages();
}

export async function setStatus(t: Target, status: "unpublished" | "archived" | "published", staff: StaffSession) {
  const ref = db().doc(`${t.collection}/${t.id}`);
  if (!(await ref.get()).exists) throw notFound(t.label);
  if (status === "archived" && t.collection === "rooms") {
    const held = await db().collection("roomInventory").where("roomId", "==", t.id).where("date", ">=", todayAtProperty()).get();
    if (held.docs.some((d) => Object.values((d.data().units as Record<string, { type: string }>) ?? {}).some((u) => u.type === "booking")))
      throw conflict("This room has upcoming stays. Move them before you archive it.");
  }
  await ref.update({ status, updatedAt: nowIso() });
  await logActivity(staff, `content.${status}`, `${t.collection}/${t.id}`);
  refreshPublicPages();
}

export async function discardDraft(t: Target, staff: StaffSession) {
  await draftRef(t.collection, t.id).delete();
  await logActivity(staff, "content.draft_discarded", `${t.collection}/${t.id}`);
}

export async function removeEntry(t: Target, staff: StaffSession) {
  if (t.singleton) throw invalid("This page cannot be deleted.");
  if (t.collection === "rooms") {
    const used = await db().collection("bookings").where("roomIds", "array-contains", t.id).limit(1).get();
    if (!used.empty) throw conflict("This room has booking history. Archive it instead, so past stays keep their record.");
  }
  const batch = db().batch();
  batch.delete(db().doc(`${t.collection}/${t.id}`));
  batch.delete(draftRef(t.collection, t.id));
  if (t.collection === "testimonials") batch.delete(db().doc(`testimonials/${t.id}/private/moderation`));
  await batch.commit();
  await logActivity(staff, "content.deleted", `${t.collection}/${t.id}`);
  refreshPublicPages();
}

export async function listVersions(t: Target) {
  const snap = await db().collection("contentVersions")
    .where("collection", "==", t.collection).where("docId", "==", t.id).where("kind", "==", "published")
    .orderBy("createdAt", "desc").limit(30).get();
  return snap.docs.map((d) => ({ id: d.id, createdAt: d.data().createdAt as string, byName: d.data().byName as string }));
}

/** Copies an old version into the draft. It goes live only when someone publishes it. */
export async function restoreVersion(t: Target, versionId: string, staff: StaffSession) {
  const v = (await db().doc(`contentVersions/${versionId}`).get()).data();
  if (!v || v.collection !== t.collection || v.docId !== t.id || v.kind !== "published") throw notFound("That version");
  await saveDraft(t, v.data, staff, v.order as number);
  await logActivity(staff, "content.version_restored", `${t.collection}/${t.id}`);
}

export async function reorder(collection: string, ids: string[], staff: StaffSession) {
  const batch = db().batch();
  const entries = await listEntries(collection);
  for (const [i, id] of ids.entries()) {
    const entry = entries.find((e) => e.id === id);
    if (!entry) continue;
    if (entry.live) batch.update(db().doc(`${collection}/${id}`), { order: i });
    if (entry.hasDraft) batch.update(draftRef(collection, id), { order: i });
  }
  await batch.commit();
  await logActivity(staff, "content.reordered", collection);
  refreshPublicPages();
}

/** Where a media item is used, in live records and drafts. */
export async function mediaReferences(mediaId: string): Promise<string[]> {
  const found: string[] = [];
  const names = ["websiteContent", "seoSettings", ...Object.keys(COLLECTIONS)];
  const [drafts, media, ...lives] = await Promise.all([
    db().collection("contentVersions").where("kind", "==", "draft").get(),
    db().collection("media").where("posterId", "==", mediaId).get(),
    ...names.map((n) => db().collection(n).get()),
  ]);
  const check = (collection: string, id: string, data: Doc, suffix = "") => {
    const fields = singletonDef(collection, id)?.fields ?? COLLECTIONS[collection]?.fields;
    if (fields && mediaIdsIn(fields, data).includes(mediaId)) {
      const title = COLLECTIONS[collection] ? String(data[COLLECTIONS[collection].titleField] || id) : (singletonDef(collection, id)?.label ?? id);
      found.push(`${COLLECTIONS[collection]?.singular ?? "Page"}: ${title}${suffix}`);
    }
  };
  lives.forEach((snap, i) => snap.docs.forEach((d) => check(names[i]!, d.id, d.data())));
  drafts.docs.forEach((d) => check(d.data().collection as string, d.data().docId as string, d.data().data as Doc, " (draft)"));
  media.docs.forEach((d) => found.push(`Video poster: ${d.data().title || d.id}`));
  return found;
}

