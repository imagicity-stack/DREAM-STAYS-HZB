import { z } from "zod";
import { ROLES } from "@/lib/permissions";
import { logActivity } from "@/server/activity";
import { conflict, invalid, notFound } from "@/server/errors";
import { auth, db, nowIso } from "@/server/firebase";
import { adminRoute } from "@/server/http";

export const GET = adminRoute("users", "manage", async () => {
  const [admins, users] = await Promise.all([db().collection("admins").get(), db().collection("users").get()]);
  const last = new Map(users.docs.map((d) => [d.id, d.data().lastLoginAt as string | undefined]));
  return { items: admins.docs.map((d) => ({ uid: d.id, ...(d.data() as { name: string; email: string; role: string; active: boolean }), lastLoginAt: last.get(d.id) ?? "" })).sort((a, b) => a.name.localeCompare(b.name)) };
});

/** Creates the sign-in and returns a one-time link for choosing a password. */
export const POST = adminRoute("users", "manage", async ({ staff, body }) => {
  const input = await body(z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().toLowerCase().pipe(z.email()), role: z.enum(ROLES) }));
  const user = await auth().getUserByEmail(input.email).catch((e: { code?: string }) => {
    if (e.code === "auth/user-not-found") return auth().createUser({ email: input.email, displayName: input.name });
    throw e;
  });
  const ref = db().doc(`admins/${user.uid}`);
  if ((await ref.get()).exists) throw conflict("This person is already on the staff list.");
  await auth().setCustomUserClaims(user.uid, { role: input.role });
  await ref.create({ ...input, active: true, createdAt: nowIso(), createdBy: staff.uid });
  const setupLink = await auth().generatePasswordResetLink(input.email);
  await logActivity(staff, "user.created", `users/${user.uid}`, input.role);
  return { uid: user.uid, setupLink };
});

export const PATCH = adminRoute("users", "manage", async ({ staff, body }) => {
  const { uid, ...change } = await body(z.object({ uid: z.string().regex(/^[\w-]{1,128}$/), role: z.enum(ROLES).optional(), active: z.boolean().optional() }));
  if (uid === staff.uid) throw invalid("Ask another Super Admin to change your own access.");
  const ref = db().doc(`admins/${uid}`);
  const next = await db().runTransaction(async (tx) => {
    const current = (await tx.get(ref)).data();
    if (!current) throw notFound("That person");
    tx.update(ref, { ...change, updatedAt: nowIso() });
    return { ...current, ...change } as { role: string; active: boolean };
  });
  await auth().setCustomUserClaims(uid, next.active ? { role: next.role } : {});
  // Ends open sessions, so the new role applies straight away.
  await auth().revokeRefreshTokens(uid);
  await logActivity(staff, "user.updated", `users/${uid}`, `${next.role}, ${next.active ? "active" : "inactive"}`);
});
