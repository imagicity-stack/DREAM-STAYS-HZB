import "server-only";
import { Resend } from "resend";
import { formatDate } from "@/lib/dates";
import { inr, plural } from "@/lib/format";
import type { Enquiry } from "@/lib/types";
import { DEFAULT_SETTINGS } from "@/content/defaults";
import { emailConfig, siteUrl } from "./env";
import { db } from "./firebase";
import { notify } from "./activity";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
type SendResult = "sent" | "failed" | "not_configured";

async function send(to: string[], subject: string, rows: [string, string][], lead: string, tail: string, key: string): Promise<SendResult> {
  const config = emailConfig();
  if (!config || !to.length) return "not_configured";
  const table = rows.map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#6b5641">${esc(k)}</td><td style="padding:6px 0">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("");
  const html = `<div style="background:#F7F4EE;padding:32px;font:16px/1.6 Arial,sans-serif;color:#242424"><p style="font:28px Georgia,serif;color:#253D32;margin:0 0 20px">Dream Stays</p><p>${esc(lead)}</p><table style="border-collapse:collapse;margin:20px 0">${table}</table><p>${esc(tail)}</p></div>`;
  const text = [lead, "", ...rows.map(([k, v]) => `${k}: ${v}`), "", tail].join("\n");
  try {
    const { error } = await new Resend(config.apiKey).emails.send(
      { from: config.from, to, subject, html, text, ...(config.replyTo ? { replyTo: config.replyTo } : {}) },
      { idempotencyKey: key },
    );
    if (error) console.error("[email] rejected", error.name);
    return error ? "failed" : "sent";
  } catch {
    console.error("[email] could not be sent");
    return "failed";
  }
}

/**
 * Runs only after the enquiry is saved. A failure is recorded beside the
 * enquiry and never rolls it back or creates another one.
 */
export async function sendEnquiryEmails(e: Enquiry, confirmationNote: string): Promise<{ guest: SendResult; staff: SendResult }> {
  const operations = { ...DEFAULT_SETTINGS.operations, ...(await db().doc("settings/operations").get()).data() } as { alertEmails: string[] };
  const rows: [string, string][] = [["Reference", e.reference]];
  if (e.arrival && e.departure) {
    rows.push(["Arrival", formatDate(e.arrival)], ["Departure", formatDate(e.departure)]);
    rows.push(["Guests", `${plural(e.adults ?? 1, "adult")}${e.children ? `, ${plural(e.children, "child", "children")}` : ""}`]);
    rows.push(["Rooms", `${e.roomCount}${e.roomName ? `, ${e.roomName}` : ""}`]);
    if (e.estimate) rows.push(["Estimate", inr(e.estimate)]);
  }
  if (e.message) rows.push(["Your message", e.message]);
  const [guest, staff] = await Promise.all([
    send([e.email], `We have your enquiry, ${e.reference}`, rows, `Hello ${e.name}, thank you for writing to Dream Stays. We have received your enquiry.`, confirmationNote, `guest-${e.id}`),
    send(operations.alertEmails ?? [], `New enquiry ${e.reference}`, [...rows, ["Name", e.name], ["Phone", `+${e.phone}`], ["Email", e.email]], "A new enquiry has arrived.", `Open it here: ${siteUrl()}/admin/enquiries?open=${e.id}`, `staff-${e.id}`),
  ]);
  await db().doc(`enquiries/${e.id}`).update({ emailStatus: { guest, staff } });
  if (guest === "failed" || staff === "failed")
    await notify({ type: "email_failed", title: `Email failed for ${e.reference}. The enquiry itself is saved.`, link: `/admin/enquiries?open=${e.id}`, roles: ["super_admin", "manager", "receptionist"] });
  return { guest, staff };
}
