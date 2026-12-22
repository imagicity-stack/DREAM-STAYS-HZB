import "server-only";
import type { Role } from "@/lib/permissions";
import { db, nowIso } from "./firebase";

export interface Actor {
  uid: string;
  name: string;
}
export const SYSTEM: Actor = { uid: "system", name: "Website" };

/**
 * Records who did what to which record. Pass ids, never guest details,
 * passwords or tokens.
 */
export function activityEntry(actor: Actor, action: string, target: string, detail = "") {
  return { actorId: actor.uid, actorName: actor.name, action, target, detail: detail.slice(0, 200), at: nowIso() };
}

export async function logActivity(actor: Actor, action: string, target: string, detail = "") {
  try {
    await db().collection("activityLogs").add(activityEntry(actor, action, target, detail));
  } catch (error) {
    console.error("[activity] not recorded", action, (error as { code?: unknown }).code ?? "");
  }
}

export async function notify(input: { type: string; title: string; body?: string; link: string; roles: Role[] }) {
  try {
    await db().collection("notifications").add({ ...input, body: input.body ?? "", readBy: [], createdAt: nowIso() });
  } catch (error) {
    console.error("[notify] not recorded", input.type, (error as { code?: unknown }).code ?? "");
  }
  await touch();
}

/** Open dashboards listen to this one document and refetch through the API when it changes. */
export async function touch() {
  try {
    await db().doc("signals/operations").set({ at: nowIso() });
  } catch {
    // Dashboards also poll, so a missed signal only delays a refresh.
  }
}
