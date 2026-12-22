import type { Role } from "./permissions";
import type { BookingStatus, EnquiryStatus, PaymentStatus } from "./booking-status";
import type { Quote } from "./pricing";

export interface StaffSession {
  uid: string;
  email: string;
  name: string;
  role: Role;
}

export interface MediaVariant {
  width: number;
  height: number;
  path: string;
}

export interface MediaRecord {
  id: string;
  kind: "image" | "video";
  status: "draft" | "published";
  title: string;
  alt: string;
  folder: string;
  width: number;
  height: number;
  focalX: number;
  focalY: number;
  crop?: { x: number; y: number; width: number; height: number } | null;
  variants: MediaVariant[];
  originalPath: string;
  posterId?: string | null;
  contentType: string;
  size: number;
  version: number;
  order: number;
  createdAt: string;
  updatedAt: string;
}

/** What a page needs to draw one asset. `srcs` is sorted from small to large. */
export interface ResolvedMedia {
  id: string;
  kind: "image" | "video";
  alt: string;
  width: number;
  height: number;
  focalX: number;
  focalY: number;
  srcs: { w: number; url: string }[];
  videoUrl?: string;
  posterUrl?: string;
}

export interface AssignedUnit {
  roomId: string;
  roomName: string;
  unit: string;
}

export interface Booking {
  id: string;
  status: BookingStatus;
  guestId: string;
  guestName: string;
  phone: string;
  email: string;
  arrival: string;
  departure: string;
  lines: { roomId: string; count: number }[];
  assigned: AssignedUnit[];
  adults: number;
  children: number;
  total: number;
  received: number;
  refunded: number;
  balance: number;
  paymentStatus: PaymentStatus;
  priceSnapshot: Quote | null;
  totalOverridden: boolean;
  couponCode?: string | null;
  source: string;
  platform?: string;
  specialRequests: string;
  staffNotes: string;
  enquiryId?: string | null;
  history: { status: BookingStatus; at: string; by: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Enquiry {
  id: string;
  reference: string;
  kind: "stay" | "message";
  status: EnquiryStatus;
  guestId: string;
  name: string;
  phone: string;
  email: string;
  arrival?: string;
  departure?: string;
  roomId?: string;
  roomName?: string;
  roomCount?: number;
  adults?: number;
  children?: number;
  message: string;
  couponCode?: string | null;
  estimate?: number | null;
  bookingId?: string | null;
  staffNotes: string;
  emailStatus?: { guest: string; staff: string };
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  bookingId: string;
  guestName: string;
  type: "payment" | "refund";
  amount: number;
  method: string;
  reference: string;
  date: string;
  recordedBy: string;
  createdAt: string;
}
