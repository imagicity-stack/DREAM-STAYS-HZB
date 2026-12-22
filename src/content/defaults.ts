import { SECTION_KEYS } from "./collections";

type Doc = Record<string, unknown>;

/** Shown until a published Firebase record replaces it. `npm run seed` loads the same text as drafts. */
export const DEFAULT_CONTENT: Record<string, Doc> = {
  layout: { sections: SECTION_KEYS.map((key) => ({ id: key, key, visible: true })) },
  announcement: { enabled: false, text: "", linkLabel: "", linkUrl: "" },
  hero: {
    location: "Hazaribagh, Jharkhand",
    heading: "Somewhere\nBetween Dreams\n& *Home.*",
    intro: "Discover a quieter side of Hazaribagh. A thoughtfully designed homestay where comfort, nature and meaningful moments come together.",
    primaryLabel: "Explore Your Stay",
    secondaryLabel: "Book Now",
    slides: [
      { id: "s1", imageId: null, mobileImageId: null, videoId: null, caption: "Arrival" },
      { id: "s2", imageId: null, mobileImageId: null, videoId: null, caption: "The home" },
      { id: "s3", imageId: null, mobileImageId: null, videoId: null, caption: "Evening light" },
    ],
  },
  story: {
    heading: "Some places are more than *just a stay.*",
    body: "Nestled in the heart of Hazaribagh, Dream Stays is an invitation to slow down, reconnect and experience the simple pleasure of feeling at home, even when you’re away.",
    portraitId: null, landscapeId: null,
    marquee: ["Slow mornings", "Family weekends", "Long lunches", "Quiet work", "Early nights", "Hazaribagh air"],
  },
  rooms: { heading: "Find Your\nFavourite *Corner.*", intro: "Private accommodation for families, friends and people who simply want a good night’s sleep." },
  amenities: { heading: "Everything You Need.\nAnd *a Little More.*", intro: "" },
  lifestyle: {
    heading: "Wake Up to a\nDifferent Kind\nof *Morning.*",
    intro: "A holiday home sets its own clock. Here is how a day can go when nobody is hurrying you.",
    expandImageId: null, expandVideoId: null, expandLine: "Stay for the weekend. Leave when it feels right.",
  },
  explore: { heading: "Beyond\n*Your Stay.*", intro: "Water, hills, forest and temples. Pick one for the morning and keep the afternoon free." },
  gallery: { heading: "Little Moments.\n*Lasting Memories.*", intro: "" },
  reviews: { heading: "Stories From\n*Our Guests.*" },
  booking: {
    heading: "Your Escape\n*Begins Here.*",
    intro: "Choose your dates first. You only share your details once you have seen what is free.",
    confirmationNote: "This is an enquiry, not a booking. The property will contact you to confirm your reservation.",
  },
  location: { heading: "Come *Find Us.*", intro: "" },
  footer: { line: "See you in Hazaribagh.", logoId: null, faviconId: null },
  "privacy-policy": {
    title: "Privacy Policy", ownerApproved: false,
    body: "## What we collect\n\nWhen you send an enquiry, we store your name, phone number, email address, travel dates, party size and any requests you write.\n\n## Why we use it\n\nWe use these details to answer your enquiry, manage your stay and keep the records the property needs.\n\n## Who can see it\n\nOnly authorised Dream Stays staff can open guest records. Our hosting, database and email providers process the data for us.\n\n## Your choices\n\nContact the property to see, correct or delete your details. Some booking and payment records may need to be kept by law.",
  },
  "terms-and-conditions": {
    title: "Terms and Conditions", ownerApproved: false,
    body: "## Enquiries and reservations\n\nSending an enquiry does not reserve a room. A reservation exists only after the property confirms it.\n\n## Rates\n\nAny estimate on this site is based on current rates for your dates. The property confirms the final amount.\n\n## During your stay\n\nPlease follow the house rules and treat the home with care.",
  },
  "cancellation-policy": {
    title: "Cancellation Policy", ownerApproved: false,
    body: "The owner is finalising the cancellation terms. Please ask the property for the current terms before you confirm a stay.",
  },
  "house-rules": {
    title: "House Rules", ownerApproved: false,
    body: "The owner is finalising the house rules. Please ask the property if you have a question about visitors, pets, smoking or quiet hours.",
  },
};

export const DEFAULT_SEO: Record<string, Doc> = {
  home: { title: "Dream Stays Hazaribagh | A Homestay in Jharkhand", description: "Dream Stays is a homestay in Hazaribagh, Jharkhand, for family stays, weekend breaks and quiet time away. See the rooms and enquire about your dates.", imageId: null },
  "our-story": { title: "Our Story | Dream Stays Hazaribagh", description: "The idea behind Dream Stays, a homestay in the heart of Hazaribagh made for slowing down and feeling at home.", imageId: null },
  stay: { title: "Rooms and Private Accommodation | Dream Stays Hazaribagh", description: "Compare rooms at Dream Stays, a holiday home in Hazaribagh. Check capacity, beds and availability, then send an enquiry.", imageId: null },
  experiences: { title: "Things to Do in Hazaribagh | Dream Stays", description: "Slow mornings at the homestay and places to see around Hazaribagh, from the lake and Canary Hill to forest and temples.", imageId: null },
  gallery: { title: "Gallery | Dream Stays Hazaribagh", description: "Photographs of the rooms, the home and the surroundings at Dream Stays in Hazaribagh.", imageId: null },
  contact: { title: "Location and Contact | Dream Stays Hazaribagh", description: "Find Dream Stays in Hazaribagh, Jharkhand. Get directions, contact the property or ask about a stay.", imageId: null },
};

