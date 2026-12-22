import type { Capability, Level } from "@/lib/permissions";

export interface NavItem { label: string; href: string; capability: Capability; level: Exclude<Level, "none"> }
/** The sidebar and the pages use the same permission check. */
export const ADMIN_NAV: { group: string; items: NavItem[] }[] = [
  { group: "Overview", items: [
    { label: "Dashboard", href: "/admin", capability: "dashboard", level: "limited" },
    { label: "Alerts", href: "/admin/alerts", capability: "dashboard", level: "limited" },
  ] },
  { group: "Reservations", items: [
    { label: "All bookings", href: "/admin/bookings", capability: "bookings", level: "view" },
    { label: "New booking", href: "/admin/bookings/new", capability: "bookings", level: "manage" },
    { label: "Calendar", href: "/admin/calendar", capability: "bookings", level: "view" },
    { label: "Check-ins and check-outs", href: "/admin/movements", capability: "bookings", level: "view" },
  ] },
  { group: "Property", items: [
    { label: "Rooms and pricing", href: "/admin/content/rooms", capability: "rooms", level: "view" },
    { label: "Amenities", href: "/admin/content/amenities", capability: "content", level: "manage" },
    { label: "Block dates", href: "/admin/availability", capability: "rooms", level: "manage" },
  ] },
  { group: "Website", items: [
    { label: "Homepage and pages", href: "/admin/pages", capability: "content", level: "manage" },
    { label: "Media library", href: "/admin/media", capability: "content", level: "manage" },
    { label: "Gallery", href: "/admin/content/gallery", capability: "content", level: "manage" },
    { label: "Experiences", href: "/admin/content/experiences", capability: "content", level: "manage" },
    { label: "Destinations", href: "/admin/content/destinations", capability: "content", level: "manage" },
    { label: "Reviews", href: "/admin/content/testimonials", capability: "content", level: "manage" },
    { label: "Search and social", href: "/admin/pages?group=seoSettings", capability: "content", level: "manage" },
  ] },
  { group: "Marketing", items: [
    { label: "Offers and banners", href: "/admin/content/offers", capability: "promotions", level: "manage" },
    { label: "Coupons", href: "/admin/content/coupons", capability: "promotions", level: "manage" },
  ] },
  { group: "Customers", items: [
    { label: "Enquiries", href: "/admin/enquiries", capability: "bookings", level: "view" },
    { label: "Guests", href: "/admin/guests", capability: "bookings", level: "view" },
    { label: "Follow-ups", href: "/admin/followups", capability: "bookings", level: "view" },
  ] },
  { group: "Finance", items: [
    { label: "Payments", href: "/admin/payments", capability: "revenue", level: "view" },
    { label: "Revenue report", href: "/admin/reports", capability: "revenue", level: "view" },
    { label: "Outstanding balances", href: "/admin/balances", capability: "revenue", level: "view" },
  ] },
  { group: "Administration", items: [
    { label: "Users", href: "/admin/users", capability: "users", level: "manage" },
    { label: "Activity log", href: "/admin/activity", capability: "activity", level: "manage" },
    { label: "Website settings", href: "/admin/pages?group=settings", capability: "settings", level: "limited" },
    { label: "My account", href: "/admin/account", capability: "dashboard", level: "limited" },
  ] },
];
