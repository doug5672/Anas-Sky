# Anas Sky — Urania's Mirror zodiac swap

The 12 zodiac constellation artworks are replaced with **Urania's Mirror**
(Sidney Hall, London 1824–25, public domain). The two Dippers and Orion keep
their existing Stellarium art. Nothing else changes — no behavior changes to
tapping, glow, zodiac stepping, galaxies, planet photos, or anything else.

## Deploy — replace these files in the repo (root = repo root)

| This file | Repo path |
|---|---|
| `app.js` | `app.js` |
| `sw.js` | `sw.js` |
| `art/aquarius.webp` | `art/aquarius.webp` |
| `art/aries.webp` | `art/aries.webp` |
| `art/cancer.webp` | `art/cancer.webp` |
| `art/capricornus.webp` | `art/capricornus.webp` |
| `art/gemini.webp` | `art/gemini.webp` |
| `art/leo.webp` | `art/leo.webp` |
| `art/libra.webp` | `art/libra.webp` |
| `art/pisces.webp` | `art/pisces.webp` |
| `art/sagittarius.webp` | `art/sagittarius.webp` |
| `art/scorpius.webp` | `art/scorpius.webp` |
| `art/taurus.webp` | `art/taurus.webp` |
| `art/virgo.webp` | `art/virgo.webp` |

`art-urania.zip` is the same 12 art files in one zip for easy download.
Do **not** touch `art/orion.webp`, `art/ursa-major.webp`,
`art/ursa-minor.webp` — they are unchanged.

`sw.js` is now `anas-sky-v15` (was v14). The cached art filenames are
unchanged, so only the version string changed. The service worker is
network-first for same-origin files, so the new art reaches the phone on the
next online load after deploy.

## What changed in code

- `app.js`: only the `ART` table (comment + 12 zodiac entries: new anchor
  triples and image widths). `Ori`/`UMa`/`UMi` entries are byte-identical.
  No other line changed — verified by diff against the previous
  (galaxies) build. `index.html` is unchanged.
- `sw.js`: version bump only (`anas-sky-v14` → `anas-sky-v15`).
- Red night mode needs no new files: `loadArt()` builds the red-tinted
  copies at runtime from each image via `tintRed()`, exactly as before.

## Anchor table

