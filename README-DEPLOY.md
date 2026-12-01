# Anas Sky — Standalone (no Muse)

Live flight wall you host yourself for free. Server proxy fetches ADS-B, so Safari does NOT show FEED DOWN.

## What's new in this update — the Avioframe restyle
The whole wall is restyled after Avioframe (avioframe.com): **"The sky above your home."** Clean black gallery feel like their black-case displays, big light type you can read from across the room, nothing cluttered. Every feature from before still works exactly the same — this is a new look, plus two new things (journey + sized radar planes):

- **Poster is the gallery piece:** one flight featured large and centred — airline livery chip drawn big, a large drawn aircraft, huge flight number, route, and altitude / speed / distance as three quiet stat blocks. The ranked **Closest 5** sit calmly underneath.
- **Board is a split-flap board:** black tiles, white monospace letters, flight numbers in amber — like an airport departure board, minus the noise.
- **Radar is a dark scope over a dark street map:** the OpenStreetMap tiles are darkened so the map reads at night, rings are quiet white, and flights are **real plane shapes, not dots — each plane is drawn at the size of the real aircraft**: very large / widebody types biggest, narrowbodies medium, regional jets and business jets smaller, small GA planes and helicopters smallest. The size class (Widebody, Narrowbody, Regional, Business jet, Small aircraft, Helicopter…) is also written on each flight card.
- **Tap a plane → its journey:** every flight detail sheet now has an **"Its journey"** timeline — **where it's been** (filed origin, plus the path this wall has actually watched, drawn as a mini track map with an altitude profile, how many nm it's been followed, and when it was first seen), **where it is now**, and **where it's going next** (filed destination, nm to go, and a rough time-to-go at its current speed). The free route data publishes only the current leg, so instead of guessing an onward flight, the sheet links the aircraft's **FlightAware tail history** ("Aircraft history — where this plane has been"), which lists its earlier flights and next scheduled leg. The wall now remembers an hour of track points per aircraft (one every 10 seconds) to draw that path.
- **Feed and Alerts keep the same calm panel:** Feed = quiet editorial cards; Alerts = the same black panel with colour only where it means something (red = emergency/ground stop, amber = delays, green = all clear). All alerts are still tappable for detail and source links.
- **Logo:** the header logo and the app / home-screen icon are the same image — a realistic photographic side profile of an Airbus A380 (nose left) in a blue sky with clouds, a blonde dachshund wearing a captain’s hat looking out of the captain’s cockpit window, and ANAS SKY in bold yellow (`public/logo.png`; icon sizes in `icon-192.png` / `icon-512.png` / `apple-touch-icon.png`).

## What's inside
- `public/` — the wall: Poster, Radar, Board, Feed, Alerts. Flights refresh every 10 seconds; the Alerts disruption feeds refresh every 60 seconds.
- `public/logo.png` — the Anas Sky logo: realistic photographic side profile of an Airbus A380 (nose left) in a blue sky with clouds, a blonde dachshund wearing a captain’s hat looking out of the captain’s cockpit window (not on the tail), and ANAS SKY in bold yellow. `public/icon-192.png`, `public/icon-512.png` and `public/apple-touch-icon.png` are the same logo, sized for app / home-screen icons.
- `functions/api/flights.js`, `functions/api/disruptions.js`, `functions/api/diversions.js`, `functions/api/route.js`, `functions/api/geocode.js` — Cloudflare Pages Functions (recommended)
- `api/flights.js`, `api/disruptions.js`, `api/diversions.js`, `api/route.js`, `api/geocode.js` + `vercel.json` — Vercel alternative
- `worker/` — standalone Cloudflare Worker version of the same API (all five endpoints)
- Quick locations: Astoria, 1 Vanderbilt (40.75298, -73.97853), JFK, LaGuardia — plus the address box and 📍 Me button next to them
- Airline logos on Poster / Board / Feed / Alerts (Google Flights logo CDN on a white name chip, initials badge fallback), tail number shown where ADS-B provides it (`r` field).
- Map: Leaflet + OpenStreetMap tiles (free, no API key). Address lookup: OpenStreetMap Nominatim via `/api/geocode` (free, no API key).

