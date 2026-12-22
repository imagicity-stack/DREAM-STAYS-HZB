import { formatDate, nightsBetween } from "./dates";
import { normalisePhone, plural } from "./format";

export interface WhatsAppDraft {
  roomName?: string;
  arrival?: string;
  departure?: string;
  adults?: number;
  children?: number;
  roomCount?: number;
  name?: string;
  phone?: string;
  reference?: string;
}

/** Text only. Opening the link records nothing and confirms nothing. */
export function whatsappText(d: WhatsAppDraft): string {
  const lines = ["Hello Dream Stays, I would like to ask about a stay in Hazaribagh.", ""];
  if (d.reference) lines.push(`Enquiry reference: ${d.reference}`);
  if (d.roomName) lines.push(`Room: ${d.roomName}`);
  if (d.arrival && d.departure)
    lines.push(
      `Arrival: ${formatDate(d.arrival)}`,
      `Departure: ${formatDate(d.departure)} (${plural(nightsBetween(d.arrival, d.departure), "night")})`,
    );
  if (d.adults)
    lines.push(`Guests: ${plural(d.adults, "adult")}${d.children ? `, ${plural(d.children, "child", "children")}` : ""}`);
  if (d.roomCount) lines.push(`Rooms: ${d.roomCount}`);
  if (d.name) lines.push(`Name: ${d.name}`);
  if (d.phone) lines.push(`Phone: ${d.phone}`);
  lines.push("", "Please confirm availability. Thank you.");
  return lines.join("\n");
}

export function whatsappUrl(number: string, text: string): string {
  return `https://wa.me/${normalisePhone(number)}?text=${encodeURIComponent(text)}`;
}

/** Staff shortcuts. Internal notes are never included. */
export function guestMessage(kind: "reply" | "confirmed" | "arrival" | "thanks", b: { name: string; arrival?: string; departure?: string; id?: string }): string {
  const dates = b.arrival && b.departure ? `${formatDate(b.arrival)} to ${formatDate(b.departure)}` : "";
  const hello = `Hello ${b.name}, this is Dream Stays, Hazaribagh.`;
  switch (kind) {
    case "reply": return `${hello} Thank you for your enquiry${dates ? ` for ${dates}` : ""}. `;
    case "confirmed": return `${hello} Your stay from ${dates} is confirmed. Your booking ID is ${b.id}.`;
    case "arrival": return `${hello} We look forward to welcoming you on ${formatDate(b.arrival ?? "")}. What time do you expect to arrive?`;
    case "thanks": return `${hello} Thank you for staying with us. We would love to hear how it went.`;
  }
}
