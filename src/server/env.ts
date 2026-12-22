import "server-only";

const read = (name: string) => process.env[name]?.trim() || undefined;

export const usingEmulator = () => Boolean(read("FIRESTORE_EMULATOR_HOST"));
export const projectId = () => read("FIREBASE_PROJECT_ID") ?? read("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
export const storageBucket = () => read("FIREBASE_STORAGE_BUCKET") ?? read("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET");
export const serviceAccount = () => {
  const clientEmail = read("FIREBASE_CLIENT_EMAIL");
  const privateKey = read("FIREBASE_PRIVATE_KEY")?.replace(/\\n/g, "\n");
  return clientEmail && privateKey ? { clientEmail, privateKey } : undefined;
};

export const firebaseConfigured = () => Boolean(projectId() && (usingEmulator() || serviceAccount()));

export const isProductionSite = () => process.env.VERCEL_ENV === "production";

/** Sample listings and slot labels. Never on the production domain unless forced off or on. */
export const showPlaceholders = () => {
  if (isProductionSite()) return false;
  return read("PREVIEW_PLACEHOLDERS") !== "off";
};

export const siteUrl = () => {
  const explicit = read("NEXT_PUBLIC_SITE_URL");
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = read("VERCEL_PROJECT_PRODUCTION_URL") ?? read("VERCEL_URL");
  return vercel ? `https://${vercel}` : "http://localhost:3000";
};

export const emailConfig = () => {
  const apiKey = read("RESEND_API_KEY");
  const from = read("EMAIL_FROM");
  return apiKey && from ? { apiKey, from, replyTo: read("EMAIL_REPLY_TO") } : undefined;
};

export const appCheckEnforced = () => read("APP_CHECK_ENFORCE") === "true";
