# Deployment

Finish [FIREBASE_SETUP.md](FIREBASE_SETUP.md) first.

## 1. Vercel

1. In Vercel, choose **Add New > Project** and import this repository. The defaults for Next.js are right.
2. Add the variables below for **Production** and **Preview**. Point Preview at your second Firebase project.
3. Deploy. Every branch gets a preview address, and the main branch goes to production.

| Variable | Secret | Notes |
| --- | --- | --- |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` | Yes | From the service account file |
| `FIREBASE_PRIVATE_KEY` | Yes | Mark as Sensitive. Keep the `\n` marks |
| `FIREBASE_STORAGE_BUCKET` | No | Without `gs://` |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `_AUTH_DOMAIN`, `_PROJECT_ID`, `_STORAGE_BUCKET`, `_APP_ID` | No | Public by design. The rules protect the data |
| `NEXT_PUBLIC_APP_CHECK_SITE_KEY` | No | See App Check in the Firebase guide |
| `APP_CHECK_ENFORCE` | No | `false` until App Check shows verified requests |
| `NEXT_PUBLIC_SITE_URL` | No | Final address, such as `https://dreamstays.example`. No slash at the end |
| `PREVIEW_PLACEHOLDERS` | No | `off` hides sample listings on previews |
| `RESEND_API_KEY` | Yes | |
| `EMAIL_FROM`, `EMAIL_REPLY_TO` | No | `Dream Stays <stay@your-domain>` |

Never set a `*_EMULATOR*` variable on Vercel. A change to any variable needs a new deployment.

Choose the Mumbai region (`bom1`) under **Settings > Functions**, next to the database.

Previews ask search engines to stay away and may show labelled samples. Production shows neither.

## 2. Domain

Add the domain under **Settings > Domains** and follow the DNS steps. Then update `NEXT_PUBLIC_SITE_URL`, add the domain to Firebase Authorised domains and to the reCAPTCHA key, and redeploy.

## 3. Email

1. In Resend, add your domain and its DNS records. Wait for **Verified**.
2. Create an API key that can only send. Set the three email variables.
3. In the portal, open **Website settings > Tax and alerts** and add the staff addresses.

Without this, enquiries are still saved and staff still get an alert in the portal. The enquiry shows "Not set up" next to email, or "Failed" if Resend refused it.

## 4. Launch checks

- [ ] Real photographs uploaded, with alt text
- [ ] Rooms, rates, amenities and destinations checked by the owner, then published
- [ ] Phone, WhatsApp, address and map confirmed by the owner
- [ ] Tax confirmed by an accountant, or left empty
- [ ] Privacy, terms, cancellation and house rules approved, with **Approved by the owner** switched on
- [ ] A test enquiry arrives in the portal and by email
- [ ] A test stay can be confirmed, paid and cancelled. Then delete nothing: cancelled is enough
- [ ] The test photo rule below has been checked on the live site
- [ ] Backups scheduled, and one restore tried
- [ ] Sitemap sent to Google Search Console

Test photo rule: upload a photo and do not publish it. Its address must not open in a private window.

## 5. Going back

In Vercel, open **Deployments**, pick the last good one and choose **Instant Rollback**. This changes code only. Text and photos have their own history in the portal.

## 6. Backups

Set these up before the first real guest. They need the `gcloud` tool and the Owner role.

Daily backups kept for 14 days:

```bash
gcloud firestore backups schedules create --project=YOUR_PROJECT_ID --database='(default)' --recurrence=daily --retention=14d
```

Weekly backups kept for 14 weeks:

```bash
gcloud firestore backups schedules create --project=YOUR_PROJECT_ID --database='(default)' --recurrence=weekly --retention=14w --day-of-week=SUN
```

Go back to any minute in the last seven days:

```bash
gcloud firestore databases update --project=YOUR_PROJECT_ID --database='(default)' --enable-pitr
```

Keep replaced and deleted photos:

```bash
gcloud storage buckets update gs://YOUR_BUCKET --versioning
```

Old versions cost money. Add a lifecycle rule in Google Cloud that removes them after 90 days.

Staff logins are separate from the database. Save them each month to a private, encrypted place:

```bash
npx firebase auth:export staff-accounts.json --project YOUR_PROJECT_ID
```

### Recover the database

1. Tell staff to stop. Note bookings on paper until you finish.
2. List the backups:

```bash
gcloud firestore backups list --project=YOUR_PROJECT_ID
```

3. Restore into a **new** database. This never touches the live one:

```bash
gcloud firestore databases restore --project=YOUR_PROJECT_ID --source-backup=BACKUP_NAME --destination-database=restored
```

4. Look at the restored data in the console. If only a few records were lost, copy them back by hand. If a stay was lost, bring back its `bookings` record and its `roomInventory` nights together, or the same room could be sold twice.
5. If everything must go back, move it across through a bucket:

```bash
gcloud firestore export gs://YOUR_BACKUP_BUCKET/recovery --project=YOUR_PROJECT_ID --database=restored
```

```bash
gcloud firestore import gs://YOUR_BACKUP_BUCKET/recovery --project=YOUR_PROJECT_ID --database='(default)'
```

An import overwrites matching records and leaves newer ones alone. Check the calendar for stays made after the backup.

6. Redeploy on Vercel so cached pages refresh.

### Test a restore

Every three months, do steps 2 and 3, compare the number of bookings and payments with the live database, open five bookings, then delete the `restored` database. Write down the date, who did it and how long it took. A backup nobody has restored is only a hope.

These commands have not been run for this project yet, because there is no live Firebase project.
