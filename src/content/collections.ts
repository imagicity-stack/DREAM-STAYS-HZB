import type { Capability, Level } from "@/lib/permissions";
import type { Field } from "./fields";

export interface CollectionDef {
  name: string;
  label: string;
  singular: string;
  description: string;
  capability: Capability;
  level?: Exclude<Level, "none">;
  titleField: string;
  fields: Field[];
  /** Public site path used by the preview link. */
  previewPath: (data: Record<string, unknown>) => string;
  /** Collections that never leave the server. */
  private?: boolean;
}

export interface SingletonDef {
  collection: "websiteContent" | "seoSettings" | "settings";
  id: string;
  label: string;
  description: string;
  capability: Capability;
  level?: Exclude<Level, "none">;
  fields: Field[];
  previewPath: string;
}

const AMENITY_ICONS = [
  ["wifi", "Wi-Fi"], ["bed", "Bed"], ["snowflake", "Air conditioning"], ["tv", "Television"], ["car", "Parking"],
  ["utensils", "Kitchen"], ["sparkles", "Housekeeping"], ["zap", "Backup power"], ["trees", "Outdoor seating"],
  ["droplets", "Hot water"], ["laptop", "Workspace"], ["shield", "Security"], ["bath", "Bathroom"], ["coffee", "Tea and coffee"], ["dices", "Indoor games"], ["flame", "Barbecue"],
].map(([value, label]) => ({ value: value!, label: label! }));

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((label, i) => ({
  value: String(i),
  label,
}));

const discountFields: Field[] = [
  { name: "title", label: "Title", type: "text", required: true, max: 120 },
  { name: "description", label: "Description", type: "textarea", max: 600 },
  {
    name: "discountType", label: "Discount type", type: "select", required: true, half: true,
    options: [{ value: "percent", label: "Percentage off" }, { value: "flat", label: "Fixed amount off" }],
  },
  { name: "value", label: "Value", type: "number", required: true, min: 1, half: true, help: "Percent or whole rupees" },
  { name: "maxDiscount", label: "Maximum discount", type: "money", half: true },
  { name: "minSubtotal", label: "Minimum stay value", type: "money", half: true },
  { name: "validFrom", label: "Arrivals from", type: "date", half: true },
  { name: "validTo", label: "Arrivals until", type: "date", half: true },
  { name: "minNights", label: "Minimum nights", type: "number", half: true },
  { name: "minAdvanceDays", label: "Days booked ahead", type: "number", half: true },
  { name: "usageLimit", label: "Usage limit", type: "number", half: true, help: "Counted when a stay is confirmed" },
  { name: "weekendOnly", label: "Weekend nights only", type: "toggle", half: true },
  { name: "roomIds", label: "Eligible rooms", type: "refs", source: "rooms", help: "Leave empty for every room" },
  { name: "active", label: "Active", type: "toggle" },
];

