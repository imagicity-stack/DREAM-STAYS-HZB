import { existsSync } from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

for (const file of [".env.local", ".env"]) if (existsSync(file)) process.loadEnvFile(file);

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
const emulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

if (!projectId || (!emulator && (!clientEmail || !privateKey))) {
  console.error("Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in .env.local first. See FIREBASE_SETUP.md.");
  process.exit(1);
}
initializeApp({ projectId, ...(clientEmail && privateKey ? { credential: cert({ projectId, clientEmail, privateKey }) } : {}) });
console.log(`Using ${emulator ? "the local emulator" : "the live project"} "${projectId}".`);

export const auth = getAuth();
export const db = getFirestore();
