import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { logActivity } from "@/server/activity";
import { AppError } from "@/server/errors";
import { auth, db, nowIso } from "@/server/firebase";
import { publicRoute, readJson } from "@/server/http";
import { rateLimit } from "@/server/rate-limit";
import { assertSameOrigin, CSRF_COOKIE, newCsrfToken, SESSION_COOKIE, SESSION_MS, staffForUid } from "@/server/session";

const secure = (req: Request) => new URL(req.url).protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";

export const POST = publicRoute(async (req) => {
  assertSameOrigin(req);
  await rateLimit(req, "login", 20, 900);
  const { idToken } = z.object({ idToken: z.string().min(20).max(6000) }).parse(await readJson(req));
  const decoded = await auth().verifyIdToken(idToken, true).catch((e: { code?: string }) => {
    if (e.code?.includes("network") || e.code?.includes("internal")) throw e;
    throw new AppError(401, "bad_token", "That sign-in has expired. Please try again.");
  });
  if (Date.now() / 1000 - decoded.auth_time > 300) throw new AppError(401, "stale_login", "Please sign in again.");
  if (!decoded.email_verified && decoded.firebase.sign_in_provider !== "password") throw new AppError(403, "unverified", "This account's email is not verified.");
  const staff = await staffForUid(decoded.uid, decoded.email);
  if (!staff) {
    await logActivity({ uid: decoded.uid, name: "Unknown account" }, "login.denied", `users/${decoded.uid}`);
    throw new AppError(403, "not_staff", "This account does not have staff access. Ask a Super Admin to add you.");
  }
  const session = await auth().createSessionCookie(idToken, { expiresIn: SESSION_MS });
  const jar = await cookies();
  const base = { secure: secure(req), sameSite: "strict" as const, path: "/", maxAge: SESSION_MS / 1000 };
  jar.set(SESSION_COOKIE, session, { ...base, httpOnly: true });
  jar.set(CSRF_COOKIE, newCsrfToken(), { ...base, httpOnly: false });
  await db().doc(`users/${staff.uid}`).set({ lastLoginAt: nowIso(), email: staff.email, name: staff.name }, { merge: true });
  await logActivity(staff, "login.success", `users/${staff.uid}`);
  return { ok: true, role: staff.role };
});

export const DELETE = publicRoute(async (req) => {
  assertSameOrigin(req);
  const jar = await cookies();
  const cookie = jar.get(SESSION_COOKIE)?.value;
  const response = NextResponse.json({ ok: true });
  for (const name of [SESSION_COOKIE, CSRF_COOKIE, "__prerender_bypass"]) response.cookies.set(name, "", { path: "/", maxAge: 0 });
  if (cookie) {
    try {
      const decoded = await auth().verifySessionCookie(cookie);
      await auth().revokeRefreshTokens(decoded.sub);
      await logActivity({ uid: decoded.uid, name: decoded.name ?? decoded.email ?? "Staff" }, "logout", `users/${decoded.uid}`);
    } catch {
      // An expired session still signs out in this browser.
    }
  }
  return response;
});
