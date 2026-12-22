import "server-only";
import { unstable_cache } from "next/cache";
import { draftMode } from "next/headers";
import { cache } from "react";
import { COLLECTIONS, SECTION_KEYS, SINGLETONS, type SectionKey } from "@/content/collections";
import { DEFAULT_CONTENT, DEFAULT_SEO, DEFAULT_SETTINGS, SAMPLE_COLLECTIONS } from "@/content/defaults";
import { mediaIdsIn, zodFor } from "@/content/fields";
import { todayAtProperty } from "@/lib/dates";
import type { MediaRecord, ResolvedMedia } from "@/lib/types";
import type { ContactView, SiteData } from "@/lib/site-types";
import type { SeasonalRate } from "@/lib/pricing";
import { firebaseConfigured, showPlaceholders } from "./env";
import { db, withDeadline } from "./firebase";
import { resolveMedia } from "./media-urls";
import { CONTENT_TAG } from "./content";

type Doc = Record<string, unknown>;
type Row = Doc & { id: string; sample?: boolean };
interface Raw {
  singles: Record<string, Doc>;
  lists: Record<string, Row[]>;
  media: Record<string, MediaRecord>;
}

const LISTS = ["rooms", "amenities", "experiences", "destinations", "gallery", "testimonials", "offers"] as const;

async function readRaw(preview: boolean): Promise<Raw> {
  const fs = db();
  const publicSingles = SINGLETONS.filter((s) => !(s.collection === "settings" && s.id === "operations"));
  const [singleSnaps, listSnaps, drafts] = await withDeadline(
    Promise.all([
      fs.getAll(...publicSingles.map((s) => fs.doc(`${s.collection}/${s.id}`))),
      Promise.all(LISTS.map((n) => fs.collection(n).where("status", "==", "published").get())),
      preview ? fs.collection("contentVersions").where("kind", "==", "draft").get() : null,
    ]),
  );
  const singles: Raw["singles"] = {};
  publicSingles.forEach((s, i) => {
    const data = singleSnaps[i]!.data();
    if (data && data.status === "published") singles[`${s.collection}/${s.id}`] = data;
  });
  const lists: Raw["lists"] = {};
  LISTS.forEach((n, i) => {
    lists[n] = listSnaps[i]!.docs.map((d) => ({ ...d.data(), id: d.id }));
  });
  for (const d of drafts?.docs ?? []) {
    const { collection, docId, data, order } = d.data() as { collection: string; docId: string; data: Doc; order: number };
    if (lists[collection]) {
      const def = COLLECTIONS[collection]!;
      const row: Row = { ...zodFor(def.fields, false).parse(data), order, id: docId };
      const at = lists[collection].findIndex((r) => r.id === docId);
      if (at >= 0) lists[collection][at] = { ...lists[collection][at], ...row };
      else lists[collection].push(row);
    } else if (collection !== "coupons" && !(collection === "settings" && docId === "operations")) {
      singles[`${collection}/${docId}`] = { ...singles[`${collection}/${docId}`], ...data };
    }
  }
  for (const n of LISTS) lists[n]!.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0) || a.id.localeCompare(b.id));

  const ids = new Set<string>();
  for (const s of publicSingles) for (const id of mediaIdsIn(s.fields, singles[`${s.collection}/${s.id}`] ?? {})) ids.add(id);
  for (const n of LISTS) for (const row of lists[n]!) for (const id of mediaIdsIn(COLLECTIONS[n]!.fields, row)) ids.add(id);
  const media: Raw["media"] = {};
  const load = async (want: string[]) => {
    if (!want.length) return;
    for (const s of await fs.getAll(...want.map((id) => fs.doc(`media/${id}`)))) if (s.exists) media[s.id] = { ...(s.data() as MediaRecord), id: s.id };
  };
  await withDeadline(load([...ids]));
  await withDeadline(load(Object.values(media).flatMap((m) => (m.posterId && !media[m.posterId] ? [m.posterId] : []))));
  return { singles, lists, media };
}

