# Data model

Dates of stay are text in the form `YYYY-MM-DD`, in Asia/Kolkata. `createdAt`, `updatedAt` and `at` are ISO 8601 text in UTC. Money is whole rupees. The arrival night counts and the departure night does not.

**Browsers cannot write to Firestore at all.** Every write goes through a server route that checks the session, role, CSRF token and input. "Public" below means readable when `status` is `published`.

## Website

| Collection | Document ID | Main fields | Read |
| --- | --- | --- | --- |
| `websiteContent` | Section name, such as `hero`, `story` | The section's fields, `status`, `updatedAt` | Public |
| `seoSettings` | Page name | `title`, `description`, `imageId` | Public |
| `settings` | `contact`, `booking`, `operations` | See `src/content/collections.ts` | Public, except `operations` |
| `rooms` | Random | `name`, `slug` (unique), `shortDescription`, `galleryIds[]` of media IDs, `amenityIds[]`, `capacity`, `unitLabels[]`, `baseRate`, `weekendRate`, `seasons[]`, `minNights`, `hidden` | Public unless `hidden` |
| `amenities`, `experiences`, `destinations`, `gallery` | Random | Text fields, media IDs, `order`. Amenities carry `confirmed`, destinations carry `verified` | Public |
| `testimonials` | Random | `guestName`, `stayDate`, `text`, `rating`, `source` | Public |
| `testimonials/{id}/private/moderation` | Fixed | `bookingId`, `stayVerified`, `decision`, `history[]` | Server |
| `offers` | Random | Discount, dates, `active` | Public when `active` |
| `coupons` | Random | `code` (unique), discount, limits, `usageCount` | Server |
| `media` | Random | `kind`, `alt`, `focalX`, `focalY`, `crop`, `variants[]`, `originalPath`, `posterId`, `version` | Public |
| `contentVersions` | `draft__{collection}__{id}` for a draft, random for history | `collection`, `docId`, `kind`, `data`, `by`, `createdAt` | Server |

`src/content/collections.ts` is the full list of editable fields, with which are required and their limits. The server checks against the same list.

## Reservations

| Collection | Document ID | Required fields | Points to |
| --- | --- | --- | --- |
| `enquiries` | Random, plus `reference` such as `ENQ-2612-XXXXXX` | `kind`, `status`, `name`, `phone`, `email`, `guestId` | `guests`, `rooms`, `bookings` |
| `bookings` | `DS-YYMM-XXXXXX` | `status`, `guestId`, `arrival`, `departure`, `lines[]`, `total`, `received`, `refunded`, `balance`, `paymentStatus`, `history[]` | `guests`, `rooms`, `enquiries` |
| `roomInventory` | `{roomId}_{date}` | `roomId`, `date`, which physical rooms are held and by what | `bookings` |
| `bookingKeys` | Request key | Stops a repeated request making a second booking | `bookings` |
| `guests` | Built from the phone number | `name`, `phone`, `email` | |
| `payments` | Random | `bookingId`, `type`, `amount`, `method`, `date`, `recordedBy` | `bookings` |
| `followUps` | Random | `guestId`, `done`, due date, note | `guests` |

Confirming, moving or cancelling a stay changes the booking and all its `roomInventory` nights in one transaction. If any night is taken, nothing is written. That is what stops double booking, so never edit `roomInventory` by hand.

## Staff and system

| Collection | Document ID | Purpose |
| --- | --- | --- |
| `admins` | Firebase user ID | `role` and `active`. Read on every staff request |
| `users` | Firebase user ID | Last sign-in |
| `activityLogs` | Random | Who did what. No passwords, tokens or guest details |
| `notifications` | Random | Portal alerts, by role |
| `signals/operations` | Fixed | A timestamp that tells open staff screens to refresh. Active staff can read it |
| `rateLimits` | Hash | Counters. The visitor's address is hashed, and old rows are deleted by `expiresAt` |

## Files

| Path | Access |
| --- | --- |
| `dream-stays/_incoming/{uid}/` | An editor can add to their own folder. Nobody can read it |
| `dream-stays/{folder}/...` | Public only when the file's own metadata says `visibility=published` |

The server checks the real file type, builds WebP copies 320 to 2400 pixels wide, and keeps the original private.

## Indexes

`firestore.indexes.json` holds three: content history, inventory by room and date, and alerts by role and time. All other queries use the automatic single-field indexes.
