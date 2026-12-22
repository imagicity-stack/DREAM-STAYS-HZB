import { readFile } from "node:fs/promises";
import { DEFAULT_CONTENT, DEFAULT_SETTINGS } from "../src/content/defaults";
import type { StaffSession } from "../src/lib/types";
import { resolveTarget, saveDraft } from "../src/server/content";
import { bucket, db } from "../src/server/firebase";
import { finaliseUpload } from "../src/server/media";

type Doc = Record<string, unknown>;

const STAFF: StaffSession = { uid: "script", email: "", name: "Property import", role: "super_admin" };

/** The owner's own photographs. Stock pictures from the old template are left out on purpose. */
export const PHOTOS = [
  { key: "gate", file: "01-gate-with-balloon-arch.webp", title: "Front gate", folder: "gallery", category: "Outdoors", alt: "Open steel gates under an arch of red and white balloons" },
  { key: "front", file: "02-building-front-evening-event.webp", title: "The house in the evening", folder: "homepage/hero", category: "Outdoors", alt: "The multi-storey house lit up at dusk, with covered chairs and potted palms set out in front" },
  { key: "hall", file: "03-dining-and-common-hall.webp", title: "Dining and common hall", folder: "gallery", category: "The home", alt: "Wooden dining table and chairs in a bright common hall with a television and room doors along one wall" },
  { key: "ludo", file: "04-ludo-table.webp", title: "A table for ludo", folder: "gallery", category: "The home", alt: "Ludo board on a dark table with a chair at each end" },
  { key: "bedroom-desk", file: "05-blue-bedroom-desk-and-shelf.webp", title: "Bedroom with a desk", folder: "rooms", category: "Rooms", alt: "Blue bedroom with a double bed, open shelves, a desk and striped curtains" },
  { key: "lounge-tv", file: "06-lounge-with-tv.webp", title: "Lounge and television", folder: "homepage/banners", category: "The home", alt: "Grey corner sofa and footstools facing a television and speakers" },
  { key: "carrom", file: "07-bedroom-with-carrom-board.webp", title: "Carrom in the bedroom", folder: "gallery", category: "Rooms", alt: "Carrom board on a table beside a double bed in a blue room" },
  { key: "sofa", file: "09-lounge-sofa.webp", title: "The lounge", folder: "homepage/hero", category: "The home", alt: "Large grey corner sofa with patterned cushions and two footstools" },
  { key: "bed", file: "10-blue-bedroom-bed.webp", title: "Double bed", folder: "rooms", category: "Rooms", alt: "Double bed with white linen in a blue room with open wooden shelves" },
  { key: "bed-table", file: "11-blue-bedroom-bed-and-table.webp", title: "Bedroom with a table", folder: "rooms", category: "Rooms", alt: "Double bed with white linen, and a table and chair in the corner" },
  { key: "kitchen", file: "12-kitchen.webp", title: "Kitchen", folder: "gallery", category: "The home", alt: "Kitchen with a gas stove, microwave, sink and utensils" },
  { key: "bathroom", file: "13-bathroom.webp", title: "Bathroom", folder: "rooms", category: "Rooms", alt: "Tiled bathroom with a western toilet, tap, bucket and water heater" },
  { key: "bedroom-tall", file: "14-blue-bedroom-tall.webp", title: "Bedroom, tall view", folder: "homepage/story", category: "", alt: "Blue bedroom with a double bed under a striped curtain and open shelves beside it" },
] as const;
type Key = (typeof PHOTOS)[number]["key"];

/** Published on the property's previous website. The owner confirms each one before it goes live. */
export const CONTACT = {
  phone: "+91 90216 40491",
  whatsapp: "+91 79725 38742",
  email: "info@dreamstayhzb.com",
  address: "Ranchi Patna Road, opposite Jharkhand Police Academy, Hazaribagh 825301, Jharkhand",
  directionsUrl: "https://maps.app.goo.gl/dz2VkGL4h6MfHMb79",
  mapEmbedUrl: "https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d14577.875504838856!2d85.374672!3d24.0145255!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39f49d000ed3ddeb%3A0x7a8b58a54f6097b0!2sDream%20stay!5e0!3m2!1sen!2sin!4v1727715744206!5m2!1sen!2sin",
};

