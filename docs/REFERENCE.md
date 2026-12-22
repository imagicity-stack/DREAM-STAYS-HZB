# How the reference video shaped the design

The reference is an 18.5 second motion reel for a studio brand. It is a video, not a website, so it shows no menu, scrolling or pointer behaviour. Those parts are our own. We took its grid, pacing and framing, and none of its branding, copy or photos.

| Time | What happens | On this site | Timing | On touch |
| --- | --- | --- | --- | --- |
| 0:00 to 0:00.6 | Dashed guides with dots at each crossing push outward around a stacked, narrow wordmark | First-visit opening. The guides then stay as the grid behind the hero, story and footer | Reel about 0.4 s, site 0.9 s | Same |
| 0:01.0 | A small location label appears | Location label in the hero | Fades in after the headline | Same |
| 0:01.3 to 0:02.2 | One photo grows, then seven fan out from it | Gallery heading fan | Follows the scroll | Shown already open |
| 0:02.2 to 0:02.9 | The stack staggers up and down | Uneven gallery grid | Still | Two uneven columns |
| 0:03.3 to 0:04.5 | Checkerboard, photos top left and bottom right | Our Story, with the text in the empty cells | Photo reveal 1.3 s | Stacked, photos keep to opposite edges |
| 0:04.5 to 0:07.9 | The grid breathes while the centre cell fills | Hero guides move to new positions for each slide | 1.5 s, slow finish | Same |
| 0:08.0 | The whole frame flips colour at once | Rooms, booking and footer change hard from ivory to forest, with no fade | Instant | Same |
| 0:08.9 to 0:12.6 | The centre cell opens wide | The framed view that grows to fill the screen before "Beyond Your Stay" | Follows the scroll over 1.3 screens | A full-width photo |
| 0:12.6 to 0:13.2 | A three-line headline arrives one word at a time, 0.15 s apart | Section headings rise line by line, 0.095 s apart | 1.15 s each | Same |
| 0:13.2 to 0:18.5 | Grid, object and wordmark settle into a closing frame | Large wordmark in the footer | Still | Same |

**Easing.** The reel starts fast and settles slowly. The site uses `cubic-bezier(0.16, 1, 0.3, 1)` for arrivals and `cubic-bezier(0.76, 0, 0.24, 1)` for curtains and guides. Movements run about 1.5 to 2 times slower than the reel, because a homestay should feel calm and a guest has to read.

**Type.** The reel uses a narrow, heavy sans in capitals. The site keeps the narrow shape and tight lines, but in Instrument Serif with an italic turn. DM Sans carries reading text.

**Space and crops.** One idea per screen, large empty cells and hard square corners. Photos use the shapes in the brief.

**Left out on purpose.** The rotating chair and other cut-out objects, because Dream Stays has no such photos and the brief rules out invented ones. The dark red, because the brief sets the palette.

**Reduced motion.** With that setting on, the opening, fan, growing frame, drift and slide changes do not run. All content is visible at once.
