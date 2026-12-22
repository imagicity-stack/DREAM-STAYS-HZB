export const MEDIA_FOLDERS = [
  "homepage/hero", "homepage/story", "homepage/banners", "rooms", "gallery", "experiences", "destinations", "testimonials", "branding", "videos",
] as const;

/** Rooms may also use their own folder, such as rooms/garden. */
export const isMediaFolder = (v: string): boolean =>
  (MEDIA_FOLDERS as readonly string[]).includes(v) || /^rooms\/[\w-]{1,100}$/.test(v);
