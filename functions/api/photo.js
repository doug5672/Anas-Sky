// Anas Sky — /api/photo (Cloudflare Pages Function) — real aircraft photo for the Poster (free, no key)
// Exact tail/hex via Planespotters; similar type+livery via Wikimedia Commons.
// Anas Sky — /api/photo core logic (shared by Vercel / Pages / Worker variants)
// Finds a REAL photograph for the Poster:
//  1. Exact aircraft (by tail, then by ADS-B hex) via the Planespotters public photo API.
//  2. Aircraft identity resolved from the hex via adsbdb (free, no key): its own photo when it
//     has one, plus the corrected registration (retried on Planespotters), manufacturer and
//     type name — so the similar-photo fallback works even when the caller sent no type.
//  3. Otherwise a similar aircraft — same type + airline livery — via Wikimedia Commons.
// Returns {found:false} when none exists; the Poster then keeps its realistic illustration.
const PHOTO_UA = "AnasSky/1.0 (+https://anas-sky.vercel.app/)";
async function planespottersPhoto(kind, value) {
  try {
    const r = await fetch("https://api.planespotters.net/pub/photos/" + kind + "/" + encodeURIComponent(value), { headers: { "User-Agent": PHOTO_UA, "Accept": "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    const p = j && j.photos && j.photos[0];
    if (!p) return null;
    const src = (p.thumbnail_large && p.thumbnail_large.src) || (p.thumbnail && p.thumbnail.src);
    if (!src) return null;
    return { found: true, match: "exact", src: src, link: p.link || "", photographer: p.photographer || "", source: "Planespotters" };
  } catch (e) { return null; }
}
async function adsbdbAircraft(hex) {
  try {
    const r = await fetch("https://api.adsbdb.com/v0/aircraft/" + encodeURIComponent(String(hex).toUpperCase()), { headers: { "User-Agent": PHOTO_UA, "Accept": "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    const a = j && j.response && j.response.aircraft;
    if (!a) return null;
    return { reg: a.registration || "", type: a.type || "", icaoType: a.icao_type || "", manufacturer: a.manufacturer || "", photo: a.url_photo || "", thumb: a.url_photo_thumbnail || "" };
  } catch (e) { return null; }
}
function stripTags(s) { return String(s || "").replace(/<[^>]*>/g, "").trim(); }
async function commonsPhoto(query) {
  try {
    const u = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=" + encodeURIComponent(query + " filetype:bitmap") + "&gsrnamespace=6&gsrlimit=10&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=1000";
    const r = await fetch(u, { headers: { "User-Agent": PHOTO_UA, "Accept": "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    const pages = j && j.query && j.query.pages ? Object.values(j.query.pages) : [];
    const scored = [];
    for (const pg of pages) {
      const ii = pg.imageinfo && pg.imageinfo[0];
      if (!ii || !ii.thumburl) continue;
      if (ii.width && ii.width < 500) continue;
      if (!/\.(jpe?g|png)$/i.test(pg.title || "")) continue;
      let score = (pg.index || 99);
      if (/interior|cockpit|panel|unfinished|construction|seat|engine detail|winglet/i.test(pg.title || "")) score += 50;
      scored.push({ score: score, pg: pg, ii: ii });
    }
    scored.sort((a, b) => a.score - b.score);
    for (const c of scored) {
      const em = c.ii.extmetadata || {};
      return { found: true, match: "similar", src: c.ii.thumburl, link: c.ii.descriptionurl || "", photographer: stripTags(em.Artist && em.Artist.value), license: (em.LicenseShortName && em.LicenseShortName.value) || "", source: "Wikimedia Commons", title: c.pg.title || "" };
    }
  } catch (e) {}
  return null;
}
async function findPhoto(prm) {
  const reg = (prm.reg || "").trim(), hex = (prm.hex || "").trim();
  const airline = (prm.airline || "").trim(), tn = (prm.typename || "").trim() || (prm.type || "").trim();
  if (reg) { const p = await planespottersPhoto("reg", reg); if (p) return p; }
  if (hex) { const p = await planespottersPhoto("hex", hex); if (p) return p; }
  let db = null;
  if (hex) {
    db = await adsbdbAircraft(hex);
    if (db) {
      if (db.photo) return { found: true, match: "exact", src: db.photo, link: "", photographer: "", source: "adsbdb" };
      if (db.reg && db.reg.toUpperCase() !== reg.toUpperCase()) { const p = await planespottersPhoto("reg", db.reg); if (p) return p; }
    }
  }
  const tries = [];
  if (airline && tn) tries.push(airline + " " + tn);
  if (db && db.manufacturer && db.type) {
    tries.push(db.manufacturer + " " + db.type);
    tries.push(db.type);
    const noApos = (db.manufacturer + " " + db.type).replace(/['\u2019]/g, "");
    if (noApos !== db.manufacturer + " " + db.type) tries.push(noApos);
  }
  if (tn) { tries.push(tn + " airliner"); tries.push(tn); }
  if (prm.type && prm.type.trim() && prm.type.trim() !== tn) tries.push(prm.type.trim());
  if (db && db.icaoType && db.icaoType !== tn) tries.push(db.icaoType);
  const seen = new Set();
  for (const t of tries) { if (!t || seen.has(t)) continue; seen.add(t); const p = await commonsPhoto(t); if (p) return p; }
  return { found: false };
}

export async function onRequest(ctx) {
  const u = new URL(ctx.request.url);
  const out = await findPhoto({ reg: u.searchParams.get("reg") || "", hex: u.searchParams.get("hex") || "", airline: u.searchParams.get("airline") || "", typename: u.searchParams.get("typename") || "", type: u.searchParams.get("type") || "" });
  return Response.json(out, { headers: { "cache-control": out.found ? "public, max-age=86400" : "public, max-age=3600" } });
}
