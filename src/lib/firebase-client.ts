"use client";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";

const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
export const clientConfigured = Boolean(config.apiKey && config.projectId);
export const usingEmulator = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === "true";
const appCheckKey = process.env.NEXT_PUBLIC_APP_CHECK_SITE_KEY;

export function clientApp(): FirebaseApp {
  if (!clientConfigured) throw new Error("Firebase is not configured for this site.");
  return getApps().length ? getApp() : initializeApp(config);
}

let appCheck: Promise<import("firebase/app-check").AppCheck | null> | undefined;
export function startAppCheck() {
  appCheck ??= appCheckKey && clientConfigured && !usingEmulator
    ? import("firebase/app-check").then((m) => m.initializeAppCheck(clientApp(), { provider: new m.ReCaptchaEnterpriseProvider(appCheckKey), isTokenAutoRefreshEnabled: true }))
    : Promise.resolve(null);
  return appCheck;
}

export async function appCheckHeaders(): Promise<Record<string, string>> {
  const instance = await startAppCheck();
  if (!instance) return {};
  const { getToken } = await import("firebase/app-check");
  return { "x-firebase-appcheck": (await getToken(instance)).token };
}