export const DEFAULT_SETTINGS: Record<string, Doc> = {
  contact: {
    phone: "", whatsapp: "", email: "", instagram: "", facebook: "", address: "", mapEmbedUrl: "", directionsUrl: "",
    latitude: null, longitude: null, checkIn: "", checkOut: "",
  },
  booking: { weekendDays: ["5", "6"], maxNights: 30, maxAdvanceDays: 365 },
  operations: { taxPercent: null, alertEmails: [] },
};

const maps = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

/**
 * Starting records. They appear on local and preview sites with a visible
 * "sample" label and never on the production domain.
 */
export const SAMPLE_COLLECTIONS: Record<string, (Doc & { id: string })[]> = {
  rooms: [
    { id: "sample-garden", name: "Sample Room One", slug: "sample-room-one", shortDescription: "This space is ready for your first room. Its name, photographs and details come from the owner.", bedSetup: "To be confirmed", capacity: 2 },
    { id: "sample-family", name: "Sample Room Two", slug: "sample-room-two", shortDescription: "Use this one for a larger family room, or remove it if you only have one kind of room.", bedSetup: "To be confirmed", capacity: 4 },
    { id: "sample-corner", name: "Sample Room Three", slug: "sample-room-three", shortDescription: "Every listing holds a gallery, beds, floor area, capacity, amenities and a nightly rate.", bedSetup: "To be confirmed", capacity: 2 },
  ].map((r) => ({
    ...r, description: "", galleryIds: [], featured: true, hidden: false, floorArea: null, maxAdults: null,
    unitLabels: ["1"], amenityIds: [], baseRate: null, weekendRate: null, minNights: 1, seasons: [],
  })),
  amenities: ([
    ["Wi-Fi", "wifi", "shared"], ["Comfortable bedrooms", "bed", "room"], ["Air conditioning", "snowflake", "room"],
    ["Smart TV", "tv", "room"], ["Private parking", "car", "shared"], ["Kitchen facilities", "utensils", "shared"],
    ["Housekeeping", "sparkles", "shared"], ["Backup power", "zap", "shared"], ["Outdoor seating", "trees", "shared"],
    ["Hot water", "droplets", "room"], ["Workspace", "laptop", "room"],
  ] as const).map(([label, icon, scope]) => ({ id: icon, label, icon, scope, note: "", confirmed: false })),
  experiences: ([
    ["slow-mornings", "Slow mornings", "Morning", "day", "No alarm, no checkout queue. Open the curtains when you are ready and let the first hour belong to you."],
    ["coffee-and-conversation", "Coffee and conversation", "Late morning", "day", "A second cup, a long table and the kind of talk that never fits into a weekday."],
    ["family-time", "Family time", "Afternoon", "day", "Cards on the floor, lunch that runs late, grandparents and children in the same room for once."],
    ["peaceful-evenings", "Peaceful evenings", "Evening", "day", "The light goes soft, the town gets quieter, and dinner is the only plan left."],
    ["weekend-escapes", "Weekend escapes", "", "reason", "Two nights away from the usual can feel much longer than they are."],
    ["workations", "Workations", "", "reason", "Bring the laptop. Finish by five. Walk somewhere green before dark."],
    ["solitary-moments", "Time alone", "", "reason", "A book, a window and nobody asking what comes next."],
    ["local-outings", "Local outings", "", "reason", "Lake, hill, forest or temple. Go early and come home for lunch."],
  ] as const).map(([id, title, moment, kind, body]) => ({ id, title, moment, kind, body, imageId: null })),
  destinations: ([
    ["hazaribagh-lake", "Hazaribagh Lake", "A chain of lakes in the town itself, with paths along the water. Good for an unhurried walk.", "Hazaribagh Lake, Jharkhand"],
    ["canary-hill", "Canary Hill", "A wooded hill on the edge of town with a watchtower and a wide view.", "Canary Hill, Hazaribagh"],
    ["wildlife-sanctuary", "Hazaribagh Wildlife Sanctuary", "Sal forest and low hills outside the town. Check entry timings before you go.", "Hazaribagh Wildlife Sanctuary"],
    ["konar-dam", "Konar Dam", "A broad reservoir on the Konar river, with open water and long views.", "Konar Dam, Jharkhand"],
    ["surajkund", "Surajkund Hot Springs", "Natural hot springs with a temple close by.", "Surajkund Hot Spring, Barkatha, Hazaribagh"],
    ["rajrappa", "Rajrappa Temple", "The Chhinnamasta temple, where the Bhairavi meets the Damodar.", "Rajrappa Chhinnamasta Temple"],
    ["cafes-and-culture", "Cafés and local culture", "Ask us for the places we would take our own family.", "Cafes in Hazaribagh"],
  ] as const).map(([id, name, intro, q]) => ({ id, name, intro, imageId: null, mapsUrl: maps(q), verified: false, travelNote: "", travelVerified: false })),
  gallery: ([
    ["Morning light", "The home"], ["A made bed", "Rooms"], ["The front of the house", "Outdoors"], ["Tea for two", "The home"],
    ["A corner to read in", "Rooms"], ["Trees nearby", "Outdoors"], ["Dinner together", "The home"], ["On the way to the lake", "Around town"], ["Late evening", "Outdoors"],
  ] as const).map(([caption, category], i) => ({ id: `g${i + 1}`, caption, category, imageId: null })),
  testimonials: [
    { id: "example-1", guestName: "Development example", stayDate: "Not a real stay", text: "This is sample text so the layout can be checked. It is not a guest review and it cannot appear on the live site.", rating: 5, source: "Example", portraitId: null, portraitPermission: false, featured: false },
    { id: "example-2", guestName: "Second example", stayDate: "Not a real stay", text: "Real reviews appear here after staff verify the stay and approve the words.", rating: 5, source: "Example", portraitId: null, portraitPermission: false, featured: false },
  ],
  offers: [],
};
