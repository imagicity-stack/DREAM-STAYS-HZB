import type { ResolvedMedia } from "./types";
import type { SectionKey } from "@/content/collections";
import type { SeasonalRate } from "./pricing";

type Media = ResolvedMedia | null;

export interface RoomView {
  id: string; slug: string; name: string; shortDescription: string; description: string;
  bedSetup: string; floorArea: number | null; capacity: number; maxAdults: number | null; units: number;
  gallery: ResolvedMedia[]; amenities: { label: string; icon: string }[];
  baseRate: number | null; weekendRate: number | null; minNights: number; seasons: SeasonalRate[];
  featured: boolean; sample: boolean;
}
export interface AmenityView { id: string; label: string; icon: string; scope: "shared" | "room"; note: string; sample: boolean }
export interface ExperienceView { id: string; title: string; moment: string; kind: "day" | "reason"; body: string; image: Media }
export interface DestinationView { id: string; name: string; intro: string; image: Media; mapsUrl: string; travelNote: string; sample: boolean }
export interface GalleryView { id: string; caption: string; category: string; image: Media }
export interface ReviewView { id: string; guestName: string; stayDate: string; text: string; rating: number; source: string; portrait: Media; sample: boolean }
export interface OfferView { id: string; title: string; description: string; image: Media }
export interface HeroSlide { id: string; caption: string; desktop: Media; mobile: Media; video: Media }

export interface ContactView {
  phone: string; whatsapp: string; email: string; instagram: string; facebook: string; address: string;
  mapEmbedUrl: string; directionsUrl: string; latitude: number | null; longitude: number | null; checkIn: string; checkOut: string;
}

export interface SiteData {
  preview: boolean;
  placeholders: boolean;
  sections: SectionKey[];
  announcement: { enabled: boolean; text: string; linkLabel: string; linkUrl: string };
  hero: { location: string; heading: string; intro: string; primaryLabel: string; secondaryLabel: string; slides: HeroSlide[] };
  story: { heading: string; body: string; portrait: Media; landscape: Media; marquee: string[] };
  lifestyle: { heading: string; intro: string; expandImage: Media; expandVideo: Media; expandLine: string };
  headings: Record<"rooms" | "amenities" | "explore" | "gallery" | "reviews" | "booking" | "location", { heading: string; intro: string }>;
  confirmationNote: string;
  footer: { line: string; logo: Media; favicon: Media };
  policies: Record<string, { title: string; body: string; ownerApproved: boolean }>;
  seo: Record<string, { title: string; description: string; image: Media }>;
  contact: ContactView;
  booking: { weekendDays: number[]; maxNights: number; maxAdvanceDays: number };
  rooms: RoomView[];
  amenities: AmenityView[];
  experiences: ExperienceView[];
  destinations: DestinationView[];
  gallery: GalleryView[];
  reviews: ReviewView[];
  offers: OfferView[];
}
