import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { firebaseConfigured, projectId, serviceAccount, storageBucket } from "./env";
import { timedOut, unavailable } from "./errors";

function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  if (!firebaseConfigured()) throw unavailable();
  const account = serviceAccount();
  return initializeApp({
    projectId: projectId(),
    storageBucket: storageBucket(),
    ...(account ? { credential: cert({ projectId: projectId()!, ...account }) } : {}),
  });
}

let configured: Firestore | undefined;
export function db(): Firestore {
  if (configured) return configured;
  const fs = getFirestore(app());
  try {
    fs.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Settings were already applied by an earlier module instance (dev reloads).
  }
  configured = fs;
  return fs;
}

export const auth = () => getAuth(app());
export const bucket = () => getStorage(app()).bucket();
export const appCheck = () => getAppCheck(app());

/** The Admin SDK keeps retrying for a minute or more. Guests should hear about an outage sooner. */
export async function withDeadline<T>(work: Promise<T>, ms = 12_000, reading = false): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(timedOut(reading)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export const nowIso = () => new Date().toISOString();
