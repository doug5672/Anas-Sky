# Anas Sky — Round 3 (Dec 12, 2026)

Rise/Set label stagger. Doug: "The sunset rise sometimes overlap is there a
way to stop that or have one higher up" → "Ok let's build that sky."

## Deploy — only 2 files

Replace these two files at the **repo root** (doug5672/Anas-Sky), then deploy
as usual (GitHub → Vercel):

| File | Goes to | md5 |
|---|---|---|
| `app.js` | repo root `app.js` | `43903a51492d46abf20b64803a626661` |
| `sw.js` | repo root `sw.js` | `c41529389dcdf18129a8630701db3154` |

`index.html` and `style.css` are **unchanged** from Round 2 (md5-verified:
index.html `6b18fddc9c0cfb627f5a83d081ab61fa`, style.css
`3f8e9ec6baffaa9c1757976e86c0490c`) — no need to redeploy them. Nothing in
`art/`, `planets/`, `data/`, or `lib/` changed either.

Base: Round 2 (live, sw v17). This round bumps the service worker to **v18**
so phones pick up the new app.js.

## What changed

Only the Rise/Set horizon labels (`if (hl.rise)` draw block in app.js):

- Before: every label sat at the same height above (rise) or below (set) its
  horizon tick, centered on the tick — labels collided whenever two bodies
  rose/set at similar azimuths.
- Now: visible markers are collected, sorted by label left edge, and each
  label gets the lowest vertical **tier** where it clears the labels already
  placed there (widths measured with `ctx.measureText`, 11px system-ui).
  Rise labels stack **up** from the horizon, set labels stack **down**, 14px
  per tier. Each tick lengthens (16 + 14·tier px) so it still reaches its
  label.
- Tier 0 is pixel-identical to before (rise baseline horizon−22, set baseline
  horizon+30), so well-separated labels don't move at all.
- Tiers are capped so a label can't be pushed off the top of the screen
  (rise baseline stays ≥ 20px) or into the bottom bar (set baseline stays
  ≤ H−64); a label that would need a higher tier sits at the highest allowed
  one.
- Colors, font, label text ("rises Mars 19:40"), and on-screen culling are
  unchanged. Nothing else in the app was touched.

## Tests — 26/26 passed

Node harness with DOM/canvas/Astronomy stubs:
`~/workspace/goals/anas-sky-star-tracker/hidden_files/test-round-3.mjs`

- Clustered rise labels (azimuths 1° apart) stagger to tiers 0/1/2 stacking
  up; clustered set labels stagger down the same way.
- Well-separated labels all stay on tier 0 at the old height.
- Rise + set at the same azimuth both stay tier 0 (opposite sides).
- Ticks reach their labels at every tier.
- Top cap: horizon near screen top → stagger stops at tier 1, nothing drawn
  above baseline 20px. Bottom cap: horizon low → set labels clamp clear of
  the bottom bar.
- Culling unchanged; layer off draws nothing.
- Worst case: all six rise markers clustered stack to six tiers, no overlap.
- Regression spot-checks: dropdowns open/pick/toggle, zodiac pick sets art,
  All/Clear, arrow position, Tonight render, Best, other chips.
- The full Round 2 harness also still passes 58/59 against this build — the
  one failure is its old "sw v17" assertion, expected now that sw is v18.

Not verified: on-device look on Doug's Pixel (label spacing with real font
metrics, tick crossing lower labels in a deep stack). Doug's phone check is
the ground truth, as always.