`[image x, image y, HIP]` — each figure is positioned by a 3-anchor affine
transform (`triTransform()`). All 36 HIP numbers exist in
`data/stars.6.json` (verified against the catalog's feature ids, 36/36).

| Sign | Plate | Star 1 | Star 2 | Star 3 |
|---|---|---|---|---|
| Aries | 16 | Hamal (α) — [425, 39, 9884] | Mesarthim (γ) — [492, 127, 8832] | ε Ari — [215, 93, 13914] |
| Taurus | 17 | Elnath (β) — [77, 38, 25428] | Tianguan (ζ) — [34, 160, 26451] | λ Tau — [383, 295, 18724] |
| Gemini | 18 | Castor (α) — [167, 155, 36850] | Pollux (β) — [81, 243, 37826] | Alhena (γ) — [367, 522, 31681] |
| Cancer | 19 | Asellus Borealis (γ) — [215, 291, 42806] | ι Cnc — [202, 131, 43103] | Acubens (α) — [132, 507, 44066] |
| Leo | 20 | Regulus (α) — [402, 326, 49669] | Denebola (β) — [54, 293, 57632] | Algieba (γ) — [374, 189, 50583] |
| Virgo | 21 | Spica (α) — [287, 347, 65474] | Vindemiatrix (ε) — [350, 76, 63608] | Zavijava (β) — [570, 186, 57757] |
| Libra | 22 | Zubeneschamali (β) — [274, 92, 74785] | Zubenelgenubi (α) — [400, 246, 72622] | Zubenelhakrabi (υ) — [181, 223, 76333] |
| Scorpio | 23 | Antares (α) — [210, 320, 80763] | Dschubba (δ) — [288, 204, 78401] | Shaula (λ) — [42, 468, 85927] |
| Sagittarius | 24 | Alnasl (γ) — [576, 280, 88635] | Nunki (σ) — [423, 221, 92855] | Albaldah (π) — [379, 144, 94141] |
| Capricornus | 25 | Deneb Algedi (δ) — [133, 150, 107556] | Dabih (β) — [538, 127, 100345] | Prima Giedi (α¹) — [560, 86, 100027] |
| Aquarius | 26 | Sadalmelik (α) — [348, 84, 109074] | Sadalsuud (β) — [459, 157, 106278] | c2 Aqr — [99, 360, 114341] |
| Pisces | 27 | Alrescha (α) — [40, 345, 9487] | γ Psc — [526, 326, 114971] | φ Psc — [171, 87, 5742] |

Each anchor was read off a 50px grid overlay, refined by centroid, and
verified with marked zooms (crosshair dead-center on the star) plus a fit
cross-check against other stars in the figure.

## Sources / licenses

- **Urania's Mirror** — Sidney Hall, London 1824–25. High-res Library of
  Congress scans restored by Adam Cuerden, via Wikimedia Commons
  (Category:Urania's Mirror). **Public domain.** Zodiac = Plates 16–27,
  verified from the file descriptions on Commons.
- Unchanged art (Dippers, Orion): Stellarium western sky culture, by
  Johan Meuris, **CC BY-SA 4.0**.
- Cutouts: cropped tightly around each figure (card borders, titles,
  neighboring constellations and labels cut out as far as possible) and
  background-removed to transparent RGBA WebP. Hand colours preserved.
  A few small star labels printed *on* the figures themselves remain
  (e.g. "Zuben Es Chimalli" on Libra's pans, "Antares vel Cor Scorpii"
  across Scorpio's body, "Giedi"/"Dabih" on Capricornus) — removing them
  would cut the figure. Faint dashed constellation-boundary lines remain
  on some plates.

## Test results

| Check | Result |
|---|---|
| `node --check` app.js | PASS |
| `node --check` sw.js | PASS |
| All 36 anchor HIPs in `data/stars.6.json` | PASS (36/36) |
| Anchor transform check (`check_anchors.py`, triangle-err < 0.15, all line stars inside image) | 11 OK, 1 WARN (see Libra note) |
| 12 new files valid RGBA WebP, all four corners transparent | PASS (12/12) |
| File sizes | PASS (73–124 KB each, all < 300 KB) |
| `art/` filenames match `ART` entries and sw.js cache list | PASS (15/15, 0 missing) |
| Diff vs previous build: only `ART` table + sw version changed | PASS |
| `index.html` unchanged | PASS |
| Unchanged art files (orion, ursa-major, ursa-minor) byte-identical | PASS |
| Behavior code intact (verified by diff + code read): star tap shows art at 0.95 with glow; zodiac hidden until a real star tap; Dippers/Orion faint silhouettes at 0.10; planet tap shows photo card; galaxies chip works; `select()`/tap/stepping logic untouched | PASS |

Anchor triangle errors: Ari 0.059, Tau 0.028, Gem 0.072, Cnc 0.008,
Leo 0.074, Vir 0.013, Lib 0.079, Sco 0.079, Sgr 0.008, Cap 0.007,
Aqr 0.028, Psc 0.026 (threshold 0.15). Scales 0.043–0.088 deg/px —
no extreme scale, skew, or flip beyond the one noted below.

## Known caveats — check on the phone

- **Libra (WARN, not an error):** τ Lib projects to (168, 587), outside
  the 640×459 frame. The three anchors are the only Libra stars with
  visible centers in this cutout — σ, υ and τ simply aren't drawn in it
  (pixel analysis confirms no star pixels below y=417). The anchors were
  **not** moved to force a pass. The figure itself is positioned correctly
  by its three anchors; only the far southern stars fall outside the crop.
- **Scorpio's plate is mirrored** relative to the other plates
  (transform det-sign −). The affine transform handles it; no flipping
  was applied to the image.
- **1825 plates have local schematic distortion** away from the anchors:
  Taurus — Aldebaran sits ~15px off the fit; Gemini — Tejat/Propus at the
  raised foot are 25–30px off; Sagittarius — bow/head/chest fit within
  ~13px but the horse's back/legs are a different patch (Rukbat/Arkab
  ~40px off the fit); Aquarius — stream stars (Hydor, b1) sit 10–20px
  off; Pisces — northern-fish head stars sit ~10–15px off. The anchor
  triangles themselves are consistent (errors above), so figures sit on
  their anchor stars; accuracy degrades toward the figure extremities.
- **Alignment is not claimed verified by any harness check** — only an
  on-device check confirms the art sits on the real stars. Please check
  on the phone after deploying.

## File md5s (delivered files)

- app.js — `e1eb4dff4a60fbc95a9684ea0f9dd061`
- sw.js — `5bd2b201dff8a7ef3e336eaba3a2441c`
- art/aquarius.webp — `d9fb90cb49c1c78d81d17925bd359d53`
- art/aries.webp — `68617c77b5c72ff86f79c2509f10faef`
- art/cancer.webp — `db5377a45522b63c971a1fdaa7436f81`
- art/capricornus.webp — `37a5a4ed7f7c5f1aa7a6c85c9615540f`
- art/gemini.webp — `da4834de18d0bef198ca6c8ecb86927e`
- art/leo.webp — `ff199364e376b3769531674de2298b84`
- art/libra.webp — `77bdbe7651347891910bac9429f7c301`
- art/pisces.webp — `b9421086c54384f94fc53b0611e3e860`
- art/sagittarius.webp — `e477dad235c795cf0237a48bb0ced6cb`
- art/scorpius.webp — `9ae80395b27bb09178bb71e8fce3cf1a`
- art/taurus.webp — `0e65155a75a6af6a7b37d324cfeb1dfc`
- art/virgo.webp — `25b5f18c634e56083c1f1e7c393c20e8`
