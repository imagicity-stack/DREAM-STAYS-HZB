import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { can, isRole, type Capability, type Level } from "@/lib/permissions";
import type { StaffSession } from "@/lib/types";
import { auth, db, withDeadline } from "./firebase";
import { AppError } from "./errors";

export const SESSION_COOKIE = "ds_session";
export const CSRF_COOKIE = "ds_csrf";
export const SESSION_MS = 12 * 60 * 60 * 1000;

export const newCsrfToken = () => randomBytes(24).toString("base64url");

/** Reads the role from Firestore each time, so removing someone works on their very next request. */
export async function staffForUid(uid: string, email = ""): Promise<StaffSession | null> {
  const snap = await db().doc(`admins/${uid}`).get();
  const data = snap.data();
  if (!data || data.active !== true || !isRole(data.role)) return null;
  return { uid, role: data.role, email: (data.email as string) || email, name: (data.name as string) || email };
}

export const getStaff = cache(async (): Promise<StaffSession | null> => {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!cookie) return null;
  return withDeadline(
    (async () => {
      let decoded;
      try {
        decoded = await auth().verifySessionCookie(cookie, true);
      } catch (error) {
        const code = (error as { code?: string }).code ?? "";
        if (code.startsWith("auth/") && !code.includes("network") && !code.includes("internal")) return null;
        throw error;
      }
      return staffForUid(decoded.uid, decoded.email);
    })(),
  );
});

export async function requirePageStaff(capability: Capability, level: Exclude<Level, "none">): Promise<StaffSession> {
  const staff = await getStaff();
  if (!staff) redirect("/admin/login");
  if (!can(staff.role, capability, level)) redirect("/admin/no-access");
  return staff;
}

export function assertCan(staff: StaffSession, capability: Capability, level: Exclude<Level, "none">) {
  if (!can(staff.role, capability, level)) throw new AppError(403, "forbidden", "Your role does not allow this.");
}

const same = (a: string, b: string) => {
  const [x, y] = [a, b].map((v) => createHash("sha256").update(v).digest());
  return timingSafeEqual(x!, y!);
};

export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let ok = false;
  try {
    ok = Boolean(origin && host && new URL(origin).host === host);
  } catch {
    ok = false;
  }
  if (!ok) throw new AppError(403, "bad_origin", "This request came from another site.");
}

/** Double-submit token plus an Origin check on every cookie-authenticated change. */
export async function assertCsrf(req: Request) {
  assertSameOrigin(req);
  const cookie = (await cookies()).get(CSRF_COOKIE)?.value;
  const header = req.headers.get("x-csrf-token");
  if (!cookie || !header || !same(cookie, header))
    throw new AppError(403, "bad_csrf", "Your session needs a refresh. Reload the page and try again.");
}