export const COLLECTIONS: Record<string, CollectionDef> = {
  rooms: {
    name: "rooms", label: "Rooms", singular: "Room", capability: "rooms", titleField: "name",
    description: "Listings, rates and closures. A room must be published before staff can book it.",
    previewPath: (d) => `/stay/${d.slug || ""}`,
    fields: [
      { name: "name", label: "Room name", type: "text", required: true, max: 80, half: true, group: "Listing" },
      { name: "slug", label: "Web address", type: "slug", required: true, half: true, group: "Listing" },
      { name: "shortDescription", label: "Short description", type: "textarea", required: true, max: 280, group: "Listing" },
      { name: "description", label: "Full description", type: "textarea", max: 4000, group: "Listing" },
      { name: "galleryIds", label: "Gallery", type: "mediaList", mediaKind: "image", group: "Listing", help: "The first photo leads. 4:3 works best." },
      { name: "featured", label: "Feature on the homepage", type: "toggle", half: true, group: "Listing" },
      { name: "hidden", label: "Hide from guests", type: "toggle", half: true, group: "Listing", help: "Staff can still book it" },
      { name: "bedSetup", label: "Bed setup", type: "text", required: true, half: true, group: "Details" },
      { name: "floorArea", label: "Floor area (sq ft)", type: "number", half: true, group: "Details" },
      { name: "capacity", label: "Guests per room", type: "number", required: true, min: 1, max: 20, half: true, group: "Details" },
      { name: "maxAdults", label: "Adults per room", type: "number", min: 1, max: 20, half: true, group: "Details" },
      { name: "unitLabels", label: "Physical rooms", type: "tags", required: true, group: "Details", help: "One entry for each physical room in this listing, such as 101 and 102" },
      { name: "amenityIds", label: "Room amenities", type: "refs", source: "amenities", group: "Details" },
      { name: "baseRate", label: "Base nightly rate", type: "money", half: true, group: "Pricing", help: "Leave empty to show rate on request" },
      { name: "weekendRate", label: "Weekend nightly rate", type: "money", half: true, group: "Pricing" },
      { name: "minNights", label: "Minimum nights", type: "number", min: 1, max: 60, half: true, group: "Pricing" },
      {
        name: "seasons", label: "Seasonal rates", type: "list", itemLabel: "Season", group: "Pricing",
        help: "A season beats the weekend and base rate. If two overlap, the shorter one applies.",
        fields: [
          { name: "name", label: "Season name", type: "text", required: true, half: true },
          { name: "minNights", label: "Minimum nights", type: "number", min: 1, max: 60, half: true },
          { name: "from", label: "First night", type: "date", required: true, half: true },
          { name: "to", label: "Last night", type: "date", required: true, half: true },
          { name: "rate", label: "Nightly rate", type: "money", required: true, min: 1, half: true },
          { name: "weekendRate", label: "Weekend nightly rate", type: "money", half: true },
        ],
      },
    ],
  },
  amenities: {
    name: "amenities", label: "Amenities", singular: "Amenity", capability: "content", titleField: "label",
    description: "Only amenities the owner has confirmed appear on the site.",
    previewPath: () => "/#amenities",
    fields: [
      { name: "label", label: "Label", type: "text", required: true, max: 60, half: true },
      { name: "icon", label: "Icon", type: "select", options: AMENITY_ICONS, required: true, half: true },
      {
        name: "scope", label: "Where it applies", type: "select", required: true,
        options: [{ value: "shared", label: "Shared across the home" }, { value: "room", label: "Inside rooms" }],
      },
      { name: "note", label: "Short note", type: "text", max: 120 },
      { name: "confirmed", label: "Confirmed by the owner", type: "toggle" },
    ],
  },
  experiences: {
    name: "experiences", label: "Experiences", singular: "Experience", capability: "content", titleField: "title",
    description: "The day-long story, from slow mornings to quiet evenings.",
    previewPath: () => "/experiences",
    fields: [
      { name: "title", label: "Title", type: "text", required: true, max: 100 },
      { name: "moment", label: "Time of day", type: "text", max: 40, half: true, help: "Such as Morning or Evening" },
      {
        name: "kind", label: "Placement", type: "select", required: true, half: true,
        options: [{ value: "day", label: "Day story" }, { value: "reason", label: "Reason to visit" }],
      },
      { name: "body", label: "Text", type: "textarea", required: true, max: 800 },
      { name: "imageId", label: "Photo", type: "media", mediaKind: "image", help: "4:5 works best" },
    ],
  },
  destinations: {
    name: "destinations", label: "Destinations", singular: "Destination", capability: "content", titleField: "name",
    description: "Places near Hazaribagh. Verify details before publishing.",
    previewPath: () => "/experiences#explore",
    fields: [
      { name: "name", label: "Name", type: "text", required: true, max: 100 },
      { name: "intro", label: "Short introduction", type: "textarea", required: true, max: 500 },
      { name: "imageId", label: "Photo", type: "media", mediaKind: "image" },
      { name: "mapsUrl", label: "Google Maps link", type: "url", required: true },
      { name: "verified", label: "Details verified", type: "toggle", help: "Needed before this can be published" },
      { name: "travelNote", label: "Distance or travel time", type: "text", max: 80, half: true },
      { name: "travelVerified", label: "Route checked from the property", type: "toggle", half: true, help: "Travel notes stay hidden until this is on" },
    ],
  },
  gallery: {
    name: "gallery", label: "Gallery", singular: "Gallery photo", capability: "content", titleField: "caption",
    description: "Photos in the public gallery and lightbox.",
    previewPath: () => "/gallery",
    fields: [
      { name: "imageId", label: "Photo", type: "media", mediaKind: "image", required: true },
      { name: "caption", label: "Caption", type: "text", required: true, max: 160 },
      { name: "category", label: "Category", type: "text", max: 40, help: "Such as Rooms, Outdoors or Around town" },
    ],
  },
  testimonials: {
    name: "testimonials", label: "Reviews", singular: "Review", capability: "content", titleField: "guestName",
    description: "A review reaches the site only after its stay is verified and it is approved.",
    previewPath: () => "/#reviews",
    fields: [
      { name: "guestName", label: "Guest name", type: "text", required: true, max: 80, half: true },
      { name: "stayDate", label: "Month of stay", type: "text", required: true, max: 40, half: true, help: "Such as March 2026" },
      { name: "text", label: "Review", type: "textarea", required: true, max: 1500 },
      { name: "rating", label: "Rating out of 5", type: "number", required: true, min: 1, max: 5, half: true },
      { name: "source", label: "Source", type: "text", required: true, max: 40, half: true },
      { name: "portraitId", label: "Portrait", type: "media", mediaKind: "image" },
      { name: "portraitPermission", label: "Guest agreed to the photo", type: "toggle", half: true },
      { name: "featured", label: "Feature first", type: "toggle", half: true },
    ],
  },
  offers: {
    name: "offers", label: "Offers", singular: "Offer", capability: "promotions", titleField: "title",
    description: "Automatic discounts. The best matching offer applies, and only one at a time.",
    previewPath: () => "/#booking",
    fields: [
      {
        name: "kind", label: "Kind", type: "select", required: true,
        options: [
          { value: "weekend_package", label: "Weekend package" }, { value: "seasonal", label: "Seasonal deal" },
          { value: "long_stay", label: "Long stay" }, { value: "early_bird", label: "Early bird" },
          { value: "limited", label: "Limited offer" },
        ],
      },
      ...discountFields,
      { name: "showBanner", label: "Show as a banner on the homepage", type: "toggle" },
      { name: "bannerImageId", label: "Banner photo", type: "media", mediaKind: "image", help: "21:9 works best" },
    ],
  },
  coupons: {
    name: "coupons", label: "Coupons", singular: "Coupon", capability: "promotions", titleField: "code", private: true,
    description: "Codes a guest types into the enquiry form.",
    previewPath: () => "/#booking",
    fields: [{ name: "code", label: "Code", type: "text", required: true, max: 30, help: "Letters and numbers. Not case sensitive." }, ...discountFields],
  },
};

