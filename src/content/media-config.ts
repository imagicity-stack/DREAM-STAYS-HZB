/**
 * The one place for media slots. A published Firebase record always wins. If
 * there is none, `fallback` (a file you add under /public) is used. If that is
 * empty too, the slot draws a neutral texture at the same ratio, so the layout
 * never shifts.
 */
export type SlotName =
  | "heroDesktop" | "heroMobile" | "exterior" | "room" | "editorial"
  | "lifestyle" | "banner" | "portrait" | "destination" | "galleryA" | "galleryB" | "galleryC";

export interface MediaSlot {
  label: string;
  ratio: number;
  ratioLabel: string;
  /** Path under /public, for example "/images/hero/arrival.webp". */
  fallback: string | null;
  focal: [number, number];
  sizes: string;
}

export const MEDIA_SLOTS: Record<SlotName, MediaSlot> = {
  heroDesktop: { label: "Hero photograph", ratio: 16 / 9, ratioLabel: "16:9", fallback: null, focal: [50, 55], sizes: "100vw" },
  heroMobile: { label: "Hero photograph", ratio: 9 / 16, ratioLabel: "9:16", fallback: null, focal: [50, 50], sizes: "100vw" },
  exterior: { label: "Exterior", ratio: 16 / 9, ratioLabel: "16:9", fallback: null, focal: [50, 50], sizes: "(min-width: 1024px) 45vw, 92vw" },
  room: { label: "Room", ratio: 4 / 3, ratioLabel: "4:3", fallback: null, focal: [50, 50], sizes: "(min-width: 1024px) 50vw, 92vw" },
  editorial: { label: "Story portrait", ratio: 3 / 4, ratioLabel: "3:4", fallback: null, focal: [50, 45], sizes: "(min-width: 1024px) 30vw, 60vw" },
  lifestyle: { label: "Lifestyle", ratio: 4 / 5, ratioLabel: "4:5", fallback: null, focal: [50, 45], sizes: "(min-width: 1024px) 35vw, 92vw" },
  banner: { label: "Banner", ratio: 21 / 9, ratioLabel: "21:9", fallback: null, focal: [50, 50], sizes: "100vw" },
  portrait: { label: "Guest", ratio: 1, ratioLabel: "1:1", fallback: null, focal: [50, 35], sizes: "80px" },
  destination: { label: "Destination", ratio: 4 / 5, ratioLabel: "4:5", fallback: null, focal: [50, 50], sizes: "(min-width: 1024px) 38vw, 92vw" },
  galleryA: { label: "Gallery", ratio: 4 / 5, ratioLabel: "4:5", fallback: null, focal: [50, 50], sizes: "(min-width: 1024px) 33vw, 50vw" },
  galleryB: { label: "Gallery", ratio: 3 / 2, ratioLabel: "3:2", fallback: null, focal: [50, 50], sizes: "(min-width: 1024px) 33vw, 50vw" },
  galleryC: { label: "Gallery", ratio: 1, ratioLabel: "1:1", fallback: null, focal: [50, 50], sizes: "(min-width: 1024px) 33vw, 50vw" },
};
