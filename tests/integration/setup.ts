// Points the Admin SDK at the local emulators. Real credentials are cleared so a test can never touch live data.
Object.assign(process.env, {
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099", FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199",
  FIREBASE_PROJECT_ID: "demo-dream-stays", FIREBASE_STORAGE_BUCKET: "demo-dream-stays.appspot.com",
});
delete process.env.FIREBASE_PRIVATE_KEY;
delete process.env.FIREBASE_CLIENT_EMAIL;
delete process.env.RESEND_API_KEY;
