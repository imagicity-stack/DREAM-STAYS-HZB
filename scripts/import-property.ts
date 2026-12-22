/** Loads the owner's real photos and contact details as DRAFTS. See scripts/property.ts. */
import { existsSync } from "node:fs";
import { firebaseConfigured, projectId, storageBucket, usingEmulator } from "../src/server/env";
import { importProperty } from "./property";

for (const file of [".env.local", ".env"]) if (existsSync(file)) process.loadEnvFile(file);

if (!firebaseConfigured() || !storageBucket()) {
  console.error("Set the Firebase values, including FIREBASE_STORAGE_BUCKET, in .env.local first. See FIREBASE_SETUP.md.");
  process.exit(1);
}
console.log(`Using ${usingEmulator() ? "the local emulator" : "the live project"} "${projectId()}".`);
const { photos, drafts } = await importProperty();
console.log(`Added ${photos} photos and saved ${drafts} drafts. Nothing is live. Check them in /admin, then publish.`);
