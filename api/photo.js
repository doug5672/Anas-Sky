// Anas Sky — /api/photo (Vercel) — real aircraft photo for the Poster (free, no key)
// Exact tail/hex via Planespotters; similar type+livery via Wikimedia Commons.
// Anas Sky — /api/photo core logic (shared by Vercel / Pages / Worker variants)
// Finds a REAL photograph for the Poster:
//  1. Exact aircraft (by tail, then by ADS-B hex) via the Planespotters public photo API.
//  2. Otherwise a similar aircraft — same type + airline livery — via Wikimedia Commons.
// Returns {found:false} when neither exists; the Poster then keeps its drawn plane.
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
function stripTags(s) { return String(s || "").replace(/<[^>]*>/g, "").trim(); }
async function commonsPhoto(query) {
  try {
    const u = "https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrsearch=" + encodeURIComponent(query + " filetype:bitmap") + "&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=1000";
    const r = await fetch(u, { headers: { "User-Agent": PHOTO_UA, "Accept": "application/json" } });
    if (!r.ok) return null;
    const j = await r.json();
    const pages = j && j.query && j.query.pages ? Object.values(j.query.pages) : [];
    pages.sort((a, b) => (a.index || 99) - (b.index || 99));
    for (const pg of pages) {
      const ii = pg.imageinfo && pg.imageinfo[0];
      if (!ii || !ii.thumburl) continue;
      if (ii.width && ii.width < 700) continue;
      if (!/\.jpe?g$/i.test(pg.title || "")) continue;
      const em = ii.extmetadata || {};
      return { found: true, match: "similar", src: ii.thumburl, link: ii.descriptionurl || "", photographer: stripTags(em.Artist && em.Artist.value), license: (em.LicenseShortName && em.LicenseShortName.value) || "", source: "Wikimedia Commons", title: pg.title || "" };
    }
  } catch (e) {}
  return null;
}
async function findPhoto(prm) {
  const reg = (prm.reg || "").trim(), hex = (prm.hex || "").trim();
  const airline = (prm.airline || "").trim(), tn = (prm.typename || "").trim() || (prm.type || "").trim();
  if (reg) { const p = await planespottersPhoto("reg", reg); if (p) return p; }
  if (hex) { const p = await planespottersPhoto("hex", hex); if (p) return p; }
  if (tn) {
    const tries = [];
    if (airline) tries.push(airline + " " + tn);
    tries.push(tn + " airliner");
    tries.push(tn);
    const seen = new Set();
    for (const t of tries) { if (seen.has(t)) continue; seen.add(t); const p = await commonsPhoto(t); if (p) return p; }
  }
  return { found: false };
}

export default async function handler(req, res) {
  const q = req.query || {};
  const out = await findPhoto({ reg: q.reg || "", hex: q.hex || "", airline: q.airline || "", typename: q.typename || "", type: q.type || "" });
  res.setHeader("Cache-Control", out.found ? "public, max-age=86400" : "public, max-age=3600");
  return res.status(200).json(out);
}
