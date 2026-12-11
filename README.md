# Anas Sky — Round 2 (Dec 11, 2026)

Built and tested **59/59** in the node harness
(`~/workspace/goals/anas-sky-star-tracker/hidden_files/test-round-2.mjs`).

## ⚠️ DEPLOY THIS WHOLE SET — IT CARRIES TWO ROUNDS

This folder contains **both** the Tools rework (Dec 11, ~11:15am, tested 48/48)
**and** round 2 below. The Tools rework was **never deployed**, so deploying
only some of these files leaves the live app half-old. **Deploy all 4 files.**

## ⚠️ THE LIVE index.html IS STILL THE OLD v5 FILE

The live site is still serving the old v5 `index.html` (it still shows the dead
Align / Reset Align / Event reminders / Freeze buttons, "Clean" instead of
"Clear", and no Galaxies chip). **This new `index.html` MUST be deployed** —
without it, the Layers/Tools split, the red dot, the new Light up order, and
the Galaxies chip will not appear, even though app.js/sw.js are new.

## Deploy mapping (all 4 files go at the repo root, doug5672/Anas-Sky)

| File | Deploy to | md5 |
|---|---|---|
| `app.js` | repo root `app.js` (replaces) | `e058d65665a07e3787780bd52d7276a2` |
| `index.html` | repo root `index.html` (replaces — **this is the critical one**) | `6b18fddc9c0cfb627f5a83d081ab61fa` |
| `style.css` | repo root `style.css` (replaces) | `3f8e9ec6baffaa9c1757976e86c0490c` |
| `sw.js` | repo root `sw.js` (replaces, **v17**) | `d279bfeb31927b8026ba3503359f9f3e` |

No other files change: `art/` and `planets/` stay as they are. After deploying,
hard-refresh on the phone (the service worker cache is bumped to v17, but a
stale v5 index.html in the browser cache is the usual culprit if the new UI
doesn't show).

## What's new in round 2

1. **No below-horizon limits anywhere.** Dimming is now the only distinction
   for anything under the horizon — nothing is hidden or untappable for it.
   Stars are tappable below the horizon (the card already says "below
   horizon"); star name labels and Stars-chip rings draw dimmed below it;
   constellation labels and zodiac locator dots draw dimmed below it; the
   Milky Way band draws below it. DSO labels and planet labels/rings already
   worked below the horizon and are unchanged.
2. **ISS trail, extended.** The dashed gold trail now draws its below-horizon
   part dimmed, and adds **5 minutes of past trail** (positions −5 min to now,
   every 30s, drawn dimmer than the future trail) so you can see where it's been.
3. **Zodiac pick shows the art.** Picking a sign from the Zodiac dropdown now
   sets `artCon`, so the Urania art appears — the same as tapping a star in
   that sign. (Previously artCon was only set by a real star tap.)
4. **Light up row order** (replaces the Tools rework order): Best, ISS, Moon,
   Planets, Rise/Set, Zodiac, Stars, Galaxies, Deep sky, Milky Way, All, Clear.
5. **Dropdown items toggle.** Tapping the already-lit planet or sign in the
   Planets/Zodiac menu turns it off again (chip off, menu closes). The Off row
   is still there too.
6. **Everything tappable regardless of layer state.** The hit test no longer
   depends on the DSO/ISS layers being on: `pick()` projects DSO positions on
   demand and re-propagates the ISS position on demand, so a galaxy or the ISS
   can be tapped with its layer off. Drawing stays gated (markers only draw
   when the layer is on) — only the hit test is layer-independent.
7. **Ground shading.** The area below the horizon line is filled with a very
   dark tint (`rgba(10,14,24,0.55)` normal mode; dark-red equivalent in red
   mode) so the sky/ground split reads at a glance. Drawn right after the
   background, before stars and objects. Absent when Clear is on.
8. **Star labels by zoom.** Name labels now follow field-of-view tiers:
   - Wide views (**fov ≥ 80°**): only the brightest names, **mag < 0.0**
   - Medium views (**60° ≤ fov < 80°**): **mag < 1.0**
   - Zoomed in (**fov < 60°**): **mag < 1.9** (as before)
   (The old fov < 95° gate is kept.)
9. **Red mode is now a red dot.** The bottom-bar "Red" text button is a small
   circular dot (~34px): filled bright red when red mode is on, dim red
   outline when off. Same id (`btnRed`) and handler; labelled for
   accessibility.
10. **Layers sheet split in two.** Layers keeps only the Light up row (+ the
    Planets/Zodiac dropdown). Time, Find, Sky controls (Calibrate compass),
    Dark skies, and the location line move to a second sheet with its own
    bottom-bar button named **"Tools"** — that name is the assistant's
    proposal; Doug has not explicitly approved it. New ids `btnTools2` /
    `tools2`. Bottom bar is now: Tonight, Layers, Tools, Point, Red dot.
    Opening one sheet closes the others.
11. **Arrows closer to center.** Arrow distance reduced from k = 0.40 to
    k = 0.28 (0.28/0.23/0.18/0.13 by slot), so arrows sit ~56% down to ~26%
    of the way toward the edge instead of ~80% — clearly visible instead of
    hiding at/off the edge behind the bottom bar or sheets.
12. **Service worker v16 → v17.**

Also fixed while in there: the All handler now clears `artCon` too (a lit
sign's art previously stayed on screen after tapping All).

## Not in this round (unchanged)

Urania zodiac art and anchors; `art/` and `planets/` folders; Point/Drag
labels; red-tinted planet photos (undecided); Follow/Explore rename
(undecided); Tiangong/Hubble; eclipses; Latin names; sensor auto-switch;
Drag-mode tap freeze (not investigated here).

## Still to confirm on the phone

- A tapped zodiac figure sits on its stars, especially **Libra** (known anchor
  warning from the Urania swap — τ Lib falls outside the crop).
- The new Tools sheet, red dot, ground shading, and ISS past trail look right
  on the Pixel.
