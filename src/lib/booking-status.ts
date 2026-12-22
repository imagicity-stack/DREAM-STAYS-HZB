export const BOOKING_STATUSES = [
  "new_enquiry",
  "pending_confirmation",
  "confirmed",
  "checked_in",
  "checked_out",
  "cancelled",
  "no_show",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const STATUS_LABELS: Record<BookingStatus, string> = {
  new_enquiry: "New Enquiry",
  pending_confirmation: "Pending Confirmation",
  confirmed: "Confirmed",
  checked_in: "Checked In",
  checked_out: "Checked Out",
  cancelled: "Cancelled",
  no_show: "No Show",
};

const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  new_enquiry: ["pending_confirmation", "confirmed", "cancelled"],
  pending_confirmation: ["confirmed", "cancelled"],
  confirmed: ["checked_in", "cancelled", "no_show"],
  checked_in: ["checked_out"],
  checked_out: [],
  cancelled: ["pending_confirmation"],
  no_show: [],
};

export const nextStatuses = (from: BookingStatus): BookingStatus[] => TRANSITIONS[from];
export const canTransition = (from: BookingStatus, to: BookingStatus): boolean => TRANSITIONS[from].includes(to);

/** Statuses that hold room nights in roomInventory. Enquiries and pending records never do. */
export const holdsInventory = (s: BookingStatus): boolean =>
  s === "confirmed" || s === "checked_in" || s === "checked_out";

export const ENQUIRY_STATUSES = ["new_enquiry", "pending_confirmation", "converted", "closed", "spam"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export const ENQUIRY_LABELS: Record<EnquiryStatus, string> = {
  new_enquiry: "New",
  pending_confirmation: "Pending",
  converted: "Converted",
  closed: "Closed",
  spam: "Spam",
};

export const BOOKING_SOURCES = ["website", "phone", "whatsapp", "walk_in", "email", "third_party"] as const;
export const SOURCE_LABELS: Record<(typeof BOOKING_SOURCES)[number], string> = {
  website: "Website",
  phone: "Phone",
  whatsapp: "WhatsApp",
  walk_in: "Walk-in",
  email: "Email",
  third_party: "Third-party platform",
};

export type PaymentStatus = "unpaid" | "partial" | "paid" | "refunded";
export function paymentStatus(total: number, received: number, refunded: number): PaymentStatus {
  const net = received - refunded;
  if (refunded > 0 && net <= 0) return "refunded";
  if (net <= 0) return "unpaid";
  return net >= total ? "paid" : "partial";
}
