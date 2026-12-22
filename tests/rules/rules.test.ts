import { readFileSync } from "node:fs";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from "firebase/firestore";
import { getBytes, listAll, ref, uploadBytes } from "firebase/storage";
import { afterAll, beforeAll, describe, it } from "vitest";
import { ROLES } from "@/lib/permissions";

let env: RulesTestEnvironment;
const PRIVATE = ["admins", "users", "bookings", "enquiries", "guests", "payments", "roomInventory", "coupons", "contentVersions", "activityLogs", "notifications", "followUps", "rateLimits", "bookingKeys"];
const PUBLIC = ["websiteContent", "seoSettings", "amenities", "experiences", "destinations", "gallery", "media", "rooms", "testimonials"];
const bytes = new Uint8Array([1, 2, 3]);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-dream-stays",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
    storage: { rules: readFileSync("storage.rules", "utf8"), host: "127.0.0.1", port: 9199 },
  });
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const role of ROLES) await setDoc(doc(db, `admins/${role}`), { role, active: true });
    await setDoc(doc(db, "admins/gone"), { role: "super_admin", active: false });
    for (const c of PRIVATE) await setDoc(doc(db, `${c}/x`), { secret: true, status: "published" });
    for (const c of PUBLIC) { await setDoc(doc(db, `${c}/live`), { status: "published" }); await setDoc(doc(db, `${c}/hidden`), { status: "unpublished" }); }
    await setDoc(doc(db, "rooms/staff-only"), { status: "published", hidden: true });
    await setDoc(doc(db, "offers/on"), { status: "published", active: true });
    await setDoc(doc(db, "offers/off"), { status: "published", active: false });
    for (const s of ["contact", "booking", "operations"]) await setDoc(doc(db, `settings/${s}`), { status: "published" });
    await setDoc(doc(db, "testimonials/live/private/moderation"), { stayVerified: true });
    await setDoc(doc(db, "signals/operations"), { at: "now" });
    await uploadBytes(ref(ctx.storage(), "dream-stays/gallery/live.webp"), bytes, { customMetadata: { visibility: "published" } });
    await uploadBytes(ref(ctx.storage(), "dream-stays/gallery/draft.webp"), bytes, { customMetadata: { visibility: "draft" } });
    await uploadBytes(ref(ctx.storage(), "dream-stays/_incoming/manager/theirs"), bytes, { customMetadata: { visibility: "published" } });
  });
});
afterAll(() => env.cleanup());

const visitor = () => env.unauthenticatedContext();
const as = (role: string) => env.authenticatedContext(role, { role });

describe("Firestore", () => {
  it("shows visitors published content only", async () => {
    const db = visitor().firestore();
    for (const c of PUBLIC) { await assertSucceeds(getDoc(doc(db, `${c}/live`))); await assertFails(getDoc(doc(db, `${c}/hidden`))); await assertFails(getDocs(collection(db, c))); }
    await assertSucceeds(getDocs(query(collection(db, "gallery"), where("status", "==", "published"))));
    await assertFails(getDoc(doc(db, "rooms/staff-only")));
    await assertSucceeds(getDoc(doc(db, "offers/on")));
    await assertFails(getDoc(doc(db, "offers/off")));
    await assertSucceeds(getDoc(doc(db, "settings/contact")));
    await assertFails(getDoc(doc(db, "settings/operations")));
    await assertFails(getDoc(doc(db, "testimonials/live/private/moderation")));
  });
  it("keeps private records closed to visitors and to every role", async () => {
    for (const ctx of [visitor(), ...ROLES.map(as), as("gone")]) for (const c of PRIVATE) await assertFails(getDoc(doc(ctx.firestore(), `${c}/x`)));
  });
  it("refuses every browser write, even from a Super Admin", async () => {
    for (const ctx of [visitor(), as("super_admin"), as("receptionist")]) {
      const db = ctx.firestore();
      await assertFails(setDoc(doc(db, "bookings/new"), { a: 1 }));
      await assertFails(setDoc(doc(db, "admins/me"), { role: "super_admin", active: true }));
      await assertFails(updateDoc(doc(db, "websiteContent/live"), { status: "x" }));
      await assertFails(deleteDoc(doc(db, "gallery/live")));
    }
  });
  it("sends the live signal to active staff only", async () => {
    for (const r of ROLES) await assertSucceeds(getDoc(doc(as(r).firestore(), "signals/operations")));
    await assertFails(getDoc(doc(visitor().firestore(), "signals/operations")));
    await assertFails(getDoc(doc(as("gone").firestore(), "signals/operations")));
    await assertFails(getDoc(doc(as("stranger").firestore(), "signals/operations")));
  });
});

describe("Storage", () => {
  const put = (role: string | null, path: string, type = "image/jpeg", body = bytes) => uploadBytes(ref((role ? as(role) : visitor()).storage(), path), body, { contentType: type });
  it("serves published files and hides the rest", async () => {
    const s = visitor().storage();
    await assertSucceeds(getBytes(ref(s, "dream-stays/gallery/live.webp")));
    await assertFails(getBytes(ref(s, "dream-stays/gallery/draft.webp")));
    await assertFails(listAll(ref(s, "dream-stays/gallery")));
    await assertFails(getBytes(ref(as("super_admin").storage(), "dream-stays/gallery/draft.webp")));
  });
  it("lets editors upload into their own inbox only", async () => {
    for (const r of ["super_admin", "manager", "content_editor"]) await assertSucceeds(put(r, `dream-stays/_incoming/${r}/a`));
    await assertFails(put("receptionist", "dream-stays/_incoming/receptionist/a"));
    await assertFails(put(null, "dream-stays/_incoming/anon/a"));
    await assertFails(put("content_editor", "dream-stays/_incoming/manager/a"));
    await assertFails(put("content_editor", "dream-stays/gallery/live.webp"));
  });
  it("refuses an upload that marks itself as published", async () => {
    await assertFails(uploadBytes(ref(as("manager").storage(), "dream-stays/_incoming/manager/e"), bytes, { contentType: "image/jpeg", customMetadata: { visibility: "published" } }));
  });
  it("refuses wrong types and empty files", async () => {
    await assertFails(put("manager", "dream-stays/_incoming/manager/b", "image/svg+xml"));
    await assertFails(put("manager", "dream-stays/_incoming/manager/c", "text/html"));
    await assertFails(put("manager", "dream-stays/_incoming/manager/d", "image/jpeg", new Uint8Array()));
  });
  // The closing match is public for "published" metadata, so the inbox must not be reachable through it.
  it("keeps the inbox private even if a file claims to be published", async () => {
    await assertFails(getBytes(ref(visitor().storage(), "dream-stays/_incoming/manager/theirs")));
  });
});