## Alerts — now all major flight disruptions
The Alerts tab is no longer just squawks near you. It has three live sections, and every item shows **what** it is, **where / which flights or airports** it affects, and **why**:

1. **Diversions & emergencies near where you are looking** (ADS-B every 10 s + `/api/diversions` scan every 60 s) — squawk 7700/7600/7500 emergencies, holding detection, and possible diversions. Diversion scope is the two rules below; **no route is hard-coded** (that DC → Boston example from earlier was only an example):
   - **Local — any route near the selected location:** `/api/diversions` scans 250 nm around the location you are viewing (Astoria, 1 Vanderbilt, JFK, LaGuardia, or a custom spot) and flags any flight — whatever its origin/destination — that is descending below 18,000 ft, well off its direct origin→destination line (route via adsbdb), and still far from its destination. A normal arrival or cruise overflight does not flag.
   - **Major — anywhere:** the same checks run on a US-wide scan (8 regional ADS-B sweeps, ~5,000 aircraft), plus a global emergency-squawk sweep. A nationwide hit is only listed in the **Major diversions — anywhere** section when it is major: an emergency squawk, a widebody/heavy aircraft (747, 777, A350, A380, etc.), or a route that uses a major airport (JFK, LAX, ORD, ATL, DFW and similar). Each major card says why it counts as major.