const heading: Field = { name: "heading", label: "Heading", type: "textarea", required: true, max: 200, help: "Start a new line to break it. Put *stars* around words for italics." };
const intro: Field = { name: "intro", label: "Introduction", type: "textarea", max: 800 };

export const SECTION_KEYS = ["story", "rooms", "amenities", "lifestyle", "explore", "gallery", "reviews", "booking", "location"] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export const SECTION_LABELS: Record<SectionKey, string> = {
  story: "Our Story", rooms: "Accommodation", amenities: "Amenities", lifestyle: "Lifestyle", explore: "Explore Hazaribagh",
  gallery: "Gallery", reviews: "Guest reviews", booking: "Booking enquiry", location: "Location",
};

const site = (id: string, label: string, description: string, previewPath: string, fields: Field[]): SingletonDef => ({
  collection: "websiteContent", id, label, description, previewPath, fields, capability: "content",
});
const policy = (id: string, label: string) =>
  site(id, label, "Owner review is needed before launch.", `/policies/${id}`, [
    { name: "title", label: "Title", type: "text", required: true },
    { name: "body", label: "Text", type: "textarea", required: true, help: "Leave an empty line between paragraphs. Start a line with ## for a heading." },
    { name: "ownerApproved", label: "Approved by the owner", type: "toggle", help: "Until this is on, the page says it is awaiting review and stays out of search" },
  ]);

