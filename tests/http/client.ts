import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

Object.assign(process.env, { FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" });
export const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(BASE)) throw new Error("These tests write records. Run them against a local server only.");
if (!getApps().length) initializeApp({ projectId: "demo-dream-stays" });
export const db = getFirestore();
export const PASSWORD = "local-test-password-1";

/** Creates a staff member in the emulator and signs in the way the login page does. */
export class Client {
  cookies = new Map<string, string>();
  async fetch(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string>; csrf?: boolean; origin?: string | null } = {}) {
    const method = init.method ?? (init.body === undefined ? "GET" : "POST");
    const res = await fetch(`${BASE}${path}`, {
      method, redirect: "manual",
      headers: {
        ...(init.origin === null || method === "GET" ? {} : { Origin: init.origin ?? BASE }), Cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(init.csrf === false ? {} : { "x-csrf-token": this.cookies.get("ds_csrf") ?? "" }), "Content-Type": "application/json", ...init.headers,
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    for (const c of res.headers.getSetCookie()) { const [pair] = c.split(";"); const i = pair!.indexOf("="); this.cookies.set(pair!.slice(0, i), pair!.slice(i + 1)); }
    const text = await res.text();
    let json: Record<string, never> | null = null;
    try { json = JSON.parse(text); } catch { /* HTML or CSV */ }
    return { status: res.status, headers: res.headers, text, json: json as unknown as { [k: string]: never } };
  }
  async signIn(email: string) {
    const r = await fetch("http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }) });
    return this.fetch("/api/auth/session", { body: { idToken: ((await r.json()) as { idToken: string }).idToken } });
  }
}
export async function makeStaff(role: string | null, active = true, tag = "") {
  const email = `${role ?? "stranger"}${tag}@example.test`;
  const auth = getAuth();
  const user = await auth.getUserByEmail(email).catch(() => auth.createUser({ email, displayName: role ?? "Stranger" }));
  await auth.updateUser(user.uid, { password: PASSWORD });
  await auth.setCustomUserClaims(user.uid, role && active ? { role } : {});
  if (role) await db.doc(`admins/${user.uid}`).set({ email, name: `Test ${role.replace("_", " ")}`, role, active, createdAt: new Date().toISOString() });
  return { email, uid: user.uid };
}