2. **Major disruptions nationwide — FAA NAS Status** (`/api/disruptions` proxies `nasstatus.faa.gov/api/airport-events`): ground stops, ground delay programs (with average/maximum delay), airport closures (partial GA-only closures are labeled "partial, per FAA" with the FAA's own wording), and major arrival/departure delays of 45+ minutes. Smaller delays are counted at the bottom, not listed.
3. **Severe weather affecting flights — National Weather Service** (`api.weather.gov/alerts/active`): active alerts for the selected location, plus nationwide Severe/Extreme aviation-relevant warnings (tornado, severe thunderstorm, hurricane/tropical storm, winter storm, blizzard, ice storm, high/extreme wind, snow squall).

**All-clear is honest:** if all three sources answer and find nothing, the panel shows a green "✅ All clear". If a source is unreachable, the panel says that feed is unavailable — a failed feed is never displayed as an all-clear, and no disruptions are ever faked.

**About cancellations:** there is **no free live feed that lists individual cancelled flights**, so Anas Sky does not list individual cancellations. Mass cancellations appear through their cause — FAA ground stops and ground delay programs in section 2. For one specific flight, check the airline's app/site.

## Option A — Cloudflare Pages (recommended, free)
1. Go to cloudflare.com → Sign up (free) → Workers & Pages → Create → Pages → Upload assets.
2. Name it `anas-sky`. Upload this whole folder — keep `public/` contents as the site root? Easiest: in Pages upload, upload a zip where `index.html`, `logo.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `manifest.webmanifest` are at the top level AND keep the `functions/` folder at top level. This package is laid out for that: copy everything from `public/` to the zip root, plus keep `functions/` as-is.
3. Deploy. Open `https://anas-sky.<your-subdomain>.pages.dev`
4. Test the flight feed: open `https://anas-sky.<...>.pages.dev/api/flights?lat=40.75298&lon=-73.97853&dist=25` — you should see JSON with `"ac": [...]`, not an error.
5. Test the diversion feed: open `https://anas-sky.<...>.pages.dev/api/diversions?lat=40.7722&lon=-73.9301` — you should see JSON with `"ok": true`, a `scanned` block, and `local` / `major` arrays (either array may be empty at a quiet moment — that is a real result, not an error). Change the lat/lon and the `local` list changes with the location you pass.
6. Test the disruption feed: open `https://anas-sky.<...>.pages.dev/api/disruptions?lat=40.7722&lon=-73.9301` — you should see JSON with `"faa": {"ok": true, ...}` and `"wx": {"ok": true, ...}`. The `disruptions` / `alerts` arrays may be empty on a quiet day — that is a real all-clear, not an error.
7. If the JSON tests work, the wall will show LIVE, not FEED DOWN.

## Option B — Vercel (free)
1. Go to vercel.com → Sign up (free) → Add New Project.
2. Drag/upload this folder, or push it to a free GitHub repo and Import it.
3. Framework: Other. Output directory: `public`. Keep `api/` at project root.
4. Deploy. Test `/api/flights?lat=40.7722&lon=-73.9301&dist=25`, `/api/disruptions?lat=40.7722&lon=-73.9301` and `/api/diversions?lat=40.7722&lon=-73.9301` the same way.

## Put it on iPad / Pixel 9 Pro
- iPad Safari: open your deployed URL → Share → Add to Home Screen → name it **Anas Sky** → Add. Icon is the A380 logo: blue sky, dachshund captain in the cockpit window, ANAS SKY in bold yellow. Settings → Display & Brightness → Auto-Lock → Never, and leave it plugged in for wall use.
- Pixel 9 Pro Chrome: open URL → ⋮ menu → Add to Home screen / Install app.
- Works in portrait and landscape on both — layout is responsive, Radar resizes by orientation.

## Notes / limits
- Data: adsb.lol first, adsb.fi backup, OpenSky in the Worker version. Disruptions: FAA NAS Status + National Weather Service. All free, no API key. FAA and NWS are fetched by your server proxy (the FAA feed sends no CORS headers, so a browser cannot read it directly — same reason the old browser-only wall said FEED DOWN).
- Logos: if a logo file is missing, an initials badge shows instead — the flight is still listed.
- Diversion detection is a heuristic, not an official airline diversion feed. The `/api/diversions` scan can take ~10 seconds (it sweeps the US and checks routes for the strongest candidates) — the panel refreshes it every 60 seconds, and a flag can take 1–2 refreshes to appear.
- FAA coverage is US airports only — that is all the FAA publishes. NWS coverage is the US.
- Do not open `index.html` as a local file — it must be hosted, so `/api/flights` and `/api/disruptions` exist.

## Updating (you already deployed this once — same steps)
You deployed the earlier version by importing the GitHub repo into Vercel, and it is live at anas-sky.vercel.app. To update it with this new package:

1. Unzip this package.
2. In your GitHub repo, replace the files with the ones from this package, keeping the same layout: `public/` contents in `public/`, the five files in `api/` (lowercase `api` — flights, disruptions, diversions, route, **geocode**), `vercel.json` in the root. (The `functions/` and `worker/` folders are only for Cloudflare — harmless to keep, Vercel ignores them.)
   - On GitHub's web UI you can upload files folder by folder; to replace a file, open it → pencil → paste, or upload with the same name and it will overwrite.
   - The files that changed most: `public/index.html`, `public/logo.png`, `public/apple-touch-icon.png`, `public/icon-192.png`, `public/icon-512.png`, `public/manifest.webmanifest`, plus the **new** `api/geocode.js` and the geocode rewrite in `vercel.json`.
3. Commit. Vercel redeploys automatically from the commit (Framework: Other, Output Directory: `public` — already set from your first deploy).
4. Test the new address lookup: open `https://anas-sky.vercel.app/api/geocode?q=Astoria, Queens` — you should see JSON with `lat` / `lon`. Then open the site, hard-refresh once (the old version may be cached), and check: Poster shows **Closest 5**, the Quick bar has the **address box** and **📍 Me**, Radar shows the **street map**, and tapping any flight or alert opens details.
5. On the iPad: if the home-screen icon still shows the old logo, delete the old Anas Sky home-screen shortcut and Add to Home Screen again from the updated site.

Change location defaults in `public/index.html` (`LOCS`), redeploy the same way — no build step.
