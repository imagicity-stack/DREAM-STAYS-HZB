import { beforeEach, expect, it } from "vitest";
import { db } from "@/server/firebase";
import { CONTACT, importProperty, PHOTOS } from "../../scripts/property";

const draftOf = async (path: string) => (await db().doc(`contentVersions/draft__${path}`).get()).data()?.data;

beforeEach(async () => {
  await fetch("http://127.0.0.1:8080/emulator/v1/projects/demo-dream-stays/databases/(default)/documents", { method: "DELETE" });
});

it("loads the property photos and contact details as drafts, once", async () => {
  expect((await importProperty()).photos).toBe(PHOTOS.length);
  expect(await draftOf("settings__contact")).toMatchObject(CONTACT);
  const media = await db().collection("media").get();
  expect(media.docs.every((d) => d.data().status === "draft" && d.data().alt)).toBe(true);
  for (const live of ["settings", "websiteContent", "gallery", "amenities"]) expect((await db().collection(live).get()).size).toBe(0);
  const hero = await draftOf("websiteContent__hero");
  const known = new Set(media.docs.map((d) => d.id));
  expect(hero.slides.every((s: { imageId: string }) => known.has(s.imageId))).toBe(true);
  expect(await importProperty()).toEqual({ photos: 0, drafts: 0 });
  expect((await db().collection("media").get()).size).toBe(PHOTOS.length);
});

it("keeps what staff have already written or published", async () => {
  await db().doc("contentVersions/draft__settings__contact").set({ collection: "settings", docId: "contact", kind: "draft", data: { phone: "+91 98765 43210", email: "" } });
  await db().doc("websiteContent/story").set({ heading: "Live story", status: "published" });
  await importProperty();
  expect(await draftOf("settings__contact")).toMatchObject({ phone: "+91 98765 43210", email: CONTACT.email });
  expect(await draftOf("websiteContent__story")).toBeUndefined();
});