const EMPTY: Raw = { singles: {}, lists: {}, media: {} };
const readPublished = unstable_cache(() => readRaw(false), ["site-v1"], { tags: [CONTENT_TAG], revalidate: 600 });

async function raw(preview: boolean): Promise<Raw> {
  if (!firebaseConfigured()) return EMPTY;
  try {
    return preview ? await readRaw(true) : await readPublished();
  } catch (error) {
    console.error("[site] content could not be read", (error as { code?: unknown }).code ?? "");
    // A build without database access still succeeds. At runtime the error is
    // rethrown, so Next.js keeps serving the last good page.
    if (process.env.NEXT_PHASE === "phase-production-build") return EMPTY;
    throw error;
  }
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" ? v : null);

export const getSite = cache(async (): Promise<SiteData> => {
  const preview = (await draftMode()).isEnabled;
  const { singles, lists, media } = await raw(preview);
  const placeholders = showPlaceholders();

  const pic = (id: unknown): ResolvedMedia | null => {
    const m = typeof id === "string" && id ? media[id] : undefined;
    return m ? resolveMedia(m, preview, m.posterId ? media[m.posterId] : undefined) : null;
  };
  const single = (id: string) => ({ ...DEFAULT_CONTENT[id], ...singles[`websiteContent/${id}`] }) as Doc;
  const rows = (name: string): Row[] => {
    const live = lists[name] ?? [];
    if (live.length || !placeholders) return live;
    return (SAMPLE_COLLECTIONS[name] ?? []).map((r) => ({ ...r, sample: true }));
  };

  const amenityRows = rows("amenities").filter((a) => a.confirmed === true || a.sample || preview);
  const amenityById = new Map(amenityRows.filter((a) => !a.sample).map((a) => [a.id, a]));
  const hero = single("hero");
  const story = single("story");
  const lifestyle = single("lifestyle");
  const footer = single("footer");
  const heading = (id: string) => ({ heading: str(single(id).heading), intro: str(single(id).intro) });
  const contact = { ...DEFAULT_SETTINGS.contact, ...singles["settings/contact"] } as unknown as ContactView;
  const booking = { ...DEFAULT_SETTINGS.booking, ...singles["settings/booking"] } as { weekendDays: string[]; maxNights: number; maxAdvanceDays: number };

  const layout = (single("layout").sections as { key: SectionKey; visible: boolean }[]) ?? [];
  const seen = new Set<SectionKey>();
  const sections = layout.filter((s) => SECTION_KEYS.includes(s.key) && !seen.has(s.key) && seen.add(s.key) && s.visible).map((s) => s.key);
  const today = todayAtProperty();

  return {
    preview, placeholders, sections,
    announcement: single("announcement") as SiteData["announcement"],
    hero: {
      location: str(hero.location), heading: str(hero.heading), intro: str(hero.intro),
      primaryLabel: str(hero.primaryLabel), secondaryLabel: str(hero.secondaryLabel),
      slides: ((hero.slides as Doc[]) ?? []).map((s, i) => ({
        id: str(s.id) || `slide-${i}`, caption: str(s.caption), desktop: pic(s.imageId), mobile: pic(s.mobileImageId), video: pic(s.videoId),
      })),
    },
    story: { heading: str(story.heading), body: str(story.body), portrait: pic(story.portraitId), landscape: pic(story.landscapeId), marquee: (story.marquee as string[]) ?? [] },
    lifestyle: {
      heading: str(lifestyle.heading), intro: str(lifestyle.intro), expandImage: pic(lifestyle.expandImageId),
      expandVideo: pic(lifestyle.expandVideoId), expandLine: str(lifestyle.expandLine),
    },
    headings: {
      rooms: heading("rooms"), amenities: heading("amenities"), explore: heading("explore"), gallery: heading("gallery"),
      reviews: heading("reviews"), booking: heading("booking"), location: heading("location"),
    },
    confirmationNote: str(single("booking").confirmationNote),
    footer: { line: str(footer.line), logo: pic(footer.logoId), favicon: pic(footer.faviconId) },
    policies: Object.fromEntries(
      ["privacy-policy", "terms-and-conditions", "cancellation-policy", "house-rules"].map((id) => {
        const p = single(id);
        return [id, { title: str(p.title), body: str(p.body), ownerApproved: p.ownerApproved === true }];
      }),
    ),
    seo: Object.fromEntries(
      Object.entries(DEFAULT_SEO).map(([id, d]) => {
        const s = { ...d, ...singles[`seoSettings/${id}`] };
        return [id, { title: str(s.title), description: str(s.description), image: pic(s.imageId) }];
      }),
    ),
    contact,
    booking: { weekendDays: booking.weekendDays.map(Number), maxNights: booking.maxNights, maxAdvanceDays: booking.maxAdvanceDays },
    rooms: rows("rooms").filter((r) => r.hidden !== true).map((r) => ({
      id: r.id, slug: str(r.slug), name: str(r.name), shortDescription: str(r.shortDescription), description: str(r.description),
      bedSetup: str(r.bedSetup), floorArea: num(r.floorArea), capacity: num(r.capacity) ?? 1, maxAdults: num(r.maxAdults),
      units: ((r.unitLabels as string[]) ?? []).length || 1,
      gallery: ((r.galleryIds as string[]) ?? []).map(pic).filter((m): m is ResolvedMedia => m !== null),
      amenities: ((r.amenityIds as string[]) ?? []).flatMap((id) => {
        const a = amenityById.get(id);
        return a ? [{ label: str(a.label), icon: str(a.icon) }] : [];
      }),
      baseRate: num(r.baseRate), weekendRate: num(r.weekendRate), minNights: num(r.minNights) ?? 1,
      seasons: (r.seasons as SeasonalRate[]) ?? [], featured: r.featured === true, sample: r.sample === true,
    })),
    amenities: amenityRows.map((a) => ({ id: a.id, label: str(a.label), icon: str(a.icon), scope: a.scope === "room" ? "room" : "shared", note: str(a.note), sample: a.sample === true })),
    experiences: ((lists.experiences?.length ? lists.experiences : SAMPLE_COLLECTIONS.experiences!) as Row[]).map((e) => ({
      id: e.id, title: str(e.title), moment: str(e.moment), kind: e.kind === "reason" ? "reason" : "day", body: str(e.body), image: pic(e.imageId),
    })),
    destinations: rows("destinations").filter((d) => d.verified === true || d.sample || preview).map((d) => ({
      id: d.id, name: str(d.name), intro: str(d.intro), image: pic(d.imageId), mapsUrl: str(d.mapsUrl),
      travelNote: d.travelVerified === true ? str(d.travelNote) : "", sample: d.sample === true,
    })),
    gallery: rows("gallery").filter((g) => g.sample || pic(g.imageId)).map((g) => ({ id: g.id, caption: str(g.caption), category: str(g.category), image: pic(g.imageId) })),
    reviews: rows("testimonials").sort((a, b) => Number(b.featured === true) - Number(a.featured === true)).map((r) => ({
      id: r.id, guestName: str(r.guestName), stayDate: str(r.stayDate), text: str(r.text), rating: num(r.rating) ?? 0,
      source: str(r.source), portrait: r.portraitPermission === true ? pic(r.portraitId) : null, sample: r.sample === true,
    })),
    offers: (lists.offers ?? [])
      .filter((o) => o.active === true && o.showBanner === true && (!o.validTo || str(o.validTo) >= today))
      .map((o) => ({ id: o.id, title: str(o.title), description: str(o.description), image: pic(o.bannerImageId) })),
  };
});

/** For generateStaticParams, which runs without a request and so cannot read draft mode. */
export async function publishedRoomSlugs(): Promise<string[]> {
  const { lists } = await raw(false);
  return (lists.rooms ?? []).filter((r) => r.hidden !== true).map((r) => str(r.slug)).filter(Boolean);
}