const seo = (id: string, label: string, previewPath: string): SingletonDef => ({
  collection: "seoSettings", id, label, description: "Search title, description and social image.", capability: "content", previewPath,
  fields: [
    { name: "title", label: "Page title", type: "text", required: true, max: 70 },
    { name: "description", label: "Description", type: "textarea", required: true, max: 170 },
    { name: "imageId", label: "Social image", type: "media", mediaKind: "image" },
  ],
});

export const SINGLETONS: SingletonDef[] = [
  site("layout", "Section order and visibility", "Choose which homepage sections appear, and in what order.", "/", [
    {
      name: "sections", label: "Sections", type: "list", itemLabel: "Section",
      fields: [
        { name: "key", label: "Section", type: "select", required: true, half: true, options: SECTION_KEYS.map((k) => ({ value: k, label: SECTION_LABELS[k] })) },
        { name: "visible", label: "Visible", type: "toggle", half: true },
      ],
    },
  ]),
  site("announcement", "Announcement bar", "A single line above the header.", "/", [
    { name: "enabled", label: "Show the bar", type: "toggle" },
    { name: "text", label: "Text", type: "text", max: 160 },
    { name: "linkLabel", label: "Link label", type: "text", max: 40, half: true },
    { name: "linkUrl", label: "Link", type: "url", half: true },
  ]),
  site("hero", "Hero", "The opening frame.", "/", [
    { name: "location", label: "Location label", type: "text", max: 60 },
    heading,
    intro,
    { name: "primaryLabel", label: "First button", type: "text", max: 40, half: true },
    { name: "secondaryLabel", label: "Second button", type: "text", max: 40, half: true },
    {
      name: "slides", label: "Slides", type: "list", itemLabel: "Slide", max: 6,
      fields: [
        { name: "imageId", label: "Desktop photo (16:9)", type: "media", mediaKind: "image" },
        { name: "mobileImageId", label: "Mobile photo (9:16)", type: "media", mediaKind: "image" },
        { name: "videoId", label: "Muted video", type: "media", mediaKind: "video", help: "The photo stays as the fallback" },
        { name: "caption", label: "Caption", type: "text", max: 80 },
      ],
    },
  ]),
  site("story", "Our Story", "The brand story and its two photos.", "/our-story", [
    heading, { ...intro, name: "body", label: "Story", max: 3000 },
    { name: "portraitId", label: "Portrait photo (3:4)", type: "media", mediaKind: "image" },
    { name: "landscapeId", label: "Landscape photo (16:9)", type: "media", mediaKind: "image" },
    { name: "marquee", label: "Moving line of words", type: "tags" },
  ]),
  site("rooms", "Accommodation", "Heading above the rooms.", "/stay", [heading, intro]),
  site("amenities", "Amenities", "Heading above the amenities.", "/#amenities", [heading, intro]),
  site("lifestyle", "Lifestyle", "The day story and the photo that expands.", "/experiences", [
    heading, intro,
    { name: "expandImageId", label: "Expanding photo", type: "media", mediaKind: "image" },
    { name: "expandVideoId", label: "Expanding video", type: "media", mediaKind: "video" },
    { name: "expandLine", label: "Line over the full photo", type: "text", max: 120 },
  ]),
  site("explore", "Explore Hazaribagh", "Heading above the destinations.", "/experiences#explore", [heading, intro]),
  site("gallery", "Gallery", "Heading above the gallery.", "/gallery", [heading, intro]),
  site("reviews", "Guest reviews", "Heading above the reviews.", "/#reviews", [heading]),
  site("booking", "Booking enquiry", "Text around the enquiry form.", "/#booking", [
    heading, intro, { name: "confirmationNote", label: "Confirmation note", type: "textarea", required: true, max: 400 },
  ]),
  site("location", "Location", "Heading above the map.", "/contact", [heading, intro]),
  site("footer", "Footer", "Closing line and branding.", "/", [
    { name: "line", label: "Closing line", type: "text", max: 160 },
    { name: "logoId", label: "Logo", type: "media", mediaKind: "image", help: "Replaces the written wordmark in the header" },
    { name: "faviconId", label: "Favicon", type: "media", mediaKind: "image" },
  ]),
  policy("privacy-policy", "Privacy Policy"),
  policy("terms-and-conditions", "Terms and Conditions"),
  policy("cancellation-policy", "Cancellation Policy"),
  policy("house-rules", "House Rules"),
  seo("home", "Home", "/"),
  seo("our-story", "Our Story", "/our-story"),
  seo("stay", "Stay", "/stay"),
  seo("experiences", "Experiences", "/experiences"),
  seo("gallery", "Gallery", "/gallery"),
  seo("contact", "Location and contact", "/contact"),
  {
    collection: "settings", id: "contact", label: "Contact and location", capability: "settings", level: "limited", previewPath: "/contact",
    description: "Only owner-approved details. Any channel left empty is hidden on the site.",
    fields: [
      { name: "phone", label: "Phone", type: "tel", half: true, group: "Channels" },
      { name: "whatsapp", label: "WhatsApp number", type: "tel", half: true, group: "Channels" },
      { name: "email", label: "Email", type: "email", half: true, group: "Channels" },
      { name: "instagram", label: "Instagram link", type: "url", half: true, group: "Channels" },
      { name: "facebook", label: "Facebook link", type: "url", half: true, group: "Channels" },
      { name: "address", label: "Full address", type: "textarea", max: 400, group: "Location" },
      { name: "mapEmbedUrl", label: "Google Maps embed link", type: "url", group: "Location", help: "In Google Maps: Share, Embed a map, then copy the link inside src" },
      { name: "directionsUrl", label: "Directions link", type: "url", group: "Location" },
      { name: "latitude", label: "Latitude", type: "number", min: -90, max: 90, half: true, group: "Location" },
      { name: "longitude", label: "Longitude", type: "number", min: -180, max: 180, half: true, group: "Location" },
      { name: "checkIn", label: "Check-in time", type: "time", half: true, group: "Timings" },
      { name: "checkOut", label: "Check-out time", type: "time", half: true, group: "Timings" },
    ],
  },
  {
    collection: "settings", id: "booking", label: "Booking rules", capability: "settings", level: "limited", previewPath: "/#booking",
    description: "Used by the enquiry form, the calendar and every price.",
    fields: [
      { name: "weekendDays", label: "Weekend nights", type: "multiselect", options: WEEKDAYS },
      { name: "maxNights", label: "Longest stay (nights)", type: "number", required: true, min: 1, max: 60, half: true },
      { name: "maxAdvanceDays", label: "How far ahead guests can enquire (days)", type: "number", required: true, min: 1, max: 730, half: true },
    ],
  },
  {
    collection: "settings", id: "operations", label: "Tax and alerts", capability: "settings", level: "manage", previewPath: "/",
    description: "Private. Never shown on the site.",
    fields: [
      { name: "taxPercent", label: "Tax percentage", type: "number", max: 50, help: "Leave empty until your accountant confirms it" },
      { name: "alertEmails", label: "Staff alert emails", type: "tags", help: "New enquiries are sent here" },
    ],
  },
];

export const singletonDef = (collection: string, id: string): SingletonDef | undefined =>
  SINGLETONS.find((s) => s.collection === collection && s.id === id);

export const POLICY_IDS = ["privacy-policy", "terms-and-conditions", "cancellation-policy", "house-rules"] as const;
