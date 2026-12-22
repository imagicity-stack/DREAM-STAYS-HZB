# Test results

Run on 22 December 2026, on Linux with Node.js 22, against the Firebase **emulators** and a production build (`next build`, `next start`). No live Firebase, Vercel, Resend or WhatsApp account was used.

## Automated tests

| Suite | Result | Covers |
| --- | --- | --- |
| `npm test` | 20 of 20 | Dates, rates, offers, tax, permissions |
| `npm run test:rules` | 9 of 9 | Strangers and each role against Firestore and Storage directly |
| `npm run test:integration` | 17 of 17 | Eight people confirming two rooms at once: exactly two succeed. Moving, cancelling, blocks, refunds, repeated requests |
| `npm run test:http` | 16 of 16 | 33 staff routes tried by all four roles and by a visitor. CSRF, other origins, sign-out, removed staff, drafts, reviews, flooding |
| Type check | Clean | |
| Lint | 0 errors, 4 warnings | Three deliberate full page loads around sign-in, one note about React Hook Form |
| Clean copy, `npm ci`, build | Passed | |
| `npm audit --omit=dev` | 0 known problems | Development tools report some moderate ones, which do not ship |

## Checked in a real browser (Chromium)

These were driven by a script that is not in the repository.

- Upload, crop, publish, replace and restore a photo, each checked in a separate visitor session. A draft photo stayed private and a photo in use could not be deleted.
- Enquiry, WhatsApp draft, conversion, confirmation, refused overlap, part payment, calendar, balances and cancellation.
- An open staff screen showed a new enquiry without a reload.
- 11 public addresses at 360, 390, 768, 1024, 1440 and 1920 pixels, and a phone held sideways: no sideways scroll, one main heading each, no script errors.
- Seven staff pages at 390 pixels: no sideways scroll.
- Phone menu and photo viewer by keyboard. First-visit opening. Reduced motion: no running animation and no hidden text.

## With Firebase unreachable

- Pages already built still open.
- The availability check and enquiry return an error in about 12 seconds. The guest's text stays in the form.
- A staff booking shows "Nothing was saved" and the form keeps its contents.
- With no Firebase settings at all, the site opens, forms refuse at once, and the sign-in page says Firebase is not connected.

## Lighthouse 13

Headless Chromium on the same machine as the server, so network delay is far lower than on the internet. Default mobile throttling unless marked. Most photo slots were empty. **Measure again on the live address with real photographs.**

| Page | Performance | Accessibility | Best practices | SEO |
| --- | --- | --- | --- | --- |
| Home, production mode, mobile | 96 | 100 | 100 | 100 |
| Home, production mode, desktop | 100 | 100 | 100 | 100 |
| Home, preview mode, mobile | 92 | 100 | 100 | 69 |
| Booking, preview mode, mobile | 94 | 100 | 100 | 66 |
| Room (measured before the last speed fixes), preview mode, mobile | 100 | 100 | 100 | 66 |

Preview SEO is low by design, because previews tell search engines to stay away.

## Not checked yet

| Item | Needs |
| --- | --- |
| Sign-in with Google, password emails | Live Firebase project |
| App Check | reCAPTCHA Enterprise key |
| Index building and rules on the live project | Live Firebase project |
| Enquiry emails | Resend account and a verified domain |
| WhatsApp on a real phone | The owner's number |
| Backup and restore | Live project on the Blaze plan |
| Vercel preview and production | Vercel project and variables |
| Safari, Firefox and real phones | Devices |
| Screen reader | A person |

## Known limits

- A wrong password is refused by Firebase before it reaches this site, so the activity log shows sign-ins and refused accounts, not wrong passwords.
- Videos are stored as uploaded. There is no conversion.
- SVG uploads are refused, because they can carry scripts.

## Needed from the owner

1. Real photographs, with permission from anyone recognisable in them
2. Room names, number of rooms, beds, guest limits and rates
3. Which amenities truly exist today
4. Phone, WhatsApp, email, address, map link and coordinates
5. Check-in and check-out times
6. Tax rate, confirmed by an accountant
7. Privacy policy, terms, cancellation policy and house rules, approved
8. Destination facts and travel times, checked
9. The domain, and the names and roles of staff
10. Logo files, if there is a logo. A typed wordmark stands in
