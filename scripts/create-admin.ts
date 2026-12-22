/**
 * Creates or repairs a Super Admin.
 *   npm run admin:create -- --email owner@example.com --name "Owner Name"
 * Prints a one-time link for choosing a password. No password is typed or stored here.
 */
import { parseArgs } from "node:util";
import { auth, db } from "./firebase";

const { values } = parseArgs({ options: { email: { type: "string" }, name: { type: "string" } } });
const email = values.email?.trim().toLowerCase();
const name = values.name?.trim();
if (!email || !name) {
  console.error('Usage: npm run admin:create -- --email owner@example.com --name "Owner Name"');
  process.exit(1);
}
const user = await auth.getUserByEmail(email).catch((e: { code?: string }) => {
  if (e.code !== "auth/user-not-found") throw e;
  return auth.createUser({ email, displayName: name });
});
const at = new Date().toISOString();
await auth.setCustomUserClaims(user.uid, { role: "super_admin" });
await db.doc(`admins/${user.uid}`).set({ email, name, role: "super_admin", active: true, updatedAt: at, createdAt: at, createdBy: "script" }, { merge: true });
await db.collection("activityLogs").add({ actorId: "script", actorName: "Setup script", action: "user.created", target: `users/${user.uid}`, detail: "super_admin", at });
console.log(`\n${name} is now a Super Admin.\nOpen this link once to choose a password:\n\n${await auth.generatePasswordResetLink(email)}\n`);
