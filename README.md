# Anas Sky — planet photos in the detail card

Tapping a planet (or the Sun / Moon) now shows its NASA photo at the top of the
detail card. Built on the v8 (military-time) `app.js`.

## Deploy — copy these into the repo (doug5672/Anas-Sky), then commit + push

| File in this folder | Repo path |
|---|---|
| `app.js` | `app.js` (replace) |
| `sw.js` | `sw.js` (replace) |
| `planets/mercury.jpg` | `planets/mercury.jpg` (new folder) |
| `planets/venus.jpg` | `planets/venus.jpg` |
| `planets/earth.jpg` | `planets/earth.jpg` |
| `planets/mars.jpg` | `planets/mars.jpg` |
| `planets/jupiter.jpg` | `planets/jupiter.jpg` |
| `planets/saturn.jpg` | `planets/saturn.jpg` |
| `planets/uranus.jpg` | `planets/uranus.jpg` |
| `planets/neptune.jpg` | `planets/neptune.jpg` |
| `planets/sun.jpg` | `planets/sun.jpg` |
| `planets/moon.jpg` | `planets/moon.jpg` |

Nothing else changes: `index.html` and `style.css` are untouched. The photos are
the NASA public-domain images from the earlier `anas-sky-planet-images` folder
(1000px JPEGs, ~1.35 MB total).

After deploy, the service worker is v14, so the phone picks up the new
`app.js`/`sw.js` and the photos on the next online load; the old v13 cache is
deleted automatically. No service-worker version bump is needed beyond this one.

## What changed in app.js

- New `BODY_IMG` map (by lowercase body name) → `planets/<name>.jpg`. Covers
  all 9 bodies that get a card: Sun, Moon, Mercury, Venus, Mars, Jupiter,
  Saturn, Uranus, Neptune. `earth.jpg` ships and is cached but has no card —
  Earth is never tapped in the sky.
- New `cardImg()` helper: creates one `<img id="cardImg">` once, inserted at
  the top of the `#card` sheet (full width, max 180px tall, rounded corners).
- `select()` sets the photo for Sun/Moon/planet taps and hides it for stars,
  deep-sky objects and the ISS, so no stale photo ever shows on another card.
- If a photo fails to load, `onerror` hides the image and the card still shows
  all its text. Tapping another body re-shows the image with the new photo.

## What changed in sw.js

- Version `anas-sky-v13` → `anas-sky-v14`.
- All 10 `planets/*.jpg` paths added to the precache list, so the photos work
  offline like the constellation art.

## Bug found and fixed while building this (please read)

The v7/v8 `app.js` had a broken `select()`: the `} else {` before the
star-tap code was lost in the v7 refactor, so the star code was merged into
the planet branch. In practice that meant:

- Tapping a planet **threw an error and no card opened at all** (the planet
  ring still lit, because that line runs before the crash).
- Tapping a star **opened an empty card** (no title, no fact).

This build restores the `} else {` exactly as it was in v6, so planet taps
open their card (now with photo) and star taps show the star name again.
No other behavior was changed. If v7/v8 is still live on the phone, this
deploy fixes those two tap bugs as well — worth a quick tap on a planet and
a star after deploying to confirm.

## Tests — 96/96 passed

Harness: `/tmp/test-planet-cards.cjs` (`node --check` on both JS files plus a
Node `vm` run of `app.js` against a DOM stub, calling the real `select()`).

- Static: `BODY_IMG` covers all 9 card bodies with the right paths; `sw.js`
  is v14 and caches all 10 images; all 10 files exist and are valid JPEGs;
  both JS files parse.
- Functional: every body tap shows the right title + photo + alt text with
  exactly one `<img>` in the card; star tap shows the star name and hides the
  photo; DSO tap hides the photo; a simulated load error hides the photo but
  keeps the card text, and the next tap recovers; Sun below the horizon still
  gets its photo.

## Possible follow-up (not built)

In red night mode the photos still show in full color and are fairly bright.
If that bothers you at night, the fix is a red tint on the card photo (the
app already does this for constellation art with `tintRed`). Say the word
and it can be added the same way.
