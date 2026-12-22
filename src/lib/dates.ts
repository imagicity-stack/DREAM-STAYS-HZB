/**
 * Calendar dates are plain `YYYY-MM-DD` strings in the property's time zone.
 * Arrival is inclusive and departure is exclusive, so a stay from the 10th to
 * the 12th occupies the nights of the 10th and 11th.
 */
export const PROPERTY_TZ = "Asia/Kolkata";
export type ISODate = string;

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== "string" || !ISO_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function todayAtProperty(now: Date = new Date()): ISODate {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: PROPERTY_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nightsBetween(arrival: ISODate, departure: ISODate): number {
  return Math.round((Date.parse(`${departure}T00:00:00Z`) - Date.parse(`${arrival}T00:00:00Z`)) / 86_400_000);
}

/** Every occupied night. The departure date is never included. */
export function eachNight(arrival: ISODate, departure: ISODate): ISODate[] {
  const count = nightsBetween(arrival, departure);
  return count > 0 ? Array.from({ length: count }, (_, i) => addDays(arrival, i)) : [];
}

/** 0 = Sunday, 6 = Saturday */
export function weekday(date: ISODate): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function monthStart(date: ISODate): ISODate {
  return `${date.slice(0, 7)}-01`;
}

export function addMonths(date: ISODate, months: number): ISODate {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 10);
}

export function formatDate(
  date: ISODate,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" },
): string {
  if (!isISODate(date)) return "";
  return new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: PROPERTY_TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}
