# Dream Stays, Hazaribagh

The public website and private staff portal for the Dream Stays homestay.

- Guests look at the home, check dates, see an estimate and send an enquiry.
- Staff sign in at `/admin` to confirm stays, record payments, edit pages and manage photos.
- An enquiry is never a booking. Only staff can confirm a stay.

Built with Next.js (App Router), TypeScript, Tailwind CSS, Firebase (Auth, Firestore, Storage, App Check) and Resend. Hosted on Vercel.

## Run it on your computer

You need Node.js 20.9 or newer, and Java 21 or newer for the Firebase emulators. No Firebase account is needed.

```bash
npm install
```

Copy `.env.example` to `.env.local` and set these values:

```
FIREBASE_PROJECT_ID=demo-dream-stays
FIREBASE_STORAGE_BUCKET=demo-dream-stays.appspot.com
NEXT_PUBLIC_FIREBASE_API_KEY=demo
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-dream-stays
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=demo-dream-stays.appspot.com
NEXT_PUBLIC_FIREBASE_APP_ID=demo
NEXT_PUBLIC_FIREBASE_EMULATOR=true
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Start the emulators and leave them running:

```bash
npm run emulators
```

In a second terminal, add the starter drafts, make yourself a Super Admin and start the site:

```bash
npm run seed
```

```bash
npm run admin:create -- --email you@example.com --name "Your Name"
```

```bash
npm run dev
```

Open the link that `admin:create` prints to choose a password, then sign in at `http://localhost:3000/admin/login`.

The site also runs with no Firebase settings. It shows the starter text, and every form says plainly that it cannot reach the reservation system.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build`, `npm start` | Production build and server |
| `npm run lint`, `npm run typecheck` | Code checks |
| `npm test` | Date, price and permission rules |
| `npm run test:rules` | Firestore and Storage rules, in the emulators |
| `npm run test:integration` | Reservations and money, in the emulators |
| `npm run test:http` | Every role against every protected route. Needs the emulators and the app running |
| `npm run seed` | Adds starter content as private drafts. Safe to repeat |
| `npm run import:property` | Adds the owner's real photos and contact details as private drafts. Fills gaps only |
| `npm run admin:create` | Adds or repairs a Super Admin |

## Where things are

| Path | Contents |
| --- | --- |
| `src/app/(site)` | Public pages |
| `src/app/admin` | Staff portal |
| `src/app/api` | Server routes. Every write goes through these |
| `src/server` | Reservations, content, media, sessions, email |
| `src/lib/permissions.ts` | The role table. Menus, pages and routes all read it |
| `src/lib/pricing.ts` | Rates, offers, coupons and tax |
| `src/content` | Starter text and the definition of every editable field |
| `firestore.rules`, `storage.rules` | Database and file access |

## Guides

- [FIREBASE_SETUP.md](FIREBASE_SETUP.md): create the Firebase project
- [DEPLOYMENT.md](DEPLOYMENT.md): Vercel, domain, email, launch checks, backups
- [ADMIN_GUIDE.md](ADMIN_GUIDE.md): daily use for staff
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md): collections, IDs, fields, indexes, access
- [docs/REFERENCE.md](docs/REFERENCE.md): how the reference video shaped the design
- [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md): what was tested, what is still waiting

## Not built yet, on purpose

Online payment (Razorpay), GST invoices and calendar sync with Airbnb or Booking.com belong to a later phase. Staff can record payments and bookings from those platforms by hand.

Fonts are Instrument Serif and DM Sans, both under the SIL Open Font License and served from this site.
