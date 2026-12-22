# Firebase setup

Allow about an hour. You need a Google account and a payment card, because Cloud Storage and scheduled backups need the Blaze (pay as you go) plan. Set a budget alert on day one.

## 1. Create the project

1. Open the [Firebase console](https://console.firebase.google.com) and choose **Create a project**. Analytics is optional and unused.
2. Upgrade to **Blaze**, then add a budget alert.
3. Under **Project settings > General > Your apps**, add a **Web app**. Copy its values into the `NEXT_PUBLIC_FIREBASE_*` variables.
4. Under **Project settings > Service accounts**, choose **Generate new private key**. From the file, copy `project_id`, `client_email` and `private_key` into `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`.

The private key opens everything. Keep it out of Git, email and chat. If it leaks, delete it under Google Cloud > IAM > Service accounts and make a new one.

Use a second Firebase project for previews, so tests never touch real guests.

## 2. Turn on sign-in

1. **Authentication > Sign-in method**: turn on **Email/Password** and **Google**.
2. **Authentication > Settings > User actions**: turn off **Enable create (sign-up)**. Staff are added from the portal. A stranger who did sign up would still be refused, because access depends on the staff list.
3. **Authentication > Settings > Authorised domains**: add your Vercel address and your final domain.
4. **Authentication > Settings > Password policy**: ask for at least 12 characters.

## 3. Create the database

**Firestore Database > Create database**. Choose **Standard edition**, keep the database ID as `(default)`, pick `asia-south1` (Mumbai) and start in **production mode**. The region cannot be changed later.

## 4. Create the file store

**Storage > Get started**. Use the same region and production mode. Copy the bucket name without `gs://` into `FIREBASE_STORAGE_BUCKET` and `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`.

## 5. Publish rules and indexes

```bash
npx firebase login
```

```bash
npx firebase deploy --only firestore:rules,firestore:indexes,storage --project YOUR_PROJECT_ID
```

Indexes take a few minutes to build. The same command turns on automatic clean-up of old rate-limit counters. Run it again whenever a rules or index file changes. Vercel does not do this for you.

## 6. Add the first Super Admin

Put the real values in `.env.local`, and make sure no `*_EMULATOR*` line is active. Then:

```bash
npm run seed
```

```bash
npm run admin:create -- --email OWNER_EMAIL --name "OWNER NAME"
```

The second command prints a one-time link for choosing a password. After that, add everyone else at `/admin/users`. Keep at least two Super Admins, so one lost phone does not lock you out. If it does, run the command again.

`seed` adds drafts only. Nothing appears on the site as approved content until somebody presses Publish.

Then load the photos and contact details from the property's previous website:

```bash
npm run import:property
```

These are drafts too. It fills empty fields only, so it never overwrites text or photos your staff have chosen, and it can be run again. Before publishing, check the phone numbers, email, address and map, and switch on only the amenities guests really get. Photos must be published as well as the pages that use them. Room names, rates, limits and timings are not included, because the old site had no reliable ones.

## 7. App Check

App Check helps stop scripts from flooding the enquiry form.

1. In Google Cloud, create a **reCAPTCHA Enterprise** key for your domains.
2. In **Firebase > App Check**, register the web app with that key.
3. Set `NEXT_PUBLIC_APP_CHECK_SITE_KEY` and deploy.
4. Send a few enquiries. When the App Check page shows verified requests, set `APP_CHECK_ENFORCE=true` and deploy again.

**Do not turn on enforcement for Cloud Storage or Firestore in the Firebase console.** Guests' browsers load photos as ordinary images, which carry no App Check token, so every photo on the site would stop loading. The rules already limit both products.

## If something goes wrong

| What you see | Usual cause |
| --- | --- |
| "We could not reach the reservation system" everywhere | A missing or badly pasted `FIREBASE_*` value. Keep the `\n` marks in the private key |
| Google sign-in window closes at once | The domain is not in Authorised domains |
| "This account does not have staff access" | The person is not on the staff list, or is turned off |
| Uploads fail, everything else works | Storage rules are not deployed, or the bucket name is wrong |
| `FAILED_PRECONDITION` in the Vercel logs | An index is missing or still building |