const blank = (v: unknown) => v === undefined || v === null || v === "";
const fill = (into: Doc, from: Doc) => ({ ...into, ...Object.fromEntries(Object.entries(from).filter(([k]) => blank(into[k]))) });

/** Uploads each photo once. `importKey` on the record is how a second run recognises it. */
async function photo(p: (typeof PHOTOS)[number]): Promise<{ id: string; added: boolean }> {
  const found = await db().collection("media").where("importKey", "==", p.key).limit(1).get();
  if (!found.empty) return { id: found.docs[0]!.id, added: false };
  const incomingPath = `dream-stays/_incoming/${STAFF.uid}/${p.file}`;
  await bucket().file(incomingPath).save(await readFile(new URL(`./property-photos/${p.file}`, import.meta.url)), { resumable: false, contentType: "image/webp" });
  const record = await finaliseUpload({ incomingPath, folder: p.folder, title: p.title, alt: p.alt }, STAFF);
  await db().doc(`media/${record.id}`).update({ importKey: p.key });
  return { id: record.id, added: true };
}

/** Changes a draft, or starts one. A record that is already live with no draft is left alone. */
async function draft(collection: string, id: string, base: Doc, change: (data: Doc) => Doc, order?: number): Promise<boolean> {
  const [live, existing] = await db().getAll(db().doc(`${collection}/${id}`), db().doc(`contentVersions/draft__${collection}__${id}`));
  if (live!.exists && !existing!.exists) return false;
  const before = (existing!.data()?.data as Doc | undefined) ?? base;
  const after = change(before);
  if (existing!.exists && JSON.stringify(after) === JSON.stringify(before)) return false;
  await saveDraft(resolveTarget(collection, id), after, STAFF, (existing!.data()?.order as number | undefined) ?? order);
  return true;
}

export async function importProperty() {
  const ids = {} as Record<Key, string>;
  let photos = 0;
  for (const p of PHOTOS) {
    const { id, added } = await photo(p);
    ids[p.key] = id;
    if (added) photos++;
  }
  const slides = [{ imageId: ids.front }, { imageId: ids.sofa }, { imageId: ids["bedroom-desk"], caption: "The rooms" }];
  const results = [
    await draft("settings", "contact", DEFAULT_SETTINGS.contact!, (d) => fill(d, CONTACT)),
    await draft("websiteContent", "hero", DEFAULT_CONTENT.hero!, (d) => ({
      ...d, slides: (d.slides as Doc[]).map((s, i) => (slides[i] && blank(s.imageId) && blank(s.videoId) ? { ...s, ...slides[i] } : s)),
    })),
    await draft("websiteContent", "story", DEFAULT_CONTENT.story!, (d) => fill(d, { portraitId: ids["bedroom-tall"], landscapeId: ids.hall })),
    await draft("websiteContent", "lifestyle", DEFAULT_CONTENT.lifestyle!, (d) => (blank(d.expandVideoId) ? fill(d, { expandImageId: ids["lounge-tv"] }) : d)),
  ];
  // Listed on the old site but not visible in any photo, so the owner must confirm them first.
  for (const [i, [id, label, icon]] of ([["indoor-games", "Indoor games", "dices"], ["barbecue", "Barbecue", "flame"], ["car-wash", "Self car wash", "droplets"]] as const).entries())
    results.push(await draft("amenities", id, { label, icon, scope: "shared", note: "", confirmed: false }, (d) => d, 20 + i));
  for (const [i, p] of PHOTOS.entries())
    if (p.category) results.push(await draft("gallery", `photo-${p.key}`, { imageId: ids[p.key], caption: p.title, category: p.category }, (d) => d, i));
  return { photos, drafts: results.filter(Boolean).length };
}
