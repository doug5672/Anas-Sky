(() => {
"use strict";
const $ = id => document.getElementById(id);
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const CDN = "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/";
const FILES = { stars: "stars.6.json", names: "starnames.json", cons: "constellations.json", lines: "constellations.lines.json", mw: "mw.json", bounds: "constellations.bounds.json" };
const DIRS = ["N","NE","E","SE","S","SW","W","NW"];
const dir8 = az => DIRS[Math.round(az / 45) % 8];
const PLANETS = ["Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune"];
const FACTS = {
  moon: "Earth's only natural satellite, about 384,000 km away.",
  sun: "Never look at the Sun directly.",
  mercury: "The smallest planet and closest to the Sun, so it only shows near dawn or dusk.",
  venus: "The brightest planet, wrapped in thick clouds. Often called the evening or morning star.",
  mars: "The red planet. Its color comes from iron oxide on the surface.",
  jupiter: "The largest planet. Even small binoculars show its four big moons.",
  saturn: "Famous for its rings, which a small telescope can show.",
  uranus: "Faint and blue-green. Binoculars or a telescope are needed to see it.",
  neptune: "The most distant planet. A telescope is needed to see it.",
  sirius: "The brightest star in the night sky, about 8.6 light-years away.",
  canopus: "The second brightest star, a bright giant in the southern sky.",
  arcturus: "A red-orange giant about 37 light-years away.",
  vega: "A blue-white star about 25 light-years away.",
  capella: "A bright pair of yellow giants, about 43 light-years away.",
  rigel: "A blue supergiant roughly 860 light-years away, the foot of Orion.",
  procyon: "A close neighbor, about 11.5 light-years away.",
  betelgeuse: "A red supergiant in Orion's shoulder, hundreds of light-years away.",
  altair: "A fast-spinning star about 17 light-years away.",
  aldebaran: "The orange eye of Taurus, about 65 light-years away.",
  spica: "A blue-white star about 250 light-years away in Virgo.",
  antares: "A red supergiant, the heart of Scorpius.",
  pollux: "The brighter of the Gemini twins, about 34 light-years away.",
  castor: "The other Gemini twin, actually a system of six stars.",
  fomalhaut: "A lonely bright star about 25 light-years away.",
  deneb: "A distant supergiant, thousands of light-years away, in Cygnus.",
  regulus: "The heart of Leo, about 79 light-years away.",
  polaris: "The North Star. It barely moves while the sky turns around it."
};
// Planet photos (NASA, public domain; see CREDITS.md) for the detail card,
// bundled locally in planets/ and cached by the service worker.
const BODY_IMG = {
  sun: "planets/sun.jpg", moon: "planets/moon.jpg",
  mercury: "planets/mercury.jpg", venus: "planets/venus.jpg", mars: "planets/mars.jpg",
  jupiter: "planets/jupiter.jpg", saturn: "planets/saturn.jpg",
  uranus: "planets/uranus.jpg", neptune: "planets/neptune.jpg"
};
// The <img> at the top of the detail card, created once and reused. It is hidden
// for stars, deep-sky objects and the ISS, and hidden on load error so the card
// still shows all its text if an image is missing.
let cardImgEl = null;
function cardImg() {
  if (cardImgEl) return cardImgEl;
  const img = document.createElement("img");
  img.id = "cardImg";
  img.onerror = () => { img.style.display = "none"; };
  $("cardHead").insertBefore(img, $("cardHead").firstChild);
  cardImgEl = img;
  return img;
}
const PAL = {
  normal: { star:[255,255,255], line:"rgba(140,230,190,0.30)", hi:"rgba(225,255,238,0.95)", label:"rgba(185,195,225,0.65)", horizon:"rgba(120,200,140,0.55)", ground:"rgba(10,14,24,0.55)", planet:"#9fd8ff", moon:"#fff4c4", sun:"#ffd24d", text:"#e8ecf8", target:"#ffd24d", tap:"#3fd2ff" },
  red:    { star:[255,80,60], line:"rgba(170,30,20,0.40)", hi:"rgba(255,110,90,0.95)", label:"rgba(200,60,50,0.7)", horizon:"rgba(180,40,30,0.6)", ground:"rgba(24,4,2,0.55)", planet:"#ff7a66", moon:"#ff9a88", sun:"#ff7a66", text:"#ff6a5a", target:"#ff3b2e", tap:"#ff8a7a" }
};

// Real star colors from the B-V color index in stars.6.json: blue-white for
// hot stars (Rigel), gold/orange for cool giants (Arcturus, Betelgeuse).
// Saturation is capped so the sky stays tasteful; red mode ignores this.
const BV_RAMP = [
  [-0.4, 168, 188, 255], [-0.15, 188, 205, 255], [0.0, 214, 226, 255],
  [0.3, 242, 244, 255], [0.6, 255, 244, 214], [1.0, 255, 222, 168],
  [1.4, 255, 205, 150], [1.8, 255, 198, 150], [2.2, 255, 190, 145]
];
function bvColor(bv) {
  if (!isFinite(bv)) return "255,255,255";
  const R = BV_RAMP;
  if (bv <= R[0][0]) return R[0].slice(1).join(",");
  for (let i = 1; i < R.length; i++) {
    if (bv <= R[i][0]) {
      const a = R[i - 1], b = R[i], k = (bv - a[0]) / (b[0] - a[0]);
      return [1, 2, 3].map(j => Math.round(a[j] + (b[j] - a[j]) * k)).join(",");
    }
  }
  return R[R.length - 1].slice(1).join(",");
}

const S = {
  obs: null, date: new Date(), M: [1,0,0,0,1,0,0,0,1],
  n: 0, ra: null, dec: null, mag: null, ids: null, eqj: null, enu: null, scx: null, scy: null,
  names: {}, cons: [], verts: null, venu: null, vscr: null, bodies: [],
  mode: "point", az: 180, alt: 35, fov: 65, red: false,
  fwd: [0,1,0], up: [0,0,1], tf: [0,1,0], tu: [0,0,1], haveSensor: false, gotReading: false, autoDrag: false,
  locLocked: false, locNote: "New York default", dataReady: false, locReady: false, splashDone: false, calibYaw: 0, calibrating: false, rawTf: null, rawTu: null, tonightAt: 0, pickAt: 0, seenName: null, best30Pick: null, conPick: null, pickTleAt: 0, sel: null, hiCon: -1, artCon: -1, hiPlanet: null, glow: 0, target: null, dirty: true, started: false, tonightOpen: false, findIndex: [],
  hl: { planets: false, moon: false, stars: false, clear: false, rise: false, dso: false, galaxies: false, mw: false, iss: false, zodiac: false },
  dsoList: [], mwLevels: null, mwEqj: null, mwEnu: null, starCol: null,
  phaseAngle: {}, ringTilt: 0, jmoons: [], dwarfs: [], satPoleEnu: [0, 0, 1], satrec: null, tleAt: 0, iss: null, issPath: [], issPast: [], issPasses: null, issPassAt: 0, tgRec: null, tgTleAt: 0, tg: null, tgPath: [], tgPast: [], boundsEqj: null, boundsEnu: null, boundsSegs: null,
  tOff: 0, rs: [], rsAt: 0, rsDirty: true, moonIll: 0, toast: "", toastUntil: 0, last: 0
};

const cv = $("sky"), ctx = cv.getContext("2d");
let W = 0, H = 0, F = 1, dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const bar = $("bottombar"), barH = bar ? bar.offsetHeight : 0;
  cv.style.bottom = barH + "px"; cv.style.height = Math.max(0, innerHeight - barH) + "px";
  W = cv.clientWidth || innerWidth; H = cv.clientHeight || Math.max(0, innerHeight - barH);
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
  S.dirty = true;
}
addEventListener("resize", resize); resize();

const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm = a => { const l = Math.hypot(a[0],a[1],a[2]) || 1; return [a[0]/l,a[1]/l,a[2]/l]; };
const qRot = (q, v) => {
  const qv = [q[0],q[1],q[2]], w = q[3];
  const t = cross(qv, v).map(x => 2*x), c = cross(qv, t);
  return [v[0]+w*t[0]+c[0], v[1]+w*t[1]+c[1], v[2]+w*t[2]+c[2]];
};

function basis() {
  let f, u;
  if (S.mode === "point" && S.gotReading) {
    f = S.fwd; u = S.up;
  } else {
    const az = S.az * D2R, al = S.alt * D2R;
    f = [Math.cos(al)*Math.sin(az), Math.cos(al)*Math.cos(az), Math.sin(al)];
    const r = [Math.cos(az), -Math.sin(az), 0];
    u = cross(r, f);
  }
  f = norm(f); u = norm([u[0]-f[0]*dot(u,f), u[1]-f[1]*dot(u,f), u[2]-f[2]*dot(u,f)]);
  const r = cross(f, u);
  return { f, u, r };
}

function toEnu(vx, vy, vz, out, i) {
  const M = S.M;
  out[3*i]   = -(M[3]*vx + M[4]*vy + M[5]*vz);
  out[3*i+1] =   M[0]*vx + M[1]*vy + M[2]*vz;
  out[3*i+2] =   M[6]*vx + M[7]*vy + M[8]*vz;
}
const eqjVec = (raRad, decRad) => [Math.cos(decRad)*Math.cos(raRad), Math.cos(decRad)*Math.sin(raRad), Math.sin(decRad)];
function eqjToEnuVec(v) { const o = new Float64Array(3); toEnu(v[0], v[1], v[2], o, 0); return [o[0], o[1], o[2]]; }
const altAz = e => ({ alt: Math.asin(Math.max(-1, Math.min(1, e[2]))) * R2D, az: (Math.atan2(e[0], e[1]) * R2D + 360) % 360 });
// Screen polygon for one side of the horizon. The horizon is a straight
// line in this projection, so clipping the screen rect by that line is
// exact at any roll — unlike assuming the ground is at the bottom.
function horizonClip(B, keepAbove) {
  if (Math.hypot(B.r[2], B.u[2]) < 1e-6) return (B.f[2] >= 0) === keepAbove ? [[-4,-4],[W+4,-4],[W+4,H+4],[-4,H+4]] : [];
  const rect = [[-4,-4],[W+4,-4],[W+4,H+4],[-4,H+4]];
  const side = q => B.r[2] * (q[0] - W / 2) - B.u[2] * (q[1] - H / 2) + F * B.f[2];
  const out = [];
  for (let i = 0; i < rect.length; i++) {
    const a = rect[i], b = rect[(i + 1) % rect.length], sa = side(a), sb = side(b);
    const ina = keepAbove ? sa >= 0 : sa <= 0, inb = keepAbove ? sb >= 0 : sb <= 0;
    if (ina) out.push(a);
    if (ina !== inb) { const k = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
  }
  return out;
}
const setHTML = (el, h) => { if (el && el._h !== h) { el._h = h; el.innerHTML = h; return true; } return false; };
function maybeHideSplash() {
  if (S.splashDone || !S.dataReady || !S.locReady) return;
  S.splashDone = true;
  const el = $("splash"); if (!el) return;
  // Bar visibly completes to 100% first, then the splash fades into the app.
  el.classList.add("finishing");
  setTimeout(() => { el.classList.add("done"); setTimeout(() => el.remove(), 450); }, 280);
}

function updateSky() {
  if (!S.n) return;
  const t = Astronomy.MakeTime(S.date);
  let rot;
  if (Astronomy.Rotation_EQJ_HOR) rot = Astronomy.Rotation_EQJ_HOR(t, S.obs);
  else rot = Astronomy.CombineRotation(Astronomy.Rotation_EQJ_EQD(t), Astronomy.Rotation_EQD_HOR(t, S.obs));
  const c = [[1,0,0],[0,1,0],[0,0,1]].map(e => Astronomy.RotateVector(rot, new Astronomy.Vector(e[0],e[1],e[2],t)));
  S.M = [c[0].x,c[1].x,c[2].x, c[0].y,c[1].y,c[2].y, c[0].z,c[1].z,c[2].z];
  for (let i = 0; i < S.n; i++) toEnu(S.eqj[3*i], S.eqj[3*i+1], S.eqj[3*i+2], S.enu, i);
  if (S.verts) for (let i = 0; i < S.verts.length / 3; i++) toEnu(S.verts[3*i], S.verts[3*i+1], S.verts[3*i+2], S.venu, i);
  S.bodies = ["Sun","Moon"].concat(PLANETS).map(name => {
    const eq = Astronomy.Equator(name, t, S.obs, false, true);
    const v = eqjVec(eq.ra * 15 * D2R, eq.dec * D2R), e = eqjToEnuVec(v);
    return { name, enu: e, ra: eq.ra, dec: eq.dec, dist: eq.dist, ...altAz(e) };
  });
  S.moonIll = Astronomy.Illumination("Moon", t).phase_fraction;
  // True-phase geometry: phase angle (Sun-body-Earth) for the Moon and the
  // inner planets, Saturn's ring tilt, and Jupiter's four big moons.
  try {
    ["Moon", "Venus", "Mercury"].forEach(n => { const pa = Astronomy.Illumination(n, t).phase_angle; if (isFinite(pa)) S.phaseAngle[n] = pa; });
    const rt = Astronomy.Illumination("Saturn", t).ring_tilt; if (isFinite(rt)) S.ringTilt = rt;
    S.satPoleEnu = eqjToEnuVec(eqjVec(40.589 * D2R, 83.537 * D2R));
    if (Astronomy.JupiterMoons && S.jmoons.length) {
      const jm = Astronomy.JupiterMoons(t), jb = S.bodies.find(b => b.name === "Jupiter");
      const jv = eqjVec(jb.ra * 15 * D2R, jb.dec * D2R).map(x => x * (jb.dist || 5));
      S.jmoons.forEach(m => {
        const o = jm[m.key]; if (!o) return;
        // Moon offsets are in AU from Jupiter's center (EQJ). Spacing is
        // exaggerated x6 so the moons clear Jupiter's disc at phone zoom;
        // the arrangement (order, side, relative spacing) is tonight's real one.
        m.enu = eqjToEnuVec(norm([jv[0] + o.x * 6, jv[1] + o.y * 6, jv[2] + o.z * 6]));
        Object.assign(m, altAz(m.enu));
      });
    }
  } catch (e) {}
  S.dsoList.forEach(d => { toEnu(d.v[0], d.v[1], d.v[2], d.tmp, 0); d.enu = [d.tmp[0], d.tmp[1], d.tmp[2]]; Object.assign(d, altAz(d.enu)); });
  (S.dwarfs || []).forEach(d => { try { d.enu = dwarfEnu(d, S.date); Object.assign(d, altAz(d.enu)); } catch (e) {} });
  if (S.mwEnu) for (let i = 0; i < S.mwEqj.length / 3; i++) toEnu(S.mwEqj[3*i], S.mwEqj[3*i+1], S.mwEqj[3*i+2], S.mwEnu, i);
  if (S.boundsEnu && S.hl.zodiac) for (let i = 0; i < S.boundsEqj.length / 3; i++) toEnu(S.boundsEqj[3*i], S.boundsEqj[3*i+1], S.boundsEqj[3*i+2], S.boundsEnu, i);
  if (S.hl.iss && (S.satrec || S.tgRec)) { try { updateIss(); } catch (e) {} }
  if (S.hl.rise && (S.rsDirty || Math.abs(S.date.getTime() - S.rsAt) > 600000)) { try { updateRiseSet(); } catch (e) {} S.rsDirty = false; }
  S.dirty = true;
}

const nowDate = () => new Date(Date.now() + S.tOff * 60000);
const clock = d => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function updateRiseSet() {
  const t = Astronomy.MakeTime(S.date), out = [];
  ["Moon"].concat(PLANETS.slice(0, 5)).forEach(name => {
    [[+1, "rise"], [-1, "set"]].forEach(([d, kind]) => {
      const r = Astronomy.SearchRiseSet(name, S.obs, d, t, 1); if (!r) return;
      const eq = Astronomy.Equator(name, r, S.obs, true, true), hz = Astronomy.Horizon(r, S.obs, eq.ra, eq.dec, "normal");
      out.push({ name, kind, az: hz.azimuth, t: clock(r.date) });
    });
  });
  S.rs = out; S.rsAt = S.date.getTime();
}
function toast(msg) { S.toast = msg; S.toastUntil = Date.now() + 3000; S.dirty = true; setTimeout(() => { S.dirty = true; }, 3100); }
const fmtT = d => d ? d.date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) : "none";
function moonPhaseName(a) {
  const n = ["New Moon","Waxing crescent","First quarter","Waxing gibbous","Full Moon","Waning gibbous","Last quarter","Waning crescent"];
  return n[Math.round(a / 45) % 8];
}

// Astronomical night (Sun 18 degrees down): exact math via SearchAltitude.
function darknessTimes() {
  const noon = new Date(S.date); noon.setHours(12, 0, 0, 0);
  const t0 = Astronomy.MakeTime(noon);
  const start = Astronomy.SearchAltitude("Sun", S.obs, -1, t0, 1, -18);
  const end = start ? Astronomy.SearchAltitude("Sun", S.obs, +1, start, 1.5, -18) : null;
  return { start: start ? start.date : null, end: end ? end.date : null };
}
// Sky-darkness estimate (approx.): distance to the nearest big metro center
// mapped to a Bortle class. No light-pollution dataset ships with the app,
// so this is a rough guide, labeled as such.
const METROS = [[40.71,-74.01],[42.36,-71.06],[39.95,-75.17],[38.91,-77.04],[41.88,-87.63],[34.05,-118.24],[37.77,-122.42],[47.61,-122.33],[39.74,-104.99],[32.78,-96.80],[29.76,-95.37],[33.75,-84.39],[25.76,-80.19],[33.45,-112.07],[43.65,-79.38],[51.51,-0.13],[48.86,2.35],[35.68,139.69],[-33.87,151.21]];
function bortleEstimate(lat, lon) {
  let best = 1e9;
  METROS.forEach(([la, lo]) => {
    const dLat = (lat - la) * 111, dLon = (lon - lo) * 111 * Math.cos(lat * D2R);
    best = Math.min(best, Math.hypot(dLat, dLon));
  });
  if (best < 15) return "Bortle 8–9 (city sky)";
  if (best < 40) return "Bortle 7 (bright suburb)";
  if (best < 80) return "Bortle 5–6 (suburb)";
  if (best < 150) return "Bortle 4 (rural fringe)";
  return "Bortle 3 or darker (rural)";
}
// Aurora watch: NOAA SWPC planetary K-index forecast. The row only appears
// when the forecast is genuinely NYC-relevant (KP >= 7); any failure is
// silent — no permanent "aurora unlikely" noise.
let auroraCache = null;
function auroraCall(rows, nowMs) {
  // NOAA format: [{time_tag: "2026-12-15T15:00:00" (UTC, no suffix), kp, observed}]
  if (!Array.isArray(rows)) return null;
  let first = null, max = 0;
  rows.forEach(r => {
    const t = Date.parse(String(r.time_tag) + "Z"), kp = parseFloat(r.kp);
    if (!isFinite(t) || !isFinite(kp)) return;
    if (t < nowMs - 3 * 3600000 || t > nowMs + 36 * 3600000) return;
    if (kp > max) max = kp;
    if (kp >= 7 && first == null) first = t;
  });
  return first != null ? { at: new Date(first), kp: max } : null;
}
let auroraGen = 0, auroraFlight = null;
async function renderAurora() {
  const slot = $("auroraSlot"); if (!slot) return;
  const gen = ++auroraGen;
  try {
    if (!auroraCache || Date.now() - auroraCache.at > 1800000) {
      if (!auroraFlight) auroraFlight = (async () => {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
        try { const r = await fetch("https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json", { signal: ctl.signal });
          if (r.ok) auroraCache = { at: Date.now(), rows: await r.json() }; } finally { clearTimeout(to); auroraFlight = null; }
      })();
      await auroraFlight;
    }
    if (gen !== auroraGen || !auroraCache) return; // superseded reply / keep last good
    const call = auroraCall(auroraCache.rows, S.date.getTime());
    if (call) slot.innerHTML = `<div class="row"><span>Aurora possible</span><span class="mid up">KP ${Math.round(call.kp)}</span><span class="r up">look north after ${clock(call.at)}</span></div>`;
  } catch (e) { /* silent */ }
}

// Seen log (local only): name -> {at, count}. Marked from the info card.
function seenLog() { try { return JSON.parse(localStorage.getItem("seenLog") || "{}"); } catch (e) { return {}; } }
function renderSeen() {
  const log = seenLog(), names = Object.keys(log).sort((a, b) => log[b].at - log[a].at);
  const sec = $("seenSection"); if (sec) sec.classList.toggle("hidden", !names.length);
  if (!names.length) { setHTML($("seenBody"), ""); return; }
  const ago = at => { const d = Math.floor((Date.now() - at) / 86400000); return d <= 0 ? "today" : d === 1 ? "yesterday" : d + "d ago"; };
  setHTML($("seenBody"), names.map(n =>
    `<button class="row rowbtn" data-seen="${n.replace(/"/g, "&quot;")}"><span>✓ ${n}</span><span class="mid dim">${log[n].count > 1 ? "×" + log[n].count + " · " : ""}${ago(log[n].at)}</span><span class="r dim">${new Date(log[n].at).toLocaleDateString([], { month: "short", day: "numeric" })}</span></button>`).join(""));
}
function updateSeenBtn() {
  const b = $("btnSeen"); if (!b) return;
  b.style.display = S.seenName ? "" : "none";
  const log = seenLog(), seen = S.seenName && log[S.seenName];
  b.textContent = seen ? "Seen ✓ " + new Date(seen.at).toLocaleDateString([], { month: "short", day: "numeric" }) + " — tap to unmark" : "Mark seen";
  b.classList.toggle("on", !!seen);
}
// Darkness strip: next 12 hours on the same axis as the cloud bars above
// it, so the two read as one merged strip. Caption carries the sunset /
// fully-dark / sunrise facts — no separate duplicate rows below.
let darkTlKey = "";
function renderDarkTimeline() {
  const el = $("darkTimeline"); if (!el || !S.obs) return;
  const key = S.date.toDateString() + "|" + S.obs.latitude.toFixed(2) + "|" + Math.floor(S.date.getTime() / 1800000);
  if (key === darkTlKey) return; darkTlKey = key;
  const start = Math.floor(S.date.getTime() / 3600000) * 3600000;
  let mid = "", right = "";
  try {
    const dk = darknessTimes();
    if (dk.start) mid = "Dark " + clock(dk.start) + (dk.end ? "–" + clock(dk.end) : "");
    const ss = Astronomy.SearchRiseSet("Sun", S.obs, -1, Astronomy.MakeTime(S.date), 1);
    const sr = Astronomy.SearchRiseSet("Sun", S.obs, +1, Astronomy.MakeTime(S.date), 1);
    const next = [ss && ["Sunset ", ss.date], sr && ["Sunrise ", sr.date]].filter(Boolean)
      .sort((x, y) => x[1] - y[1])[0];
    if (next) right = next[0] + clock(next[1]);
    if (!mid) mid = "No full darkness tonight";
  } catch (e) {}
  const mEl = $("stripMid"), rEl = $("stripRight");
  if (mEl && mEl.textContent !== mid) mEl.textContent = mid;
  if (rEl && rEl.textContent !== right) rEl.textContent = right;
  let cells = "";
  for (let i = 0; i < 24; i++) {
    const ms = start + i * 1800000, alt = sunAltAt(new Date(ms));
    const cls = alt > 0 ? "tl-day" : alt > -6 ? "tl-civil" : alt > -12 ? "tl-naut" : alt > -18 ? "tl-astro" : "tl-dark";
    const now = Math.abs(S.date.getTime() - (ms + 900000)) < 900000;
    cells += `<span class="tl-cell ${cls}${now ? " tl-now" : ""}" title="${clock(new Date(ms))}"></span>`;
  }
  setHTML(el, `<div class="tl-strip">${cells}</div>`);
}

function renderTonight(force) {
  if (!S.obs || !window.Astronomy) return;
  // Heavy recompute at most once a minute (or when forced by opening /
  // time travel / a new location); the 15 s tick only refreshes the
  // countdown text, so the panel never flashes or resets under a finger.
  const nowMs = Date.now();
  if (!force && nowMs - S.tonightAt < 60000) { tickCountdowns(); return; }
  S.tonightAt = nowMs;
  const sheet = $("tonight"), scroll = sheet ? sheet.scrollTop : 0;
  const t = Astronomy.MakeTime(S.date), el = $("tonightBody");
  const ph = Astronomy.MoonPhase(t), ill = Astronomy.Illumination("Moon", t).phase_fraction;
  const mr = Astronomy.SearchRiseSet("Moon", S.obs, +1, t, 1), ms = Astronomy.SearchRiseSet("Moon", S.obs, -1, t, 1);
  // Sunset / fully-dark / Moon facts live once, in the merged strip caption
  // and the Moon row below — no duplicate rows eating the first screen.
  setHTML(el, '<div id="auroraSlot"></div>');
  // Reserve the weather row with its final right-hand fact already in place,
  // so the score landing never shoves the planets down.
  const scoreEl = $("skyScore");
  if (scoreEl && !scoreEl._h) scoreEl.innerHTML =
    `<div class="row"><span>Sky score</span><span class="mid dim"></span><span class="r dim">${bortleEstimate(S.obs.latitude, S.obs.longitude).split(" (")[0]}</span></div>`;
  const prow = (name, label, mid, right, cls) =>
    `<button class="row rowbtn" data-find-body="${name}"><span>${label}</span><span class="mid dim">${mid}</span><span class="r ${cls}">${right}</span></button>`;
  let h = prow("Moon", "Moon", `${moonPhaseName(ph)} ${Math.round(ill * 100)}%`,
    `↑${fmtT(mr)} ↓${fmtT(ms)}`, "");
  S.bodies.filter(b => PLANETS.includes(b.name)).forEach(b => {
    const bino = (b.name === "Uranus" || b.name === "Neptune") ? " (optics)" : "";
    let mag = "";
    try { const m = Astronomy.Illumination(b.name, t).mag; if (isFinite(m)) mag = "mag " + m.toFixed(1); } catch (e) {}
    if (b.alt > 0) h += prow(b.name, b.name + bino, mag, `${Math.round(b.alt)}° up · ${dir8(b.az)}`, "up");
    else {
      const r = Astronomy.SearchRiseSet(b.name, S.obs, +1, t, 1);
      const mid = r ? `<span data-countdown="${r.date.getTime()}">${fmtCountdown(r.date.getTime() - S.date.getTime())}</span>` : mag;
      h += prow(b.name, b.name + bino, mid, r ? `rises ${fmtT(r)}` : "not up today", "dim");
    }
  });
  setHTML($("planetBody"), h);
  renderPickCards(force); renderScore(); renderEvents(); renderIss(); renderAurora(); renderDarkTimeline(); renderSeen();
  $("locLine").textContent = `Location: ${S.obs.latitude.toFixed(2)}, ${S.obs.longitude.toFixed(2)} · ${S.locNote}`;
  if (sheet) sheet.scrollTop = scroll;
  tickCountdowns();
}
function fmtCountdown(ms) {
  if (ms <= 0) return "now";
  const m = Math.round(ms / 60000);
  if (m < 60) return "in " + m + " min";
  const h = Math.floor(m / 60);
  return "in " + h + "h " + String(m % 60).padStart(2, "0") + "m";
}
function tickCountdowns() {
  document.querySelectorAll("[data-countdown]").forEach(el => {
    const txt = fmtCountdown(+el.dataset.countdown - S.date.getTime());
    if (el.textContent !== txt) el.textContent = txt;
  });
}
// Tonight rows are tappable: same gold arrow/target as Find.
function findBody(name) {
  const b = S.bodies.find(x => x.name === name); if (!b) return;
  if (PLANETS.includes(name)) { S.hiPlanet = name; S.hl.planets = true; S.hl.clear = false; }
  if (name === "Moon") { S.hl.moon = true; S.hl.clear = false; }
  S.target = { label: name, get: () => { const q = S.bodies.find(x => x.name === name); return q ? q.enu : [0, 0, -1]; } };
  $("findText").textContent = name; $("findbar").classList.remove("hidden");
  closeTonight(); syncChips(); S.dirty = true;
}
$("tonight").addEventListener("click", e => {
  const fb = e.target.closest("[data-find-body]"); if (fb) { findBody(fb.dataset.findBody); return; }
  const fs = e.target.closest("[data-find-station]");
  if (fs) {
    const name = fs.dataset.findStation, rec = name === "ISS" ? S.satrec : S.tgRec;
    S.hl.iss = true; S.hl.clear = false;
    ensureTle().then(() => updateSky());
    S.target = { label: name, get: () => { const r = name === "ISS" ? S.satrec : S.tgRec; const q = r ? satAt(r, S.date) : null; return q ? q.enu : [0, 0, -1]; } };
    $("findText").textContent = name; $("findbar").classList.remove("hidden");
    closeTonight(); syncChips(); S.dirty = true; return;
  }
  const sn = e.target.closest("[data-seen]");
  if (sn) {
    const x = S.findIndex.find(f => f.label === sn.dataset.seen || f.label.startsWith(sn.dataset.seen + " "));
    if (x) { S.target = x; $("findText").textContent = x.label; $("findbar").classList.remove("hidden"); closeTonight(); S.dirty = true; }
    else toast(sn.dataset.seen + " — use Find to point at it");
  }
});
$("btnSeen").onclick = () => {
  if (!S.seenName) return;
  const log = seenLog();
  if (log[S.seenName]) delete log[S.seenName];
  else log[S.seenName] = { at: Date.now(), count: 1 };
  try { localStorage.setItem("seenLog", JSON.stringify(log)); } catch (e) {}
  updateSeenBtn(); renderSeen();
};


function project(e, B) {
  const x = dot(e, B.r), y = dot(e, B.u), z = dot(e, B.f);
  if (z <= 0.02) return null;
  return [W/2 + F*x/z, H/2 - F*y/z, z];
}
// True when a projected point sits inside the middle ~60% of the screen.
// Arrows keep showing while a target is on-screen but outside this zone and
// hand over to the ring/marker only once it is inside it.
const inCenter = p => p && p[0] > W*0.2 && p[0] < W*0.8 && p[1] > H*0.2 && p[1] < H*0.8;

let arrowSlot = 0;
function drawArrow(e, B, color, label, scale, note) {
  const x = dot(e, B.r), y = dot(e, B.u), ang = Math.atan2(y, x);
  const s = (scale || 1) * (1 + 0.1 * Math.sin(performance.now() / 300));
  const dist = Math.acos(Math.max(-1, Math.min(1, dot(e, B.f)))) * R2D;
  const k = 0.28 - 0.05 * (arrowSlot++ % 4);
  const cx = W/2 + Math.cos(ang) * W * k, cy = H/2 - Math.sin(ang) * H * k;
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = color; ctx.strokeStyle = "#000"; ctx.lineWidth = 3; ctx.lineJoin = "round";
  ctx.save(); ctx.rotate(-ang);
  ctx.beginPath(); ctx.moveTo(22*s, 0); ctx.lineTo(-12*s, -16*s); ctx.lineTo(-5*s, 0); ctx.lineTo(-12*s, 16*s); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.restore();
  const txt = (label ? label + " " : "") + Math.round(dist) + "°" + (note || "");
  ctx.font = "bold 12px Inter, system-ui"; ctx.textAlign = "center";
  const lx = -Math.cos(ang) * 40, ly = Math.sin(ang) * 40 + 4;
  ctx.strokeText(txt, lx, ly); ctx.fillText(txt, lx, ly);
  ctx.restore();
}

// The 12 zodiac constellations (by IAU abbreviation), in sign order (Aries first).
// The Zodiac button opens a menu to pick one; picking a sign shows its art,
// like tapping a star in it.
const ZODIAC = new Set(["Ari","Tau","Gem","Cnc","Leo","Vir","Lib","Sco","Sgr","Cap","Aqr","Psc"]);
const ZODIAC_ORDER = ["Ari","Tau","Gem","Cnc","Leo","Vir","Lib","Sco","Sgr","Cap","Aqr","Psc"];
// Display names for the 12 signs, in ZODIAC_ORDER order (menu + arrows).
const SIGN_NAMES = ["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpius","Sagittarius","Capricornus","Aquarius","Pisces"];
// Astrology names (birthday ranges) + brightest star + one-line myth, by IAU.
const SIGN_INFO = {
  Ari: ["Aries", "Hamal", "The golden ram whose fleece Jason and the Argonauts sailed to find."],
  Tau: ["Taurus", "Aldebaran", "Zeus as a gentle bull, who carried Europa across the sea."],
  Gem: ["Gemini", "Pollux", "The twins Castor and Pollux, inseparable even in death."],
  Cnc: ["Cancer", "Al Tarf", "The crab that pinched Heracles while he fought the Hydra."],
  Leo: ["Leo", "Regulus", "The Nemean lion, whose hide no weapon could pierce."],
  Vir: ["Virgo", "Spica", "Astraea, goddess of justice, last of the immortals to leave Earth."],
  Lib: ["Libra", "Zubeneschamali", "The scales of justice, the only zodiac sign that is not a creature."],
  Sco: ["Scorpio", "Antares", "The scorpion whose sting felled Orion the hunter."],
  Sgr: ["Sagittarius", "Kaus Australis", "The archer, bow drawn toward the heart of Scorpius."],
  Cap: ["Capricorn", "Deneb Algedi", "The sea-goat who helped Zeus in the war with the Titans."],
  Aqr: ["Aquarius", "Sadalsuud", "Ganymede, cup-bearer to the gods, pouring out the waters."],
  Psc: ["Pisces", "Alpherg", "Aphrodite and Eros as two fish, escaping the monster Typhon."]
};
// This year's exact birthday range for a sign: the Sun's ecliptic longitude
// crossing into the sign and out again, computed live (cusp-accurate).
function signDates(idx) {
  const year = S.date.getFullYear();
  const start = Astronomy.MakeTime(new Date(year, 0, 1));
  const entry = Astronomy.SearchSunLongitude(idx * 30, start, 370);
  if (!entry) return null;
  const exit = Astronomy.SearchSunLongitude(((idx + 1) * 30) % 360, entry.AddDays(1), 40);
  const fmt = d => d.toLocaleDateString([], { month: "short", day: "numeric" });
  return { entry: entry.date, exit: exit ? exit.date : null, text: fmt(entry.date) + (exit ? " – " + fmt(exit.date) : "") };
}
function bodiesInSign(idx) {
  const out = [];
  ["Moon"].concat(PLANETS).forEach(n => {
    try {
      // Geocentric ecliptic longitude (EclipticLongitude() is heliocentric,
      // which would put the Moon in Earth's sign — wrong side of the sky).
      const lon = ((Astronomy.Ecliptic(Astronomy.GeoVector(n, Astronomy.MakeTime(S.date), false)).elon % 360) + 360) % 360;
      if (Math.floor(lon / 30) === idx) out.push(n);
    } catch (e) {}
  });
  return out;
}
function hideZodiacCard() {
  if (S.sel && S.sel.type === "zodiac") { S.sel = null; $("card").classList.add("hidden"); }
}
// Clear every highlight: constellation, art figure, planet, and both chips.
function clearHi() { S.hiCon = -1; S.artCon = -1; S.hiPlanet = null; S.hl.zodiac = false; S.hl.planets = false; }

// Constellation art — zodiac: Urania's Mirror (Sidney Hall, London 1824-25, public domain);
// Dippers + Orion: Stellarium western sky-culture art (Johan Meuris, CC BY-SA 4.0).
// Anchors: [image x, image y, HIP star] — image is positioned by a 3-anchor affine transform.
const ART={
  Aqr:{f:"aquarius.webp",w:640,a:[[348,84,109074],[459,157,106278],[99,360,114341]]},
  Ari:{f:"aries.webp",w:640,a:[[425,39,9884],[492,127,8832],[215,93,13914]]},
  Cap:{f:"capricornus.webp",w:640,a:[[133,150,107556],[538,127,100345],[560,86,100027]]},
  Cnc:{f:"cancer.webp",w:462,a:[[215,291,42806],[202,131,43103],[132,507,44066]]},
  Gem:{f:"gemini.webp",w:541,a:[[167,155,36850],[81,243,37826],[367,522,31681]]},
  Leo:{f:"leo.webp",w:640,a:[[402,326,49669],[54,293,57632],[374,189,50583]]},
  Lib:{f:"libra.webp",w:640,a:[[274,92,74785],[400,246,72622],[181,223,76333]]},
  Ori:{f:"orion.webp",w:512,a:[[59,11,27913],[329,477,27366],[421,91,22449]]},
  Psc:{f:"pisces.webp",w:640,a:[[40,345,9487],[526,326,114971],[171,87,5742]]},
  Sco:{f:"scorpius.webp",w:398,a:[[210,320,80763],[288,204,78401],[42,468,85927]]},
  Sgr:{f:"sagittarius.webp",w:640,a:[[576,280,88635],[423,221,92855],[379,144,94141]]},
  Tau:{f:"taurus.webp",w:640,a:[[77,38,25428],[34,160,26451],[383,295,18724]]},
  UMa:{f:"ursa-major.webp",w:512,a:[[26,75,67301],[452,272,41704],[258,394,50372]]},
  UMi:{f:"ursa-minor.webp",w:256,a:[[15,20,11767],[193,51,59504],[93,209,79822]]},
  Vir:{f:"virgo.webp",w:640,a:[[287,347,65474],[350,76,63608],[570,186,57757]]}
};

// Affine transform from 3 image points -> 3 screen points. Returns [a,b,c,d,e,f] for ctx.setTransform.
function triTransform(p1, p2, p3, q1, q2, q3) {
  const ux = p2[0]-p1[0], uy = p2[1]-p1[1], vx = p3[0]-p1[0], vy = p3[1]-p1[1];
  const det = ux*vy - uy*vx;
  if (Math.abs(det) < 1e-9) return null;
  const Ux = q2[0]-q1[0], Uy = q2[1]-q1[1], Vx = q3[0]-q1[0], Vy = q3[1]-q1[1];
  const a = (vy*Ux - uy*Vx) / det, c = (-vx*Ux + ux*Vx) / det;
  const b = (vy*Uy - uy*Vy) / det, d = (-vx*Uy + ux*Vy) / det;
  const e = q1[0] - a*p1[0] - c*p1[1], f = q1[1] - b*p1[0] - d*p1[1];
  return [a, b, c, d, e, f];
}

// Constellation art images (loaded async) + red-tinted copies for red mode. Keyed by IAU.
const artImgs = {};
function loadArt() {
  Object.keys(ART).forEach(iau => {
    const img = new Image();
    img.onload = () => { artImgs[iau] = { img, red: tintRed(img) }; S.dirty = true; };
    img.onerror = () => { artImgs[iau] = null; };
    img.src = "art/" + ART[iau].f;
  });
}
// Red-tinted copy of an image (night-vision safe): keeps shape + alpha, tints red.
function tintRed(img) {
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(255,64,42,0.92)"; g.fillRect(0, 0, c.width, c.height);
  return c;
}
// Draw one constellation's art, positioned by its 3 anchor stars. Returns true if drawn.
function drawArt(iau, pr, opacity) {
  const def = ART[iau], entry = artImgs[iau];
  if (!def || !entry || !entry.img) return false;
  const pts = def.a.map(an => {
    const idx = S.hipIdx ? S.hipIdx.get(an[2]) : undefined;
    if (idx == null) return null;
    return pr(S.enu, idx);
  });
  if (pts.some(p => !p)) return false;
  // The figure sits exactly on its anchor stars (Doug: over the stars, not offset beside them).
  const M = 300;
  if (pts.every(p => p[0] < -M || p[0] > W+M || p[1] < -M || p[1] > H+M)) return false;
  const t = triTransform([def.a[0][0], def.a[0][1]], [def.a[1][0], def.a[1][1]], [def.a[2][0], def.a[2][1]],
                         [pts[0][0], pts[0][1]], [pts[1][0], pts[1][1]], [pts[2][0], pts[2][1]]);
  if (!t) return false;
  // Dim (never hide) art whose anchors sit below the horizon.
  let meanZ = 0;
  def.a.forEach(an => { const idx = S.hipIdx.get(an[2]); if (idx != null) meanZ += S.enu[3*idx+2] / 3; });
  const dimK = 0.35 + 0.65 * Math.max(0, Math.min(1, (meanZ + 0.08) / 0.16));
  ctx.save();
  // The affine is in CSS pixels; compose with the DPR scale the rest of
  // the canvas uses, or the figure shrinks toward the top-left on
  // high-DPR phones and misses its anchor stars (the Libra offset).
  ctx.setTransform(dpr*t[0], dpr*t[1], dpr*t[2], dpr*t[3], dpr*t[4], dpr*t[5]);
  ctx.globalAlpha = opacity * dimK;
  ctx.drawImage(S.red && entry.red ? entry.red : entry.img, 0, 0);
  ctx.restore();
  return true;
}

// Zoomed in enough for true phases, Saturn's rings and Jupiter's moons.
const DETAIL_FOV = 40;
// Disc radius by body, growing gently as you zoom (unchanged at default view).
function bodyR(name) {
  if (name === "Moon") return Math.max(8, Math.min(20, 8 * Math.sqrt(65 / S.fov)));
  if (name === "Sun") return 8;
  return Math.max(4.5, Math.min(10, 4.5 * Math.sqrt(65 / S.fov)));
}
// Map label for a deep-sky object: "M63 Sunflower Galaxy", "Centaurus A", "M49".
const dsoLabel = d => d.name && d.name !== d.id ? (d.id.startsWith("M") ? d.id + " " + d.name : d.name) : d.id;

// Milky Way outline data (d3-celestial mw.json): five brightness levels of
// outline polygons, ol1 faintest to ol5 brightest. Vertices are decimated
// at load (keep one per ~0.45 degrees) so a frame projects ~6.6k points
// instead of 30.7k; the soft low-alpha fills hide the simplification.
const MW_ALPHA = [0.10, 0.16, 0.23, 0.32, 0.45];
function initMw(data) {
  if (!data || !data.features) return;
  const cosStep = Math.cos(0.45 * D2R), verts = [], levels = [];
  data.features.slice().sort((a, b) => String(a.id).localeCompare(String(b.id))).forEach((f, li) => {
    const rings = [];
    const polys = f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [f.geometry.coordinates];
    polys.forEach(poly => poly.forEach(ring => {
      const start = verts.length / 3; let last = null, kept = 0;
      ring.forEach(pt => {
        const v = eqjVec(pt[0] * D2R, pt[1] * D2R);
        if (!last || dot(v, last) < cosStep) { verts.push(v[0], v[1], v[2]); last = v; kept++; }
      });
      if (kept > 2) rings.push([start, kept]);
    }));
    levels.push({ alpha: MW_ALPHA[Math.min(li, MW_ALPHA.length - 1)], rings });
  });
  S.mwEqj = new Float64Array(verts); S.mwEnu = new Float64Array(verts.length); S.mwLevels = levels;
}
// IAU constellation boundaries (d3-celestial constellations.bounds.json,
// 89 polygons / ~1.7k vertices — trivial to draw). Faint, Zodiac layer only,
// so the borders never fight the floating art.
function initBounds(data) {
  if (!data || !data.features) return;
  const verts = [], segs = [];
  data.features.forEach(f => {
    const ring = f.geometry && f.geometry.coordinates && f.geometry.coordinates[0];
    if (!ring) return;
    const start = verts.length / 3;
    ring.forEach(pt => { const v = eqjVec(pt[0] * D2R, pt[1] * D2R); verts.push(v[0], v[1], v[2]); });
    segs.push([start, ring.length]);
  });
  S.boundsEqj = new Float64Array(verts); S.boundsEnu = new Float64Array(verts.length); S.boundsSegs = segs;
}
function drawBounds(B, pal) {
  if (!S.boundsSegs || !S.boundsEnu) return;
  ctx.strokeStyle = S.red ? "rgba(200,60,50,0.28)" : "rgba(140,230,190,0.16)";
  ctx.lineWidth = 0.6;
  // Two passes: above horizon, then below dimmed — never hidden.
  [1, 0.35].forEach((k, pass) => {
    ctx.globalAlpha = k; ctx.beginPath();
    S.boundsSegs.forEach(([start, len]) => {
      let pen = false;
      for (let i = start; i < start + len; i++) {
        const ex = S.boundsEnu[3*i], ey = S.boundsEnu[3*i+1], ez = S.boundsEnu[3*i+2];
        if ((ez > -0.02) !== (pass === 0)) { pen = false; continue; }
        const z = ex * B.f[0] + ey * B.f[1] + ez * B.f[2];
        if (z <= 0.05) { pen = false; continue; }
        const x = W / 2 + F * (ex * B.r[0] + ey * B.r[1] + ez * B.r[2]) / z;
        const y = H / 2 - F * (ex * B.u[0] + ey * B.u[1] + ez * B.u[2]) / z;
        if (x < -300 || x > W + 300 || y < -300 || y > H + 300) { pen = false; continue; }
        pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true;
      }
    });
    ctx.stroke();
  });
  ctx.globalAlpha = 1;
}
function drawMw(B) {
  if (!S.mwLevels || !S.mwEnu) return;
  const col = S.red ? "255,60,40" : "150,170,255", dimK = S.red ? 0.8 : 1;
  // The horizon is a straight line in this projection:
  // r_z*(x-W/2) - u_z*(y-H/2) + F*f_z = 0. Fill each side separately so the
  // band dims below the horizon instead of vanishing.
  const passes = [];
  if (Math.hypot(B.r[2], B.u[2]) < 1e-6) {
    passes.push([null, B.f[2] >= 0 ? 1 : 0.35]);
  } else {
    const rect = [[-4, -4], [W + 4, -4], [W + 4, H + 4], [-4, H + 4]];
    const side = p => B.r[2] * (p[0] - W / 2) - B.u[2] * (p[1] - H / 2) + F * B.f[2];
    const clip = keepAbove => {
      const out = [];
      for (let i = 0; i < rect.length; i++) {
        const a = rect[i], b = rect[(i + 1) % rect.length], sa = side(a), sb = side(b);
        const ina = keepAbove ? sa >= 0 : sa <= 0, inb = keepAbove ? sb >= 0 : sb <= 0;
        if (ina) out.push(a);
        if (ina !== inb) { const k = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
      }
      return out;
    };
    passes.push([clip(true), 1], [clip(false), 0.35]);
  }
  const M = 2 * Math.max(W, H);
  passes.forEach(([poly, k]) => {
    if (poly && poly.length < 3) return;
    ctx.save();
    if (poly) { ctx.beginPath(); poly.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.clip(); }
    S.mwLevels.forEach(lv => {
      ctx.fillStyle = `rgba(${col},${(lv.alpha * k * dimK).toFixed(3)})`;
      ctx.beginPath();
      lv.rings.forEach(([start, len]) => {
        let pen = false;
        for (let i = start; i < start + len; i++) {
          const ex = S.mwEnu[3*i], ey = S.mwEnu[3*i+1], ez = S.mwEnu[3*i+2];
          const z = ex * B.f[0] + ey * B.f[1] + ez * B.f[2];
          if (z <= 0.05) { pen = false; continue; }
          const x = Math.max(-M, Math.min(W + M, W / 2 + F * (ex * B.r[0] + ey * B.r[1] + ez * B.r[2]) / z));
          const y = Math.max(-M, Math.min(H + M, H / 2 - F * (ex * B.u[0] + ey * B.u[1] + ez * B.u[2]) / z));
          pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true;
        }
        ctx.closePath();
      });
      ctx.fill("evenodd");
    });
    ctx.restore();
  });
}

// Draw a disc with its true phase: bright limb toward the Sun, terminator
// ellipse from the phase angle. In the rotated frame +x points at the Sun.
function phaseDisc(p, r, phaseAngleDeg, sunEnu, e, B, litCol, darkCol) {
  const d = dot(sunEnu, e);
  let tx = sunEnu[0] - e[0] * d, ty = sunEnu[1] - e[1] * d, tz = sunEnu[2] - e[2] * d;
  const tl = Math.hypot(tx, ty, tz);
  let ang = 0;
  if (tl > 1e-6) { tx /= tl; ty /= tl; tz /= tl; ang = Math.atan2(-(tx * B.u[0] + ty * B.u[1] + tz * B.u[2]), tx * B.r[0] + ty * B.r[1] + tz * B.r[2]); }
  const cosI = Math.cos(phaseAngleDeg * D2R);
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(ang);
  ctx.fillStyle = darkCol; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
  ctx.fillStyle = litCol; ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
  ctx.ellipse(0, 0, Math.max(0.01, r * Math.abs(cosI)), r, 0, Math.PI / 2, cosI >= 0 ? 3 * Math.PI / 2 : -Math.PI / 2, cosI < 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
// Saturn with its rings at tonight's real tilt. Local +y is the pole
// direction on screen; the ring half in front of the disc depends on
// which face of the rings is turned toward Earth (ring_tilt sign).
function drawSaturn(p, r, b, B, pal) {
  const e = b.enu, pole = S.satPoleEnu, d = dot(pole, e);
  let tx = pole[0] - e[0] * d, ty = pole[1] - e[1] * d, tz = pole[2] - e[2] * d;
  const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
  const aT = Math.atan2(-(tx * B.u[0] + ty * B.u[1] + tz * B.u[2]), tx * B.r[0] + ty * B.r[1] + tz * B.r[2]);
  const rx = 2.1 * r, ry = Math.max(1.2, rx * Math.sin(Math.abs(S.ringTilt) * D2R));
  ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(aT - Math.PI / 2);
  ctx.strokeStyle = S.red ? "rgba(255,122,102,0.85)" : "rgba(216,201,163,0.9)";
  ctx.lineWidth = Math.max(1.5, 0.85 * r);
  const front = S.ringTilt >= 0 ? [Math.PI, 2 * Math.PI] : [0, Math.PI];
  const back = S.ringTilt >= 0 ? [0, Math.PI] : [Math.PI, 2 * Math.PI];
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, back[0], back[1]); ctx.stroke();
  ctx.fillStyle = pal.planet; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, front[0], front[1]); ctx.stroke();
  ctx.restore();
}
// Jupiter's four big moons, labeled. Positions update in updateSky().
function drawJMoons(jp, B, pal) {
  ctx.font = "10px Inter, system-ui"; ctx.textAlign = "center";
  S.jmoons.forEach(m => {
    const p = project(m.enu, B); m.sx = p ? p[0] : NaN; m.sy = p ? p[1] : NaN;
    if (!p) return;
    ctx.fillStyle = pal.text;
    ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, 6.2832); ctx.fill();
    const dx = p[0] - jp[0], dy = p[1] - jp[1], dl = Math.hypot(dx, dy) || 1;
    ctx.fillStyle = pal.label;
    ctx.fillText(m.name, p[0] + dx / dl * 10, p[1] + dy / dl * 10 + 3);
  });
}

// Trim a screen segment by `gap` px at both ends (line stops short of the
// star at each joint). Returns null when the gap would invert the segment.
function trimSeg(ax, ay, bx, by, gap) {
  const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  if (len <= 2 * gap + 1) return null;
  const ux = dx / len, uy = dy / len;
  return [ax + ux * gap, ay + uy * gap, bx - ux * gap, by - uy * gap];
}

function render() {
  const pal = S.red ? PAL.red : PAL.normal, B = basis(), hl = S.hl, clear = hl.clear;
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 350); arrowSlot = 0;
  F = Math.max(W, H) / (2 * Math.tan(S.fov * D2R / 2));
  // Twilight-aware sky: background follows the Sun's altitude (red mode
  // stays near-black). Stars fade in as it gets properly dark.
  const sunNow = S.bodies.find(b => b.name === "Sun");
  const sunAlt = sunNow ? sunNow.alt : -30;
  const starK = S.red ? 1 : sunAlt > 0 ? 0.22 : sunAlt > -6 ? 0.45 + (-sunAlt / 6) * 0.3 : sunAlt > -12 ? 0.75 + ((-sunAlt - 6) / 6) * 0.2 : sunAlt > -18 ? 0.95 : 1;
  if (S.red || sunAlt < -18) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); }
  else {
    const k = Math.max(0, Math.min(1, (sunAlt + 18) / 24)); // 0 dark -> 1 day
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgb(${Math.round(4 + 38*k)},${Math.round(6 + 58*k)},${Math.round(16 + 96*k)})`);
    grad.addColorStop(1, `rgb(${Math.round(10 + 90*k)},${Math.round(10 + 62*k)},${Math.round(22 + 70*k)})`);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    if (sunNow && sunAlt > -14) {
      const sp = project(sunNow.enu, B);
      if (sp) {
        const glow = ctx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], Math.max(W, H) * 0.75);
        glow.addColorStop(0, `rgba(255,${sunAlt > 0 ? 214 : 150},90,${0.10 + 0.22 * k})`);
        glow.addColorStop(1, "rgba(255,150,90,0)");
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      }
    }
  }
  const e3 = new Array(3), pr = (arr, i) => { e3[0]=arr[3*i]; e3[1]=arr[3*i+1]; e3[2]=arr[3*i+2]; return project(e3, B); };
  const ring = (p, rad, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 6.2832); ctx.stroke(); };

  if (!clear) {
    // Ground shading: a very dark tint below the horizon line so the
    // sky/ground split reads at a glance. Drawn first, so stars, lines
    // and objects draw on top of it. When the view points straight down
    // (no horizon points project) the whole screen is ground.
    {
      // Clip the screen by the horizon line itself, so the shaded
      // ground side is correct even when the phone is rolled.
      const poly = horizonClip(B, false);
      if (poly.length >= 3) {
        ctx.fillStyle = pal.ground; ctx.beginPath();
        poly.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
        ctx.closePath(); ctx.fill();
      }
    }
    if (hl.mw) drawMw(B);
    ctx.strokeStyle = pal.horizon; ctx.lineWidth = 1.2; ctx.beginPath();
    let pen = false;
    for (let az = 0; az <= 360; az += 3) {
      const a = az * D2R, p = project([Math.sin(a), Math.cos(a), 0], B);
      if (p) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
    }
    ctx.stroke();
    ctx.fillStyle = pal.text; ctx.font = "bold 15px Inter, system-ui"; ctx.textAlign = "center";
    [["N",0],["E",90],["S",180],["W",270]].forEach(([l, az]) => {
      const a = az * D2R, p = project([Math.cos(3*D2R)*Math.sin(a), Math.cos(3*D2R)*Math.cos(a), Math.sin(3*D2R)], B);
      if (p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) ctx.fillText(l, p[0], p[1]);
    });
    if (hl.rise) {
      // Stagger the labels into vertical tiers so rise/set markers at
      // similar azimuths don't collide: sort each group by label left
      // edge and give every label the lowest tier where it clears the
      // labels already placed there. Rise labels stack up from the
      // horizon, set labels stack down; each tick lengthens to reach
      // its label. Tier 0 is exactly where labels sat before.
      ctx.strokeStyle = ctx.fillStyle = pal.target; ctx.lineWidth = 2;
      ctx.font = "11px Inter, system-ui"; ctx.textAlign = "center";
      const vis = [];
      S.rs.forEach(m => {
        const a = m.az * D2R, p = project([Math.sin(a), Math.cos(a), 0], B);
        if (!p || p[0] < 10 || p[0] > W - 10 || p[1] < 60 || p[1] > H - 70) return;
        const up = m.kind === "rise";
        const text = (up ? "rises " : "sets ") + m.name + " " + m.t;
        vis.push({ x: p[0], y: p[1], up, text, half: ctx.measureText(text).width / 2 + 2 });
      });
      [true, false].forEach(up => {
        const tiers = []; // per tier, the [left, right] extents already placed
        vis.filter(v => v.up === up)
           .sort((a, b) => (a.x - a.half) - (b.x - b.half))
           .forEach(v => {
             // Highest tier that keeps the label on screen / clear of the bar.
             const maxTier = Math.max(0, Math.floor(up ? (v.y - 42) / 14 : (H - 94 - v.y) / 14));
             let tier = 0;
             while (tier < maxTier && (tiers[tier] || []).some(e => v.x - v.half < e[1] && v.x + v.half > e[0])) tier++;
             (tiers[tier] = tiers[tier] || []).push([v.x - v.half, v.x + v.half]);
             const dy = (up ? -1 : 1) * (16 + tier * 14);
             ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(v.x, v.y + dy); ctx.stroke();
             ctx.fillText(v.text, v.x, v.y + dy + (up ? -6 : 14));
           });
      });
    }
  }

  if (hl.zodiac && !clear) drawBounds(B, pal);
  if (S.verts && !clear) {
    S.vscr.fill(NaN);
    const nv = S.verts.length / 3;
    for (let i = 0; i < nv; i++) { const p = pr(S.venu, i); if (p) { S.vscr[2*i] = p[0]; S.vscr[2*i+1] = p[1]; } }
    {
      const selIau = S.artCon >= 0 && S.cons[S.artCon] ? S.cons[S.artCon].iau : null;
      Object.keys(ART).forEach(iau => {
        const isSel = iau === selIau;
        // Zodiac figures appear when you tap a real star in that sign, or
        // pick the sign from the Zodiac menu.
        // The two Dippers + Orion stay faint silhouettes (0.10) until tapped.
        const op = isSel ? 0.95 * S.glow : (ZODIAC.has(iau) ? 0 : 0.10);
        if (op > 0) drawArt(iau, pr, op);
      });
    }
    // Constellation lines (Doug, Dec 14): thin pale-mint segments that stop
    // short of the star at each end, so stars sit clean in the joints and
    // stay easy to see. The lit constellation brightens to near-white mint;
    // gold is reserved for arrows/targets. Horizon/ecliptic keep deeper green.
    const lineGap = Math.max(3, Math.min(9, 260 / S.fov));
    S.cons.forEach((c, ci) => {
      const g = ci === S.hiCon ? S.glow : 0;
      ctx.beginPath();
      c.lines.forEach(l => {
        for (let k = 0; k < l.length - 1; k++) {
          const a = l[k], b = l[k+1], ax = S.vscr[2*a], bx = S.vscr[2*b];
          if (ax !== ax || bx !== bx) continue;
          const seg = trimSeg(ax, S.vscr[2*a+1], bx, S.vscr[2*b+1], lineGap);
          if (!seg) continue;
          ctx.moveTo(seg[0], seg[1]); ctx.lineTo(seg[2], seg[3]);
        }
      });
      if (g > 0.01) {
        ctx.save(); ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = pal.hi; ctx.lineWidth = 0.8 + 1.1 * g; ctx.shadowColor = pal.hi; ctx.shadowBlur = 4 * g; ctx.globalAlpha = 0.55 * g;
        ctx.stroke(); ctx.restore();
        ctx.strokeStyle = pal.hi; ctx.lineWidth = 0.55 + 0.45 * g; ctx.shadowBlur = 0;
        ctx.stroke();
      } else {
        ctx.strokeStyle = pal.line; ctx.lineWidth = 0.4;
        ctx.stroke();
      }
    });
    if (S.fov < 100) {
      ctx.textAlign = "center";
      S.cons.forEach((c, ci) => {
        if (!c.disp) return;
        const e = eqjToEnuVec(c.disp);
        const below = e[2] < 0;
        const p = project(e, B);
        if (p && p[0] > 30 && p[0] < W-30 && p[1] > 60 && p[1] < H-80) {
          if (ci === S.hiCon && S.glow > 0.01) {
            ctx.save(); ctx.globalAlpha = below ? 0.35 : 1; ctx.fillStyle = pal.hi; ctx.font = "bold " + Math.round(13 + 5 * S.glow) + "px Inter, system-ui"; ctx.shadowColor = pal.hi; ctx.shadowBlur = 6 * S.glow;
            ctx.fillText(c.name, p[0], p[1]); ctx.restore();
          } else {
            ctx.globalAlpha = below ? 0.35 : 1;
            ctx.fillStyle = pal.label; ctx.font = "12px Inter, system-ui";
            ctx.fillText(c.name, p[0], p[1]);
            ctx.globalAlpha = 1;
          }
        }
      });
      // Zodiac locator: with no sign lit, a small dot marks each sign's spot
      // so you can see where they are and tap one.
      if (S.hiCon < 0) S.cons.forEach(c => {
        if (!ZODIAC.has(c.iau) || !c.disp) return;
        const e = eqjToEnuVec(c.disp);
        const p = project(e, B);
        if (p && p[0] > 30 && p[0] < W-30 && p[1] > 60 && p[1] < H-80) {
          ctx.globalAlpha = e[2] < 0 ? 0.35 : 1;
          ctx.fillStyle = pal.label; ctx.beginPath(); ctx.arc(p[0], p[1] - 16, 3.5, 0, 6.2832); ctx.fill();
          ctx.globalAlpha = 1;
        }
      });
    }
  }

  const [sr, sg, sb] = pal.star;
  for (let i = 0; i < S.n; i++) {
    const m = S.mag[i];
    const p = pr(S.enu, i);
    if (!p || p[0] < -5 || p[0] > W+5 || p[1] < -5 || p[1] > H+5) { S.scx[i] = NaN; continue; }
    S.scx[i] = p[0]; S.scy[i] = p[1];
    const above = S.enu[3*i+2] > -0.02;
    let a = Math.max(0.3, Math.min(1, 1.15 - (m + 1.5) * 0.12)) * starK;
    if (!above) a *= 0.12;
    const rad = Math.max(0.9, Math.min(5.2, 3.5 - m * 0.5));
    ctx.fillStyle = S.red || !S.starCol ? `rgba(${sr},${sg},${sb},${a})` : `rgba(${S.starCol[i]},${a})`;
    ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, 6.2832); ctx.fill();
    // Name-label tiers by field of view: wide views show only the brightest
    // few names; zoom in and the rest fade in. Labels show below the horizon
    // too, dimmed — nothing is hidden just for being under the horizon.
    const labelMag = S.fov >= 80 ? 0.0 : (S.fov >= 60 ? 1.0 : 1.9);
    if (!clear && m < labelMag && S.names[S.ids[i]] && S.fov < 95) {
      ctx.globalAlpha = above ? 1 : 0.35;
      ctx.fillStyle = pal.label; ctx.font = "11px Inter, system-ui"; ctx.textAlign = "left";
      ctx.fillText(starName(i), p[0] + rad + 4, p[1] + 4);
      ctx.globalAlpha = 1;
    }
    if (hl.stars && !clear && m < 1.6 && S.names[S.ids[i]]) {
      ctx.globalAlpha = above ? 1 : 0.35;
      ring(p, 9 + pulse * 3, pal.target, 1.6);
      ctx.globalAlpha = 1;
    }
  }

  // Deep sky + Galaxies markers. Labels fade in by brightness as you zoom,
  // like star names, so the Virgo Cluster doesn't turn into a wall of text.
  const dsoLabelMag = S.fov >= 80 ? 7.0 : (S.fov >= 60 ? 8.8 : 99);
  const drawDso = d => {
    const p = project(d.enu, B); d.sx = p ? p[0] : NaN; d.sy = p ? p[1] : NaN;
    if (!p || p[0] < -10 || p[0] > W + 10 || p[1] < -10 || p[1] > H + 10) return;
    ctx.globalAlpha = d.alt > -1 ? 1 : 0.2;
    const dbl = DOUBLES[d.id];
    if (dbl && S.fov <= DETAIL_FOV) {
      // Split pair: companion offset by position angle from screen-north.
      const north = project(eqjToEnuVec(eqjVec(Math.atan2(d.v[1], d.v[0]), Math.asin(Math.max(-1, Math.min(1, d.v[2]))) + 0.02)), B);
      let na = -Math.PI / 2;
      if (north) na = Math.atan2(north[1] - p[1], north[0] - p[0]);
      const ang = na + dbl.pa * D2R, sepPx = Math.max(10, Math.min(26, 700 / S.fov));
      const cx2 = p[0] + Math.cos(ang) * sepPx, cy2 = p[1] + Math.sin(ang) * sepPx;
      ctx.fillStyle = S.red ? pal.planet : dbl.cols[0];
      ctx.beginPath(); ctx.arc(p[0], p[1], 3.4, 0, 6.2832); ctx.fill();
      ctx.fillStyle = S.red ? pal.planet : dbl.cols[1];
      ctx.beginPath(); ctx.arc(cx2, cy2, 2.6, 0, 6.2832); ctx.fill();
      if (d.mag <= dsoLabelMag) { ctx.fillStyle = pal.label; ctx.font = "11px Inter, system-ui"; ctx.textAlign = "left"; ctx.fillText(dsoLabel(d), p[0] + 11, p[1] + 4); }
      ctx.globalAlpha = 1;
      return;
    }
    ctx.strokeStyle = pal.planet; ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 6.2832); ctx.stroke(); ctx.setLineDash([]);
    if (S.fov < 90 && d.mag <= dsoLabelMag) { ctx.fillStyle = pal.label; ctx.font = "11px Inter, system-ui"; ctx.textAlign = "left"; ctx.fillText(dsoLabel(d), p[0] + 11, p[1] + 4); }
    ctx.globalAlpha = 1;
  };
  if ((hl.dso || hl.galaxies) && !clear) {
    // One pass: with both chips on, galaxies must not draw twice.
    S.dsoList.forEach(d => { if (hl.dso || d.type === "Galaxy") drawDso(d); });
    if (hl.dso) (S.dwarfs || []).forEach(d => {
      const p = project(d.enu, B); if (!p || p[0] < -10 || p[0] > W + 10 || p[1] < -10 || p[1] > H + 10) return;
      ctx.globalAlpha = d.alt > -1 ? 1 : 0.2;
      ctx.strokeStyle = pal.planet; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1] - 7); ctx.lineTo(p[0] + 7, p[1]); ctx.lineTo(p[0], p[1] + 7); ctx.lineTo(p[0] - 7, p[1]); ctx.closePath(); ctx.stroke();
      if (S.fov < 90 && d.mag <= dsoLabelMag) { ctx.fillStyle = pal.label; ctx.font = "11px Inter, system-ui"; ctx.textAlign = "left"; ctx.fillText(d.name, p[0] + 11, p[1] + 4); }
      ctx.globalAlpha = 1;
    });
  }

  // Meteor radiant near peak nights: pulsing marker where meteors streak from.
  if (!clear) {
    const rad = activeRadiant();
    if (rad) {
      const p = project(rad.enu, B);
      if (p && p[0] > -20 && p[0] < W + 20 && p[1] > -20 && p[1] < H + 20) {
        ctx.globalAlpha = rad.alt > -1 ? 1 : 0.3;
        ring(p, 12 + pulse * 6, pal.target, 1.8);
        ring(p, 4, pal.target, 1.8);
        ctx.fillStyle = pal.target; ctx.font = "bold 12px Inter, system-ui"; ctx.textAlign = "center";
        ctx.fillText(rad.name + " radiant · up to " + rad.zhr + "/hr under dark skies", p[0], p[1] - 24 - pulse * 6);
        ctx.globalAlpha = 1;
      } else if (!inCenter(p)) {
        ctx.globalAlpha = rad.alt > -1 ? 1 : 0.3;
        drawArrow(rad.enu, B, pal.target, rad.name + " radiant", 1, rad.alt > -1 ? "" : " (below horizon)");
        ctx.globalAlpha = 1;
      }
    }
  }

  if (hl.iss && !clear && (S.iss || S.tg)) {
    ctx.strokeStyle = pal.target; ctx.lineWidth = 1.2; ctx.setLineDash([4, 4]);
    // Trail: future path (next 10 min) plus past path (last 5 min, where it
    // has been). Each draws in two passes — above the horizon at full
    // strength, below it dimmed — so the trail never vanishes just because
    // the ISS is under the horizon.
    const drawPath = (pts, aAbove, aBelow) => {
      [[true, aAbove], [false, aBelow]].forEach(([wantAbove, al]) => {
        ctx.globalAlpha = al; ctx.beginPath(); let pen = false;
        pts.forEach(e => {
          const p = project(e, B);
          const ok = p && ((e[2] > -0.02) === wantAbove);
          if (ok) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
        });
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    };
    const drawStation = (st, path, past, label, col) => {
      if (!st) return;
      ctx.strokeStyle = col;
      drawPath(path, 1, 0.25);
      if (past) drawPath(past, 0.4, 0.15);
      ctx.setLineDash([]);
      const p = project(st.enu, B); st.sx = p ? p[0] : NaN; st.sy = p ? p[1] : NaN;
      ctx.globalAlpha = st.alt > -1 ? 1 : 0.3;
      if (inCenter(p)) {
        ctx.fillStyle = col; ctx.fillRect(p[0] - 4, p[1] - 4, 8, 8);
        ctx.font = "bold 12px Inter, system-ui"; ctx.textAlign = "left"; ctx.fillText(label + (st.sunlit ? "" : " (in shadow)"), p[0] + 10, p[1] + 4);
      } else drawArrow(st.enu, B, col, label, 1, st.alt > -1 ? "" : " (below horizon)");
      ctx.globalAlpha = 1;
      ctx.setLineDash([4, 4]);
    };
    drawStation(S.iss, S.issPath, S.issPast, "ISS", pal.target);
    drawStation(S.tg, S.tgPath, S.tgPast, "Tiangong", pal.planet);
    ctx.setLineDash([]);
  }

  const sunB = S.bodies.find(b => b.name === "Sun");
  S.bodies.forEach(b => {
    const p = project(b.enu, B); b.sx = p ? p[0] : NaN; b.sy = p ? p[1] : NaN;
    if (!p) return;
    const above = b.alt > -1, big = b.name === "Moon" || b.name === "Sun";
    const detail = S.fov <= DETAIL_FOV;
    ctx.globalAlpha = above ? 1 : 0.25;
    const col = b.name === "Moon" ? pal.moon : b.name === "Sun" ? pal.sun : pal.planet;
    const r = bodyR(b.name);
    if (big) { ctx.shadowColor = col; ctx.shadowBlur = 6; }
    if ((b.name === "Moon" || ((b.name === "Venus" || b.name === "Mercury") && detail)) && isFinite(S.phaseAngle[b.name]) && sunB) {
      phaseDisc(p, r, S.phaseAngle[b.name], sunB.enu, b.enu, B, col, S.red ? "rgba(255,80,60,0.14)" : "rgba(140,150,180,0.16)");
    } else if (b.name === "Saturn" && detail) {
      drawSaturn(p, r, b, B, pal);
    } else {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
    }
    ctx.shadowBlur = 0;
    if (b.name === "Jupiter" && detail) drawJMoons(p, B, pal);
    if (!clear) { ctx.font = "12px Inter, system-ui"; ctx.textAlign = "left"; ctx.fillStyle = pal.text; ctx.fillText(b.name, p[0] + Math.max(11, r + 3), p[1] + 4); }
    ctx.globalAlpha = 1;
  });

  if (!clear) S.bodies.forEach(b => {
    const isMoon = b.name === "Moon", isPl = PLANETS.includes(b.name);
    // A lit sign lights ONLY the sign — never the planets in it.
    if (!((S.hiPlanet === b.name) || (hl.moon && isMoon))) return;
    const p = project(b.enu, B), up = b.alt > -1;
    ctx.globalAlpha = up ? 1 : 0.3;
    if (inCenter(p)) {
      const rad = Math.max(isMoon ? 17 : 12, bodyR(b.name) + 9) + pulse * 5;
      ring(p, rad, pal.target, 2);
      ctx.fillStyle = pal.target; ctx.font = "bold 13px Inter, system-ui"; ctx.textAlign = "center";
      ctx.fillText(b.name + (isMoon ? " " + Math.round(S.moonIll * 100) + "%" : ""), p[0], p[1] - rad - 6);
    } else drawArrow(b.enu, B, pal.target, b.name, isMoon ? 1.2 : 0.8, up ? "" : " (below horizon)");
    ctx.globalAlpha = 1;
  });

  // Arrow to the lit sign when it is not near the center, so you can find it.
  if (!clear && S.hiCon >= 0 && S.cons[S.hiCon] && S.cons[S.hiCon].disp) {
    [S.cons[S.hiCon]].forEach(c => {
      const e = eqjToEnuVec(c.disp), p = project(e, B);
      if (!inCenter(p)) drawArrow(e, B, pal.target, (CON_NIGHT[c.iau] && CON_NIGHT[c.iau][0]) || SIGN_NAMES[ZODIAC_ORDER.indexOf(c.iau)] || c.name, 1, e[2] < 0 ? " (below horizon)" : "");
    });
  }

  if (S.sel) {
    const e = selVec(S.sel);
    const p = project(e, B);
    if (p) {
      ring(p, 14, pal.tap, 2);
      // Starburst on the chosen star: four short rays around the ring.
      if (S.sel.type === "star") {
        ctx.strokeStyle = pal.tap; ctx.lineWidth = 1.6;
        for (let a = 0; a < 4; a++) {
          const an = a * Math.PI / 2 + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(p[0] + Math.cos(an) * 16, p[1] + Math.sin(an) * 16);
          ctx.lineTo(p[0] + Math.cos(an) * 26, p[1] + Math.sin(an) * 26);
          ctx.stroke();
        }
      }
    }
  }


  if (S.target) {
    const e = S.target.get(), p = project(e, B);
    const inView = inCenter(p);
    ctx.strokeStyle = ctx.fillStyle = pal.target; ctx.lineWidth = 2;
    if (inView) ring(p, 22 + pulse * 3, pal.target, 2); else drawArrow(e, B, pal.target, S.target.label, 1.2);
    const dist = Math.acos(Math.max(-1, Math.min(1, dot(e, B.f)))) * R2D;
    const hx = dot(e, B.r), hz = dot(e, B.f), vy = dot(e, B.u);
    const hh = Math.atan2(hx, hz) * R2D, vv = Math.asin(Math.max(-1, Math.min(1, vy))) * R2D;
    let txt = (S.target.prefix || "") + S.target.label + " · ";
    if (dist < 4) txt += "found!";
    else txt += Math.round(dist) + "° away, turn " + (Math.abs(hh) > 3 ? (hh > 0 ? "right" : "left") : "") + (Math.abs(vv) > 3 && Math.abs(hh) > 3 ? ", " : "") + (Math.abs(vv) > 3 ? (vv > 0 ? "up" : "down") : "");
    if ($("findText").textContent !== txt) $("findText").textContent = txt;
    if (dist < 3 && !S.target.found) { S.target.found = true; if (navigator.vibrate) navigator.vibrate(40); }
    if (dist > 8) S.target.found = false;
  }

  // Center reticle with the nearest notable object and its angular
  // distance from screen center, e.g. "Jupiter · 3°".
  if (!clear) {
    const cx = W / 2, cy = H / 2;
    ctx.strokeStyle = pal.label; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 6.2832); ctx.stroke();
    ctx.beginPath();
    [[0,-20,0,-15],[0,15,0,20],[-20,0,-15,0],[15,0,20,0]].forEach(([x1,y1,x2,y2]) => { ctx.moveTo(cx+x1, cy+y1); ctx.lineTo(cx+x2, cy+y2); });
    ctx.stroke();
    let near = null, nearDeg = 15;
    const consider = (name, e) => {
      if (!e) return;
      const d = Math.acos(Math.max(-1, Math.min(1, dot(e, B.f)))) * R2D;
      if (d < nearDeg) { nearDeg = d; near = name; }
    };
    S.bodies.forEach(b => consider(b.name, b.enu));
    if (S.iss) consider("ISS", S.iss.enu);
    S.dsoList.forEach(d => { if (d.mag < 6) consider(dsoLabel(d), d.enu); });
    for (let i = 0; i < S.n; i++) {
      if (S.mag[i] > 2.2 || !S.names[S.ids[i]]) continue;
      consider(starName(i), [S.enu[3*i], S.enu[3*i+1], S.enu[3*i+2]]);
    }
    if (near) {
      ctx.fillStyle = pal.label; ctx.font = "12px Inter, system-ui"; ctx.textAlign = "center";
      ctx.fillText(nearDeg < 1 ? near : near + " · " + Math.round(nearDeg) + "°", cx, cy + 36);
    }
  }
  // Consistent top line: facing + mode, time-travel and toasts override.
  const facing = altAz(B.f);
  const parts = [dir8(facing.az) + " · " + Math.round(facing.alt) + "° up", S.mode === "point" ? "Point" : "Drag"];
  if (S.tOff) parts.push("sky at " + (Math.abs(S.tOff) > 720 ? S.date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }) + " " : "") + clock(S.date));
  let hud = parts.join(" · ");
  if (Date.now() < S.toastUntil) hud = S.toast;
  if ($("hud").textContent !== hud) $("hud").textContent = hud;
}

function loop(ts) {
  const gTarget = S.hiCon >= 0 ? 1 : 0;
  if (Math.abs(S.glow - gTarget) > 0.004) { S.glow += (gTarget - S.glow) * 0.18; if (Math.abs(S.glow - gTarget) <= 0.004) S.glow = gTarget; S.dirty = true; }
  if (S.mode === "point" && S.gotReading) {
    const k = 0.35;
    const nf = [0,1,2].map(i => S.fwd[i] + (S.tf[i] - S.fwd[i]) * k);
    const nu = [0,1,2].map(i => S.up[i] + (S.tu[i] - S.up[i]) * k);
    if (Math.abs(nf[0]-S.fwd[0]) + Math.abs(nf[1]-S.fwd[1]) + Math.abs(nf[2]-S.fwd[2]) > 1e-5) S.dirty = true;
    S.fwd = norm(nf); S.up = norm(nu);
  }
  if ((S.hl.planets || S.hl.moon || S.hl.stars || S.hl.zodiac || S.hl.iss || S.target || S.calibrating) && ts - S.last > 66) { S.last = ts; S.dirty = true; }
  if (S.dirty && S.n) { S.dirty = false; render(); }
  requestAnimationFrame(loop);
}

function starName(i) {
  const n = S.names[S.ids[i]];
  if (!n) return "";
  return typeof n === "string" ? n : (n.name || n.en || "");
}

function conOf(vec) {
  if (!S.verts) return null;
  let best = -1, bd = -2;
  for (let i = 0; i < S.verts.length / 3; i++) {
    const d = S.verts[3*i]*vec[0] + S.verts[3*i+1]*vec[1] + S.verts[3*i+2]*vec[2];
    if (d > bd) { bd = d; best = i; }
  }
  const ang = Math.acos(Math.min(1, bd)) * R2D;
  return { ci: S.vcon[best], exact: ang < 0.4, ang };
}

function selVec(sel) {
  if (sel.type === "body") return sel.body.enu;
  if (sel.type === "dso") return sel.d.enu;
  if (sel.type === "iss") return S.iss.enu;
  if (sel.type === "jmoon") return sel.moon.enu;
  if (sel.type === "zodiac" || sel.type === "con") return eqjToEnuVec(S.cons[sel.ci].disp);
  if (sel.type === "dwarf") return sel.d.enu;
  if (sel.type === "tiangong") return S.tg.enu;
  if (sel.type === "radiant") return sel.r.enu;
  return [S.enu[3*sel.i], S.enu[3*sel.i+1], S.enu[3*sel.i+2]];
}
function select(hit) {
  S.sel = hit; clearHi(); closeMenu();
  // The card must never sit under an open sheet.
  ["tools", "tools2", "tonight"].forEach(id => $(id).classList.add("hidden"));
  S.tonightOpen = false;
  let title, sub, fact = "";
  if (hit.type === "dso") {
    const d = hit.d; title = d.name && d.name !== d.id ? d.name + " (" + d.id + ")" : d.id;
    sub = `${d.type} · brightness ${d.mag} · ${d.alt > 0 ? Math.round(d.alt) + "° up, " + dir8(d.az) : "below horizon"}`;
    fact = d.fact || (d.mag < 6 ? "Visible to the naked eye in dark skies." : "Best seen with binoculars or a telescope.");
  } else if (hit.type === "iss") {
    title = "International Space Station";
    sub = `${S.iss.alt > 0 ? Math.round(S.iss.alt) + "° up, " + dir8(S.iss.az) : "below the horizon"} · ${S.iss.sunlit ? "sunlit" : "in Earth's shadow"}`;
    fact = "It orbits about every 90 minutes at roughly 28,000 km/h and is often the brightest moving point in the sky.";
  } else if (hit.type === "jmoon") {
    const m = hit.moon; title = m.name;
    sub = `Moon of Jupiter · ${m.alt > 0 ? Math.round(m.alt) + "° up, " + dir8(m.az) : "below horizon"}`;
    fact = m.fact;
    S.hiPlanet = "Jupiter"; S.hl.planets = true;
  } else if (hit.type === "zodiac") {
    const c = S.cons[hit.ci], idx = ZODIAC_ORDER.indexOf(c.iau), info = SIGN_INFO[c.iau];
    S.hiCon = hit.ci; S.artCon = hit.ci; S.hl.zodiac = true; S.hl.clear = false;
    title = info ? info[0] : c.name;
    const dates = signDates(idx);
    sub = `Birthday range ${dates ? dates.text : ""} · brightest star ${info ? info[1] : ""}`;
    const inSign = bodiesInSign(idx);
    fact = (info ? info[2] : "") + (inSign.length ? ` In ${title} tonight: ${inSign.join(", ")}.` : ` Nothing bright is in ${title} tonight.`);
    syncChips();
  } else if (hit.type === "dwarf") {
    const d = hit.d; title = d.name;
    sub = `Dwarf planet · brightness ~${d.mag} · ${d.alt > 0 ? Math.round(d.alt) + "° up, " + dir8(d.az) : "below horizon"}`;
    fact = d.fact;
  } else if (hit.type === "tiangong") {
    title = "Tiangong";
    sub = `${S.tg.alt > 0 ? Math.round(S.tg.alt) + "° up, " + dir8(S.tg.az) : "below the horizon"} · ${S.tg.sunlit ? "sunlit" : "in Earth's shadow"}`;
    fact = "China's space station, about 390 km up. Its name means \u201cheavenly palace.\u201d";
  } else if (hit.type === "radiant") {
    const r = hit.r; title = r.name + " radiant";
    sub = `${r.alt > 0 ? Math.round(r.alt) + "° up, " + dir8(r.az) : "below horizon"} · up to ${r.zhr}/hr under dark skies`;
    fact = "Meteors streak away from this point. Look in this general direction, not straight at it — the longest trails appear off to the sides.";
  } else if (hit.type === "con") {
    const c = S.cons[hit.ci], info = CON_NIGHT[c.iau];
    S.hiCon = hit.ci; S.artCon = hit.ci; S.hl.clear = false;
    title = (info && info[0]) || c.name;
    const aa = altAz(eqjToEnuVec(c.disp));
    sub = `Constellation · ${aa.alt > 0 ? Math.round(aa.alt) + "° up, " + dir8(aa.az) : "below horizon"}`;
    fact = info ? info[2] : "Tap a bright star in it to light the whole figure.";
  } else if (hit.type === "body") {
    const b = hit.body; title = b.name;
    sub = b.alt > 0 ? `${Math.round(b.alt)}° above the horizon, toward ${dir8(b.az)}` : "Below the horizon right now";
    if (isFinite(b.dist) && b.dist > 0) {
      const km = b.dist * 149597870.7, lt = b.dist * 499.0; // light-seconds
      const distTxt = km < 2000000 ? Math.round(km).toLocaleString() + " km" : b.dist.toFixed(2) + " AU";
      const ltTxt = lt < 90 ? lt.toFixed(1) + " s" : lt < 5400 ? Math.floor(lt / 60) + "m " + String(Math.round(lt % 60)).padStart(2, "0") + "s" : (lt / 3600).toFixed(1) + " h";
      sub += ` · ${distTxt} away · light ${ltTxt}`;
    }
    fact = FACTS[b.name.toLowerCase()] || "";
    if (PLANETS.includes(b.name)) { S.hiPlanet = b.name; S.hl.planets = true; }
  } else {
    const i = hit.i, nm = starName(i), e = [S.enu[3*i], S.enu[3*i+1], S.enu[3*i+2]], aa = altAz(e);
    title = nm || "Star";
    const c = conOf([S.eqj[3*i], S.eqj[3*i+1], S.eqj[3*i+2]]);
    let cn = "";
    if (c && c.ang < 15) { S.hiCon = c.ci; S.artCon = c.ci; if (ZODIAC.has(S.cons[c.ci].iau)) S.hl.zodiac = true; cn = (c.ang < 3 ? "Part of " : "Near ") + S.cons[c.ci].name + " · "; }
    sub = `${cn}Brightness ${S.mag[i].toFixed(1)} · ${aa.alt > 0 ? Math.round(aa.alt) + "° up, " + dir8(aa.az) : "below horizon"}`;
    fact = FACTS[(nm || "").toLowerCase()] || (nm ? "" : "A star too faint to have a common name.");
  }
  // Photo at the top of the card for Sun/Moon/planets; hidden for other taps.
  const img = cardImg();
  const src = hit.type === "body" ? BODY_IMG[hit.body.name.toLowerCase()] : null;
  if (src) {
    img.alt = hit.body.name;
    img.style.display = "block";
    img.removeAttribute("src");
    img.src = src;
  } else {
    img.style.display = "none";
  }
  $("cardTitle").textContent = title;
  $("cardSub").innerHTML = sub.split(" · ").filter(Boolean)
    .map(s => `<span class="stat">${s.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</span>`).join("");
  $("cardFact").textContent = fact;
  $("cardFact").style.display = fact ? "" : "none";
  S.seenName = title === "Star" ? null : title; updateSeenBtn();
  $("card").classList.remove("hidden"); syncChips(); updateBottomBar(); syncHist(); S.dirty = true;
}

function pick(x, y) {
  const B = basis();
  // ISS: hit-test on demand, so tapping works even with the ISS layer off.
  // Fresh propagate when a TLE is loaded; otherwise fall back to the last
  // known position. Drawing stays gated on the layer — only the hit test
  // is layer-independent.
  let iss = S.iss;
  if (S.satrec) { try { const q = issAt(S.date); if (q) { S.iss = q; iss = q; } } catch (e) {} }
  if (iss) {
    const p = project(iss.enu, B);
    if (p && p[0] > -10 && p[0] < W + 10 && p[1] > -10 && p[1] < H + 10 && Math.hypot(p[0] - x, p[1] - y) < 36) return { type: "iss" };
  }
  // Tiangong: same on-demand hit test as the ISS.
  let tg = S.tg;
  if (S.tgRec) { try { const q = satAt(S.tgRec, S.date); if (q) { S.tg = q; tg = q; } } catch (e) {} }
  if (tg) {
    const p = project(tg.enu, B);
    if (p && p[0] > -10 && p[0] < W + 10 && p[1] > -10 && p[1] < H + 10 && Math.hypot(p[0] - x, p[1] - y) < 36) return { type: "tiangong" };
  }
  // Dwarf planets + active meteor radiant.
  let dw = null, ddw = 34;
  (S.dwarfs || []).forEach(d => {
    const p = project(d.enu, B); if (!p) return;
    const q = Math.hypot(p[0] - x, p[1] - y);
    if (q < ddw) { ddw = q; dw = { type: "dwarf", d }; }
  });
  if (dw) return dw;
  const rad = activeRadiant();
  if (rad) {
    const p = project(rad.enu, B);
    if (p && Math.hypot(p[0] - x, p[1] - y) < 36) return { type: "radiant", r: rad };
  }
  // Jupiter's moons: tappable when zoomed in enough to see them.
  if (S.fov <= DETAIL_FOV) {
    let mb = null, md = 22;
    S.jmoons.forEach(m => {
      const p = project(m.enu, B);
      if (!p) return;
      const q = Math.hypot(p[0] - x, p[1] - y);
      if (q < md) { md = q; mb = { type: "jmoon", moon: m }; }
    });
    if (mb) return mb;
  }
  // DSOs: hit-test on demand from their ENU vectors, layer-independent.
  let db = null, dd = 34;
  S.dsoList.forEach(d => {
    const p = project(d.enu, B);
    if (!p) return;
    const q = Math.hypot(p[0] - x, p[1] - y);
    if (q < dd) { dd = q; db = { type: "dso", d }; }
  });
  if (db) return db;
  let best = null, bd = 40;
  S.bodies.forEach(b => { if (b.sx === b.sx) { const d = Math.hypot(b.sx - x, b.sy - y); if (d < bd) { bd = d; best = { type: "body", body: b }; } } });
  if (best) return best;
  bd = 1e9;
  for (let i = 0; i < S.n; i++) {
    // No horizon gate: any star drawn on screen is tappable, above or below
    // the horizon. The card already says "below horizon" for such taps.
    if (S.scx[i] !== S.scx[i]) continue;
    const d = Math.hypot(S.scx[i] - x, S.scy[i] - y) - (6 - S.mag[i]) * 2.5;
    if (d < bd) { bd = d; best = { type: "star", i }; }
  }
  if (bd < 22) return best;
  // Any constellation label is tappable (zodiac signs open their sign
  // card, the rest a constellation card). Checked last so star taps win.
  if (S.fov >= 100) return null;
  let zb = null, zd = 44;
  S.cons.forEach((c, ci) => {
    if (!c.disp) return;
    const p = project(eqjToEnuVec(c.disp), B); if (!p) return;
    if (p[0] < 0 || p[0] > W || p[1] < 0 || p[1] > H) return;
    const q = Math.hypot(p[0] - x, p[1] - y);
    if (q < zd) { zd = q; zb = { type: ZODIAC.has(c.iau) ? "zodiac" : "con", ci }; }
  });
  return zb;
}

// pointer handling
const ptrs = new Map(); let moved = false, startPt = null, pinch0 = 0, fov0 = 65;
cv.addEventListener("pointerdown", e => {
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 1) { moved = false; startPt = [e.clientX, e.clientY]; }
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0]-b[0], a[1]-b[1]); fov0 = S.fov; moved = true; }
});
cv.addEventListener("pointermove", e => {
  if (!ptrs.has(e.pointerId)) return;
  const prev = ptrs.get(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a[0]-b[0], a[1]-b[1]);
    if (pinch0) S.fov = Math.max(20, Math.min(100, fov0 * pinch0 / d)); S.dirty = true; return;
  }
  if (!moved && Math.hypot(e.clientX - startPt[0], e.clientY - startPt[1]) < 8) return;
  moved = true;
  const dx = e.clientX - prev[0], dy = e.clientY - prev[1], k = S.fov / Math.max(W, H);
  if (S.calibrating && S.mode === "point") {
    // Dragging the sky sideways in Point mode adjusts the compass
    // offset live; the sensors still own the view direction.
    S.calibYaw = ((S.calibYaw + dx * k + 540) % 360) - 180;
    if (S.rawTf) applyCalib();
    else { S.fwd = norm(rotZ(S.fwd, dx * k)); S.up = norm(rotZ(S.up, dx * k)); }
    S.dirty = true;
  } else if (S.mode === "drag" || !S.gotReading) {
    S.az = (S.az - dx * k + 360) % 360; S.alt = Math.max(-89, Math.min(89, S.alt + dy * k));
    S.dirty = true;
  }
  // In Point mode the view follows the phone only; dragging does not move the screen.
});
let lastTap = null;
const endPtr = e => {
  const wasTap = !moved && ptrs.size === 1; ptrs.delete(e.pointerId);
  if (wasTap) {
    const h = pick(e.clientX, e.clientY);
    // Tap outside a sheet/panel closes it (and only it — target, layers
    // and highlights survive). Tapping an object still selects it, which
    // closes the sheet anyway; drags/pinches never reach here.
    if (!h && ["tools", "tools2", "tonight", "calib"].some(id => !$(id).classList.contains("hidden"))) {
      lastTap = null; closeTop(); syncHist(); S.dirty = true;
      if (ptrs.size < 2 && pinch0) { pinch0 = 0; saveSetup(); }
      return;
    }
    if (h && !$("calib").classList.contains("hidden")) endCalib(true);
    const now = Date.now();
    const isDouble = lastTap && now - lastTap.t < 380 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 44;
    lastTap = isDouble ? null : { t: now, x: e.clientX, y: e.clientY };
    if (h) {
      select(h);
      if (isDouble) {
        // Double-tap an object: zoom to it. Drag mode also centers it;
        // Point mode zooms only — the sensors still own the direction.
        S.fov = Math.max(20, Math.min(S.fov, 32));
        if (S.mode === "drag" || !S.gotReading) { const a = altAz(selVec(h)); S.az = a.az; S.alt = Math.max(-89, Math.min(89, a.alt)); }
        saveSetup(); S.dirty = true;
      }
    } else if (!S.calibrating) { S.sel = null; S.target = null; $("findbar").classList.add("hidden"); clearHi(); closeMenu(); $("card").classList.add("hidden"); syncChips(); updateBottomBar(); syncHist(); S.dirty = true; }
  }
  if (ptrs.size < 2 && pinch0) { pinch0 = 0; saveSetup(); }
};
cv.addEventListener("pointerup", endPtr); cv.addEventListener("pointercancel", endPtr);

// Card swipe (Doug, Dec 13): swipe the planet card to step through the
// planets, swipe the zodiac card to step through the signs. Card only —
// sky swipes would fight Drag panning and Point mode's sensors.
function stepCard(dir) {
  if (!S.sel) return false;
  if (S.sel.type === "body" && PLANETS.includes(S.sel.body.name)) {
    const i = (PLANETS.indexOf(S.sel.body.name) + dir + PLANETS.length) % PLANETS.length;
    const b = S.bodies.find(x => x.name === PLANETS[i]);
    if (b) { select({ type: "body", body: b }); return true; }
  }
  if (S.sel.type === "zodiac") {
    const cur = ZODIAC_ORDER.indexOf(S.cons[S.sel.ci].iau);
    const iau = ZODIAC_ORDER[(cur + dir + 12) % 12];
    const ci = S.cons.findIndex(c => c.iau === iau);
    if (ci >= 0) { select({ type: "zodiac", ci }); return true; }
  }
  return false;
}
let cardSwipe = null;
$("card").addEventListener("pointerdown", e => { cardSwipe = [e.clientX, e.clientY]; });
$("card").addEventListener("pointerup", e => {
  if (!cardSwipe) return;
  const dx = e.clientX - cardSwipe[0], dy = e.clientY - cardSwipe[1];
  cardSwipe = null;
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) stepCard(dx < 0 ? 1 : -1);
});

// orientation
function rotZ(v, deg) {
  const a = deg * D2R, c = Math.cos(a), sn = Math.sin(a);
  return [v[0] * c - v[1] * sn, v[0] * sn + v[1] * c, v[2]];
}
function applyCalib() {
  if (!S.rawTf) return;
  S.tf = norm(rotZ(S.rawTf, S.calibYaw)); S.tu = norm(rotZ(S.rawTu, S.calibYaw));
  if (S.calibrating) { S.fwd = S.tf.slice(); S.up = S.tu.slice(); }
  S.dirty = true;
}
function setBasis(r, u, b) {
  S.rawTf = norm([-b[0], -b[1], -b[2]]); S.rawTu = norm(u);
  S.tf = norm(rotZ(S.rawTf, S.calibYaw)); S.tu = norm(rotZ(S.rawTu, S.calibYaw));
  if (!S.gotReading) { S.fwd = S.tf.slice(); S.up = S.tu.slice(); }
  S.gotReading = true; S.dirty = true;
  if (S.autoDrag) setMode("point"); }

let deviceEventsStarted = false, sensorStarted = false;
function startDeviceEvents() {
  if (deviceEventsStarted) return; deviceEventsStarted = true;
  const h = e => {
    if (e.alpha == null) return;
    const a = e.alpha * D2R, b = e.beta * D2R, g = e.gamma * D2R;
    const cX = Math.cos(b), sX = Math.sin(b), cY = Math.cos(g), sY = Math.sin(g), cZ = Math.cos(a), sZ = Math.sin(a);
    const m11 = cZ*cY - sZ*sX*sY, m12 = -cX*sZ, m13 = cY*sZ*sX + cZ*sY;
    const m21 = cY*sZ + cZ*sX*sY, m22 = cZ*cX, m23 = sZ*sY - cZ*cY*sX;
    const m31 = -cX*sY, m32 = sX, m33 = cX*cY;
    setBasis([m11,m21,m31], [m12,m22,m32], [m13,m23,m33]);
  };
  addEventListener("deviceorientationabsolute", h, true);
  if (!("ondeviceorientationabsolute" in window)) addEventListener("deviceorientation", h, true);
}

async function startSensor() {
  if (sensorStarted) return; sensorStarted = true;
  try {
    if ("AbsoluteOrientationSensor" in window) {
      const names = ["accelerometer", "magnetometer", "gyroscope"];
      const perms = await Promise.all(names.map(n => navigator.permissions.query({ name: n }).catch(() => ({ state: "granted" }))));
      if (perms.every(p => p.state !== "denied")) {
        const s = new AbsoluteOrientationSensor({ frequency: 30, referenceFrame: "screen" });
        s.addEventListener("reading", () => {
          if (deviceEventsStarted) { try { s.stop(); } catch (e) {} return; } // fallback already owns the view
          const q = s.quaternion;
          setBasis(qRot(q, [1,0,0]), qRot(q, [0,1,0]), qRot(q, [0,0,1]));
        });
        s.addEventListener("error", () => { if (!S.gotReading) startDeviceEvents(); });
        s.start(); S.haveSensor = true;
        setTimeout(() => { if (!S.gotReading) startDeviceEvents(); }, 1500);
        return;
      }
    }
  } catch (e) {}
  startDeviceEvents();
}

// data
async function fetchJSON(url) {
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(url + " " + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}
async function getJSON(k) {
  try { return await fetchJSON("data/" + FILES[k]); }
  catch (e) { return fetchJSON(CDN + FILES[k]); }
}
async function loadData() {
  const [st, nm, co, li, mw, bd] = await Promise.all([getJSON("stars"), getJSON("names"), getJSON("cons").catch(() => null), getJSON("lines").catch(() => null), getJSON("mw").catch(() => null), getJSON("bounds").catch(() => null)]);
  initMw(mw); initBounds(bd);
  const f = st.features, n = f.length;
  S.n = n; S.mag = new Float32Array(n); S.ids = new Array(n); S.eqj = new Float64Array(3*n); S.enu = new Float64Array(3*n);
  S.scx = new Float32Array(n); S.scy = new Float32Array(n); S.names = nm; S.starCol = new Array(n);
  f.forEach((s, i) => {
    const [lon, lat] = s.geometry.coordinates, v = eqjVec(lon * D2R, lat * D2R);
    S.eqj[3*i] = v[0]; S.eqj[3*i+1] = v[1]; S.eqj[3*i+2] = v[2];
    S.mag[i] = s.properties.mag; S.ids[i] = s.id != null ? s.id : i;
    S.starCol[i] = bvColor(parseFloat(s.properties.bv));
  });
  const vt = [], vcon = [], labels = {};
  if (co && co.features) co.features.forEach(c => {
    const p = c.properties || {}, g = c.geometry && c.geometry.coordinates;
    labels[c.id] = { name: p.en || p.name || c.id, disp: Array.isArray(g) && typeof g[0] === "number" ? g : null };
  });
  const feats = (li && li.features) || [];
  S.cons = feats.map((c, ci) => {
    const lines = [], lb = labels[c.id] || { name: (c.properties && (c.properties.en || c.properties.name)) || c.id, disp: null };
    const segs = c.geometry.type === "MultiLineString" ? c.geometry.coordinates : [c.geometry.coordinates];
    segs.forEach(l => {
      const idx = l.map(pt => { const v = eqjVec(pt[0] * D2R, pt[1] * D2R); vt.push(v[0], v[1], v[2]); vcon.push(ci); return vt.length / 3 - 1; });
      lines.push(idx);
    });
    return { iau: c.id, name: lb.name, lines, disp: lb.disp ? eqjVec(lb.disp[0] * D2R, lb.disp[1] * D2R) : null };
  });
  S.verts = vt.length ? new Float64Array(vt) : null; S.vcon = vcon; S.venu = new Float64Array(vt.length); S.vscr = new Float32Array(2 * vcon.length);
  S.hipIdx = new Map();
  for (let i = 0; i < n; i++) S.hipIdx.set(S.ids[i], i);
  loadArt();
  buildFind();
}

// find
function buildFind() {
  const list = [];
  ["Moon","Sun"].concat(PLANETS).forEach(n => list.push({ label: n, get: () => S.bodies.find(b => b.name === n).enu }));
  S.cons.forEach(c => { if (c.disp) list.push({ label: c.name + " (constellation)", key: c.name, iau: c.iau, get: () => eqjToEnuVec(c.disp) }); });
  for (let i = 0; i < S.n; i++) { const nm = starName(i); if (nm && S.mag[i] < 4) list.push({ label: nm, get: () => [S.enu[3*i], S.enu[3*i+1], S.enu[3*i+2]] }); }
  S.dsoList.forEach(d => list.push({ label: d.name + (d.id.startsWith("M") ? " (" + d.id + ")" : ""), get: () => d.enu }));
  S.jmoons.forEach(m => list.push({ label: m.name + " (Jupiter's moon)", get: () => m.enu }));
  (S.dwarfs || []).forEach(d => list.push({ label: d.name + " (dwarf planet)", get: () => d.enu }));
  // Aliases people actually type.
  const con = iau => { const c = S.cons.find(x => x.iau === iau); return c && c.disp ? () => eqjToEnuVec(c.disp) : null; };
  const star = nm => { for (let i = 0; i < S.n; i++) if (starName(i) === nm) { const j = i; return () => [S.enu[3*j], S.enu[3*j+1], S.enu[3*j+2]]; } return null; };
  const dso = id => { const d = S.dsoList.find(x => x.id === id); return d ? () => d.enu : null; };
  const alias = (label, get, key) => { if (get) list.push({ label, get, key: key || null, alias: true }); };
  alias("Big Dipper", con("UMa"), "Ursa Major");
  alias("Little Dipper", con("UMi"), "Ursa Minor");
  alias("North Star", star("Polaris"));
  alias("Seven Sisters", dso("M45"));
  alias("Orion's Belt", star("Alnilam") || con("Ori"), "Orion");
  alias("Teapot", con("Sgr"), "Sagittarius");
  alias("Great Square", con("Peg"), "Pegasus");
  alias("Scorpio", con("Sco"), "Scorpius");
  alias("Capricorn", con("Cap"), "Capricornus");
  alias("Andromeda Galaxy", dso("M31"));
  alias("Milky Way center", () => eqjToEnuVec(eqjVec(17.761 * 15 * D2R, -29.008 * D2R)));
  const tri = ["Vega", "Deneb", "Altair"].map(star);
  if (tri.every(Boolean)) alias("Summer Triangle", () => norm([0,1,2].map(k => tri.reduce((a, g) => a + g()[k], 0))));
  alias("ISS", () => S.iss ? S.iss.enu : [0, 0, -1]);
  alias("Space Station", () => S.iss ? S.iss.enu : [0, 0, -1]);
  alias("Tiangong", () => S.tg ? S.tg.enu : [0, 0, -1]);
  S.findIndex = list;
}
const normQ = q => q.toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();
function doFind(q) {
  const box = $("findResults"); box.innerHTML = "";
  q = normQ(q); if (!q) return;
  const hits = S.findIndex
    .map(x => { const l = normQ(x.label); const rank = l === q ? 0 : l.startsWith(q) ? 1 : l.includes(q) ? 2 : -1; return { x, rank }; })
    .filter(h => h.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.x.label.length - b.x.label.length);
  if (!hits.length) { box.innerHTML = '<span class="sub">No match — try a planet, constellation or bright star.</span>'; return; }
  hits.slice(0, 8).forEach(({ x }) => {
    const b = document.createElement("button"); b.textContent = x.label;
    b.onclick = () => {
      if (x.label === "ISS" || x.label === "Space Station" || x.label === "Tiangong") { S.hl.iss = true; S.hl.clear = false; ensureTle().then(() => updateSky()); }
      S.target = x;
      if (x.key) { const ci = S.cons.findIndex(c => c.name === x.key); if (ci >= 0) { S.hiCon = ci; S.artCon = ci; S.hl.clear = false; if (ZODIAC.has(S.cons[ci].iau)) S.hl.zodiac = true; } }
      $("findText").textContent = x.label; $("findbar").classList.remove("hidden");
      closeTonight(); syncChips(); S.dirty = true;
    };
    box.appendChild(b);
  });
  if (hits.length > 8) {
    const more = document.createElement("span"); more.className = "sub find-more";
    more.textContent = "+" + (hits.length - 8) + " more — keep typing";
    box.appendChild(more);
  }
}

// ui
function anyOverlay() {
  return ["tools", "tools2", "tonight", "card", "calib"].some(id => !$(id).classList.contains("hidden"))
    || !$("findbar").classList.contains("hidden");
}
function updateBottomBar() {
  const map = [["btnTonight", "tonight"], ["btnTools", "tools"], ["btnTools2", "tools2"]];
  map.forEach(([btn, sheet]) => {
    const on = !$(sheet).classList.contains("hidden");
    $(btn).classList.toggle("on", on); $(btn).setAttribute("aria-pressed", on ? "true" : "false");
  });
  $("btnMode").classList.toggle("on", S.mode === "drag");
  $("btnRed").setAttribute("aria-pressed", S.red ? "true" : "false");
}
// Back (and Escape) closes the topmost sheet/card instead of leaving.
let histPushed = false, suppressPop = false, histTimer = 0;
function syncHist() {
  clearTimeout(histTimer);
  histTimer = setTimeout(() => {
    if (anyOverlay() && !histPushed) { history.pushState({ anasSky: 1 }, ""); histPushed = true; }
    else if (!anyOverlay() && histPushed) { histPushed = false; suppressPop = true; history.back(); }
  }, 60);
}
function closeTop() {
  if (!$("calib").classList.contains("hidden")) { endCalib(true); return true; }
  if (!$("card").classList.contains("hidden")) { $("card").classList.add("hidden"); S.sel = null; clearHi(); syncChips(); }
  else if (["tools", "tools2", "tonight"].some(id => !$(id).classList.contains("hidden"))) closeTonight();
  else if (!$("findbar").classList.contains("hidden")) { S.target = null; $("findbar").classList.add("hidden"); }
  else return false;
  updateBottomBar(); S.dirty = true; return true;
}
addEventListener("popstate", () => {
  if (suppressPop) { suppressPop = false; return; }
  histPushed = false;
  if (closeTop() && anyOverlay()) { history.pushState({ anasSky: 1 }, ""); histPushed = true; }
});
addEventListener("keydown", e => { if (e.key === "Escape") { closeTop(); syncHist(); } });
function openSheet(id) {
  closeMenu(); ["tools", "tools2", "tonight"].forEach(x => $(x).classList.add("hidden"));
  if (id === "tonight") renderTonight(true);
  $(id).classList.remove("hidden"); $("card").classList.add("hidden");
  S.tonightOpen = id === "tonight";
  updateBottomBar(); syncHist();
}
function closeTonight() {
  closeMenu(); $("tools").classList.add("hidden"); $("tools2").classList.add("hidden"); $("tonight").classList.add("hidden");
  S.tonightOpen = false; updateBottomBar(); syncHist();
}
$("toolsClose").onclick = closeTonight; $("tools2Close").onclick = closeTonight; $("tonightClose").onclick = closeTonight;
$("cardClose").onclick = () => { $("card").classList.add("hidden"); S.sel = null; clearHi(); syncChips(); updateBottomBar(); syncHist(); S.dirty = true; };
$("findInput").oninput = e => doFind(e.target.value);
$("findClear").onclick = () => { S.target = null; $("findbar").classList.add("hidden"); syncHist(); S.dirty = true; };
$("btnFind").onclick = () => { openSheet("tools2"); setTimeout(() => { const i = $("findInput"); i.focus(); i.scrollIntoView({ block: "nearest" }); }, 80); };
$("btnRed").onclick = () => { S.red = !S.red; document.body.classList.toggle("red", S.red); localStorage.setItem("red", S.red ? "1" : ""); updateBottomBar(); S.dirty = true; };
function setMode(m, hint, auto) {
  S.mode = m; S.autoDrag = !!auto;
  if (m === "drag") { const B = basis(); const a = altAz(B.f); S.az = a.az; S.alt = a.alt; }
  $("btnMode").textContent = (m === "point" ? "Point" : "Drag");
  if (hint) toast(hint);
  saveSetup(); updateBottomBar();
  S.dirty = true;
}
$("btnMode").onclick = () => setMode(S.mode === "point" ? "drag" : "point");
$("btnReset").onclick = resetView;
function endCalib(save) {
  S.calibrating = false; $("calib").classList.add("hidden");
  if (save) { try { localStorage.setItem("calibYaw", String(S.calibYaw)); localStorage.setItem("calibrated", "1"); } catch (e) {} }
  updateBottomBar(); syncHist(); S.dirty = true;
}
$("btnCalib").onclick = () => {
  closeTonight();
  if (S.mode !== "point") setMode("point"); // calibrating the compass is a Point-mode job
  S.calibrating = true; $("calib").classList.remove("hidden");
  if (!S.gotReading) startSensor();
  toast("Drag sideways on the sky to line it up");
  updateBottomBar(); syncHist(); S.dirty = true;
};
$("btnCalibDone").onclick = () => endCalib(true);
$("calibClose").onclick = () => endCalib(true);
$("btnCalibReset").onclick = () => { S.calibYaw = 0; applyCalib(); toast("Compass offset reset"); };

// deep sky, milky way, ISS, dark skies
const DSO = [
 ["M31","Andromeda Galaxy","Galaxy",0.712,41.27,3.4,"The nearest large galaxy, about 2.5 million light-years away."],
 ["M33","Triangulum Galaxy","Galaxy",1.565,30.66,5.7,"A faint spiral galaxy in our Local Group. Dark skies help."],
 ["NGC869","Double Cluster","Cluster",2.333,57.13,4.3,"Two young star clusters side by side in Perseus."],
 ["M45","Pleiades","Cluster",3.783,24.12,1.6,"The Seven Sisters, a young star cluster about 440 light-years away."],
 ["M42","Orion Nebula","Nebula",5.590,-5.39,4.0,"A stellar nursery you can see as a fuzzy star in Orion's sword."],
 ["M1","Crab Nebula","Nebula",5.575,22.01,8.4,"The remains of a star that exploded in the year 1054."],
 ["M36","M36","Cluster",5.605,34.14,6.0,""],["M37","M37","Cluster",5.873,32.55,5.6,""],["M38","M38","Cluster",5.478,35.85,6.4,""],
 ["M35","M35","Cluster",6.148,24.33,5.3,""],["M41","M41","Cluster",6.767,-20.76,4.5,""],
 ["M44","Beehive Cluster","Cluster",8.667,19.67,3.7,"An open cluster visible as a hazy patch in dark skies."],
 ["M81","Bode's Galaxy","Galaxy",9.926,69.07,6.9,"A bright spiral about 12 million light-years away, near the Big Dipper."],["M82","Cigar Galaxy","Galaxy",9.931,69.68,8.4,"A starburst galaxy about 12 million light-years away, forming stars ten times faster than the Milky Way."],
 ["M104","Sombrero Galaxy","Galaxy",12.667,-11.62,8.0,"A spiral with a bright core and dark dust lane, about 29 million light-years away."],
 ["M51","Whirlpool Galaxy","Galaxy",13.498,47.20,8.4,"A spiral galaxy about 23 million light-years away."],
 ["M101","Pinwheel Galaxy","Galaxy",14.053,54.35,7.9,"A large face-on spiral about 21 million light-years away, nearly twice the Milky Way's width."],
 ["NGC5139","Omega Centauri","Cluster",13.446,-47.48,3.9,"The largest globular cluster, visible from southern latitudes."],
 ["M3","M3","Cluster",13.703,28.38,6.2,""],["M5","M5","Cluster",15.310,2.08,5.7,""],
 ["M13","Hercules Cluster","Cluster",16.695,36.46,5.8,"A ball of several hundred thousand stars, about 22,000 light-years away."],
 ["M4","M4","Cluster",16.393,-26.53,5.6,""],["M92","M92","Cluster",17.285,43.14,6.4,""],
 ["M6","Butterfly Cluster","Cluster",17.668,-32.22,4.2,""],["M7","Ptolemy's Cluster","Cluster",17.898,-34.79,3.3,""],
 ["M20","Trifid Nebula","Nebula",18.043,-23.03,6.3,""],["M8","Lagoon Nebula","Nebula",18.063,-24.38,6.0,"A glowing cloud of gas in Sagittarius."],
 ["M17","Omega Nebula","Nebula",18.347,-16.18,6.0,""],["M22","M22","Cluster",18.607,-23.90,5.1,""],["M11","Wild Duck Cluster","Cluster",18.852,-6.27,6.3,""],
 ["M57","Ring Nebula","Nebula",18.893,33.03,8.8,"A dying star's shell of gas, about 2,300 light-years away."],
 ["M27","Dumbbell Nebula","Nebula",19.993,22.72,7.5,"One of the brightest planetary nebulae."],
 ["M15","M15","Cluster",21.500,12.17,6.2,""],["M52","M52","Cluster",23.403,61.59,6.9,""],
 ["LMC","Large Magellanic Cloud","Galaxy",5.393,-69.75,0.9,"A small galaxy orbiting ours, visible to the naked eye from the south."],
 ["SMC","Small Magellanic Cloud","Galaxy",0.877,-72.8,2.7,"A companion galaxy to the Milky Way, visible from the south."],
 ["NGC104","47 Tucanae","Cluster",0.402,-72.08,4.0,"A bright globular cluster in the southern sky."],
 ["M32","M32","Galaxy",0.7116,40.865,8.1,"A dwarf elliptical satellite of the Andromeda Galaxy, about 2.5 million light-years away."],
 ["M49","M49","Galaxy",12.4963,8.000,8.4,"The brightest galaxy in the Virgo Cluster, a giant elliptical about 56 million light-years away."],
 ["M58","M58","Galaxy",12.6288,11.818,9.7,"A barred spiral in the Virgo Cluster, about 63 million light-years away."],
 ["M59","M59","Galaxy",12.7006,11.647,9.6,"An elliptical galaxy in the Virgo Cluster, about 60 million light-years away."],
 ["M60","M60","Galaxy",12.7278,11.553,8.8,"A giant elliptical in Virgo, about 55 million light-years away, with a spiral companion overlapping it."],
 ["M61","M61","Galaxy",12.3653,4.474,9.7,"A face-on spiral in Virgo, about 52 million light-years away, prone to supernovae."],
 ["M63","Sunflower Galaxy","Galaxy",13.2637,42.029,8.6,"A spiral about 37 million light-years away, its arms broken into feathery patches."],
 ["M64","Black Eye Galaxy","Galaxy",12.9455,21.683,8.5,"A spiral with a dark dust lane across its bright core, about 24 million light-years away."],
 ["M74","Phantom Galaxy","Galaxy",1.6116,15.783,9.4,"A face-on spiral about 30 million light-years away; faint and hard despite its size."],
 ["M77","M77","Galaxy",2.7113,-0.013,8.9,"The brightest Seyfert galaxy, with an active black-hole nucleus, about 47 million light-years away."],
 ["M83","Southern Pinwheel Galaxy","Galaxy",13.6169,-29.866,7.6,"A barred spiral about 15 million light-years away, rich in supernovae."],
 ["M84","M84","Galaxy",12.4177,12.887,9.1,"A lenticular galaxy in the core of the Virgo Cluster, about 60 million light-years away."],
 ["M86","M86","Galaxy",12.4366,12.946,8.9,"A lenticular galaxy in Virgo falling toward us, so its light is blueshifted."],
 ["M87","M87","Galaxy",12.5160,12.270,8.6,"A giant elliptical in Virgo; its black hole was the first ever photographed, in 2019."],
 ["M88","M88","Galaxy",12.5331,14.420,9.6,"A spiral in Coma Berenices, about 47 million light-years away."],
 ["M90","M90","Galaxy",12.6138,13.163,9.5,"A spiral in Virgo moving toward us, about 58 million light-years away."],
 ["M91","M91","Galaxy",12.5907,14.496,10.2,"A barred spiral in Coma Berenices, one of the faintest Messier galaxies."],
 ["M94","Cat's Eye Galaxy","Galaxy",12.8481,41.120,8.2,"A spiral with a bright inner ring of young stars, about 16 million light-years away."],
 ["M95","M95","Galaxy",10.7327,11.704,9.7,"A barred spiral in Leo, about 33 million light-years away."],
 ["M96","M96","Galaxy",10.7794,11.820,9.2,"A spiral in Leo, about 31 million light-years away."],
 ["M98","M98","Galaxy",12.2301,14.900,10.1,"An edge-on spiral in Coma Berenices moving toward us, about 44 million light-years away."],
 ["M99","M99","Galaxy",12.3138,14.416,9.9,"A grand-design spiral in Coma Berenices, about 50 million light-years away."],
 ["M100","M100","Galaxy",12.3819,15.822,9.3,"A grand-design spiral in Coma Berenices, about 55 million light-years away."],
 ["M106","M106","Galaxy",12.3160,47.304,8.4,"A spiral about 24 million light-years away, with extra arms that glow in radio and X-rays."],
 ["M108","Surfboard Galaxy","Galaxy",11.1919,55.674,10.0,"An edge-on barred spiral near the Big Dipper's bowl, about 46 million light-years away."],
 ["M109","Vacuum Cleaner Galaxy","Galaxy",11.9600,53.375,9.8,"A barred spiral near Phecda in the Big Dipper, about 80 million light-years away."],
 ["M110","M110","Galaxy",0.6728,41.685,8.5,"A dwarf elliptical satellite of the Andromeda Galaxy, about 2.7 million light-years away."],
 ["NGC5128","Centaurus A","Galaxy",13.4243,-43.019,6.8,"The nearest active galaxy, about 12 million light-years away, split by a dark dust lane."],
 ["NGC253","Sculptor Galaxy","Galaxy",0.7925,-25.289,7.1,"A starburst spiral about 11 million light-years away, brightest of the Sculptor group."],
 ["NGC4565","Needle Galaxy","Galaxy",12.6058,25.988,9.6,"A classic edge-on spiral in Coma Berenices, about 40 million light-years away."],
 ["NGC891","NGC 891","Galaxy",2.3758,42.348,10.1,"An edge-on spiral in Andromeda with a dark dust lane, about 30 million light-years away."],
 ["NGC4945","NGC 4945","Galaxy",13.0909,-49.468,8.7,"A barred spiral in Centaurus about 12 million light-years away, much like the Milky Way."],
 ["ALBIREO","Albireo","Double star",19.512,27.960,3.1,"The beak of Cygnus splits into gold and sapphire in binoculars — the prettiest double star in the sky."],
 ["MIZAR","Mizar","Double star",13.399,54.925,2.3,"The middle star of the Big Dipper's handle. Mizar and Alcor were an ancient eyesight test; a telescope splits Mizar itself in two."],
 ["EPSLYR","Double Double","Double star",18.744,39.670,4.7,"Epsilon Lyrae: binoculars show two stars, a telescope shows each of those is itself a pair — four stars in all."],
 ["ALMACH","Almach","Double star",2.065,42.330,2.3,"Gamma Andromedae: a gold giant with a blue-green companion, a rival to Albireo for color contrast."],
 ["CORCAROLI","Cor Caroli","Double star",12.934,38.318,2.9,"The brightest star in Canes Venatici, a wide white-and-lilac pair made for small telescopes."]
];
// Double-star components: position angle (deg, companion from primary),
// separation (arcsec), component colors. On screen the separation is
// exaggerated like Jupiter's moons so the pair visibly splits at phone
// zoom; colors and orientation are the real ones.
const DOUBLES = {
  ALBIREO: { pa: 54, sep: 34, cols: ["#ffd9a0", "#9fc4ff"] },
  MIZAR: { pa: 153, sep: 14, cols: ["#ffffff", "#dfe8ff"] },
  EPSLYR: { pa: 173, sep: 208, cols: ["#ffffff", "#ffe9c4"] },
  ALMACH: { pa: 63, sep: 10, cols: ["#ffd9a0", "#a8e6d5"] },
  CORCAROLI: { pa: 228, sep: 19, cols: ["#ffffff", "#d9c8ff"] }
};
// Dwarf planets. Pluto comes from Astronomy Engine; Ceres and Vesta are
// not in the lib, so they use J2000 Keplerian elements (JPL small-body
// values) propagated with Kepler's equation — marker-grade accuracy
// (arcminutes), noted as approximate on the card.
const DWARFS = [
  { name: "Pluto", mag: 14.4, fact: "The famous dwarf planet, about 5.9 billion km out in the Kuiper Belt. A big telescope shows it as a starlike point." },
  { name: "Ceres", mag: 8, el: { a: 2.7675, e: 0.0758, i: 10.59, node: 80.33, peri: 72.58, m0: 77.37 },
    fact: "The largest object in the asteroid belt and the only dwarf planet in the inner solar system. Binoculars can catch it near opposition. Position approximate." },
  { name: "Vesta", mag: 7, el: { a: 2.3618, e: 0.0887, i: 7.140, node: 103.71, peri: 151.66, m0: 340.2 },
    fact: "The brightest asteroid — sometimes visible to the naked eye from dark skies. Position approximate." }
];
function dwarfEnu(d, date) {
  if (!d.el) { // Pluto via the lib
    const eq = Astronomy.Equator("Pluto", Astronomy.MakeTime(date), S.obs, false, true);
    return eqjToEnuVec(eqjVec(eq.ra * 15 * D2R, eq.dec * D2R));
  }
  const el = d.el, days = (date.getTime() - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const M = ((el.m0 + 0.9856076686 / Math.pow(el.a, 1.5) * days) % 360) * D2R;
  let E = M;
  for (let k = 0; k < 6; k++) E = E - (E - el.e * Math.sin(E) - M) / (1 - el.e * Math.cos(E));
  const xv = el.a * (Math.cos(E) - el.e), yv = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
  const nu = Math.atan2(yv, xv), r = Math.hypot(xv, yv);
  const u = nu + el.peri * D2R, node = el.node * D2R, inc = el.i * D2R;
  // Heliocentric ecliptic coords (AU)
  const hx = r * (Math.cos(node) * Math.cos(u) - Math.sin(node) * Math.sin(u) * Math.cos(inc));
  const hy = r * (Math.sin(node) * Math.cos(u) + Math.cos(node) * Math.sin(u) * Math.cos(inc));
  const hz = r * (Math.sin(u) * Math.sin(inc));
  // Earth heliocentric = -(Sun geocentric). GeoVector is equatorial, so
  // rotate the Sun vector into ecliptic coords before adding.
  const sv = Astronomy.GeoVector("Sun", date, false);
  const eps = 23.43928 * D2R;
  const gx = hx + sv.x;
  const gy = hy + sv.y * Math.cos(eps) + sv.z * Math.sin(eps);
  const gz = hz - sv.y * Math.sin(eps) + sv.z * Math.cos(eps);
  // Ecliptic -> equatorial (rotate about x by obliquity)
  return eqjToEnuVec(norm([gx, gy * Math.cos(eps) - gz * Math.sin(eps), gy * Math.sin(eps) + gz * Math.cos(eps)]));
}
function initExtras() {
  S.dwarfs = DWARFS.map(d => ({ ...d, enu: [0, 0, -1], alt: -90, az: 0 }));
  S.dsoList = DSO.map(([id, name, type, ra, dec, mag, fact]) => ({ id, name, type, mag, fact, v: eqjVec(ra * 15 * D2R, dec * D2R), tmp: new Float64Array(3), enu: [0, 0, -1], alt: -90, az: 0 }));
  S.jmoons = [
    ["io", "Io", "The most volcanic body in the solar system, squeezed by Jupiter's gravity."],
    ["europa", "Europa", "An ice shell over a deep salty ocean — a top place to look for life."],
    ["ganymede", "Ganymede", "The largest moon in the solar system, bigger than Mercury."],
    ["callisto", "Callisto", "An ancient, heavily cratered ice world, the outermost of the four."]
  ].map(([key, name, fact]) => ({ key, name, fact, enu: [0, 0, -1], alt: -90, az: 0, sx: NaN, sy: NaN }));
}

function parseTle(txt) {
  const t = txt.trim().split(/\r?\n/).map(x => x.trim()).filter(Boolean), i = t.findIndex(x => x.startsWith("1 "));
  return i >= 0 && t[i + 1] && t[i + 1].startsWith("2 ") ? { l1: t[i], l2: t[i + 1], at: Date.now() } : null;
}
// Space stations: ISS (25544) and Tiangong (48274) share the ISS chip —
// no new chip (Doug, Dec 13). Same TLE sources and propagation for both.
const STATIONS = [
  { key: "iss", name: "ISS", norad: 25544, store: "issTle" },
  { key: "tg", name: "Tiangong", norad: 48274, store: "tgTle" }
];
const tleFlight = {};
async function ensureStationTleRaw(st) {
  if (!window.satellite) return false;
  let c = null; try { c = JSON.parse(localStorage.getItem(st.store) || "null"); } catch (e) {}
  if (!c || Date.now() - c.at > 12 * 3600000) {
    const urls = st.key === "iss"
      ? [`https://api.wheretheiss.at/v1/satellites/${st.norad}/tles?format=text`, `https://celestrak.org/NORAD/elements/gp.php?CATNR=${st.norad}&FORMAT=TLE`]
      : [`https://celestrak.org/NORAD/elements/gp.php?CATNR=${st.norad}&FORMAT=TLE`];
    for (const u of urls) {
      try {
        const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 8000);
        const r = await fetch(u, { signal: ctl.signal }); clearTimeout(to);
        if (r.ok) { const n = parseTle(await r.text()); if (n) { c = n; localStorage.setItem(st.store, JSON.stringify(c)); break; } }
      } catch (e) {}
    }
  }
  if (!c) return false;
  if (st.key === "iss") { S.satrec = satellite.twoline2satrec(c.l1, c.l2); S.tleAt = c.at; }
  else { S.tgRec = satellite.twoline2satrec(c.l1, c.l2); S.tgTleAt = c.at; }
  return true;
}
function ensureStationTle(st) {
  if (!tleFlight[st.key]) tleFlight[st.key] = ensureStationTleRaw(st).finally(() => { delete tleFlight[st.key]; });
  return tleFlight[st.key];
}
async function ensureTle() {
  const rs = await Promise.all(STATIONS.map(ensureStationTle));
  return rs.some(Boolean);
}
function satAt(rec, date) {
  if (!rec) return null;
  const pv = satellite.propagate(rec, date); if (!pv.position) return null;
  const gmst = satellite.gstime(date), ecf = satellite.eciToEcf(pv.position, gmst);
  const gd = { longitude: S.obs.longitude * D2R, latitude: S.obs.latitude * D2R, height: (S.obs.height || 0) / 1000 };
  const la = satellite.ecfToLookAngles(gd, ecf), el = la.elevation, az = la.azimuth;
  const sv = Astronomy.GeoVector("Sun", date, false), sl = Math.hypot(sv.x, sv.y, sv.z);
  const r = pv.position, dd = r.x * sv.x / sl + r.y * sv.y / sl + r.z * sv.z / sl, perp = Math.sqrt(Math.max(0, r.x*r.x + r.y*r.y + r.z*r.z - dd * dd));
  return { enu: [Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el)], alt: el * R2D, az: ((az * R2D) % 360 + 360) % 360, sunlit: !(dd < 0 && perp < 6371) };
}
function issAt(date) { return satAt(S.satrec, date); }
function updateStation(rec, curKey, pathKey, pastKey) {
  const now = S.date, cur = satAt(rec, now); if (!cur) return;
  const keep = S[curKey]; S[curKey] = cur; if (keep) { S[curKey].sx = keep.sx; S[curKey].sy = keep.sy; }
  S[pathKey] = [];
  for (let s = 0; s <= 600; s += 30) { const q = satAt(rec, new Date(now.getTime() + s * 1000)); if (q) S[pathKey].push(q.enu); }
  S[pastKey] = [];
  for (let s = -300; s < 0; s += 30) { const q = satAt(rec, new Date(now.getTime() + s * 1000)); if (q) S[pastKey].push(q.enu); }
}
function updateIss() {
  if (S.satrec) updateStation(S.satrec, "iss", "issPath", "issPast");
  if (S.tgRec) updateStation(S.tgRec, "tg", "tgPath", "tgPast");
}
function computePasses(rec, name) {
  const out = [], start = S.date.getTime(); let seg = null;
  for (let m = 0; m <= 2880; m++) {
    const d = new Date(start + m * 60000), q = satAt(rec, d);
    if (q && q.alt > 0) {
      if (!seg) seg = { name, start: d, startAz: q.az, max: 0, maxAt: d, vis: false };
      if (q.alt > seg.max) { seg.max = q.alt; seg.maxAt = d; }
      seg.endAz = q.az; seg.end = d;
      if (q.alt > 10 && q.sunlit) {
        const t = Astronomy.MakeTime(d), eq = Astronomy.Equator("Sun", t, S.obs, true, true);
        if (Astronomy.Horizon(t, S.obs, eq.ra, eq.dec, "normal").altitude < -6) seg.vis = true;
      }
    } else if (seg) { out.push(seg); seg = null; }
  }
  return out.filter(p => p.vis && p.max >= 15);
}

let issGen = 0;
async function renderIss() {
  const el = $("issList"), sec = $("issSection"), gen = ++issGen;
  try {
    if (!S.satrec && !S.tgRec && !(await ensureTle())) {
      if (gen === issGen && sec) sec.classList.add("hidden");
      return;
    }
    if (gen !== issGen) return;
    if (!S.issPasses || Math.abs(S.date.getTime() - S.issPassAt) > 600000) {
      let all = [];
      if (S.satrec) all = all.concat(computePasses(S.satrec, "ISS"));
      if (S.tgRec) all = all.concat(computePasses(S.tgRec, "Tiangong"));
      S.issPasses = all.sort((a, b) => a.maxAt - b.maxAt).slice(0, 6);
      S.issPassAt = S.date.getTime();
    }
    const rows = S.issPasses.map(p => `<button class="row rowbtn" data-find-station="${p.name}"><span>${p.name} · ${p.maxAt.toLocaleDateString([], { weekday: "short" })} ${clock(p.maxAt)}</span><span class="mid dim" data-countdown="${p.maxAt.getTime()}">${fmtCountdown(p.maxAt.getTime() - S.date.getTime())}</span><span class="r up">${Math.round(p.max)}° max · ${dir8(p.startAz)} to ${dir8(p.endAz)}</span></button>`).join("");
    if (sec) sec.classList.toggle("hidden", !rows);
    setHTML(el, rows);
    tickCountdowns();
  } catch (e) { if (sec) sec.classList.add("hidden"); }
}
$("btnDark").onclick = () => window.open(`https://www.google.com/maps/search/dark+sky+park/@${S.obs.latitude.toFixed(4)},${S.obs.longitude.toFixed(4)},9z`, "_blank");
$("btnLP").onclick = () => window.open(`https://www.lightpollutionmap.info/#zoom=8&lat=${S.obs.latitude.toFixed(4)}&lon=${S.obs.longitude.toFixed(4)}`, "_blank");

// sky score, events, time travel

let wx = null, wxFlight = null, scoreGen = 0;
async function loadWx() {
  if (wx && Date.now() - wx.at < 1800000 && Math.abs(wx.lat - S.obs.latitude) < 0.1 && Math.abs(wx.lon - S.obs.longitude) < 0.1) return wx;
  if (wxFlight) return wxFlight;
  const lat = S.obs.latitude, lon = S.obs.longitude;
  wxFlight = (async () => {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&hourly=cloud_cover&forecast_days=2&timezone=auto`;
      const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) throw new Error("wx");
      wx = { at: Date.now(), lat, lon, j: await r.json() }; return wx;
    } catch (e) {
      if (wx) return wx; // last good forecast beats an error flash
      throw e;
    } finally { clearTimeout(to); wxFlight = null; }
  })();
  return wxFlight;
}
async function renderScore() {
  const el = $("skyScore"), gen = ++scoreGen;
  try {
    const { j } = await loadWx();
    if (gen !== scoreGen) return; // a newer render owns the panel
    const off = j.utc_offset_seconds || 0, ref = S.date.getTime() - 1800000, hours = [], strip = [];
    j.hourly.time.forEach((tm, i) => {
      const ms = Date.parse(tm + "Z") - off * 1000; if (ms < ref) return;
      const c = j.hourly.cloud_cover[i];
      if (strip.length < 12) strip.push({ ms, c });
      const t = Astronomy.MakeTime(new Date(ms)), eq = Astronomy.Equator("Sun", t, S.obs, true, true);
      if (Astronomy.Horizon(t, S.obs, eq.ra, eq.dec, "normal").altitude < -12) hours.push({ ms, c });
    });
    // Cloud strip: next 12 hours, bar height = cloud cover.
    const cs = $("cloudStrip");
    if (cs && strip.length) setHTML(cs,
      '<div class="cloud-strip">' +
      strip.map(h => `<span class="cloud-cell" title="${clock(new Date(h.ms))} · ${Math.round(h.c)}% cloud"><span class="cloud-bar" style="height:${Math.max(4, Math.round(h.c))}%"></span><span class="cloud-hr">${new Date(h.ms).getHours()}</span></span>`).join("") +
      '</div>');
    const win = hours.slice(0, 8);
    const bortle = bortleEstimate(S.obs.latitude, S.obs.longitude).split(" (")[0];
    if (!win.length) { setHTML(el, `<div class="row"><span>Sky score</span><span class="mid dim">no dark hours in forecast</span><span class="r dim">${bortle}</span></div>`); return; }
    const avg = win.reduce((sum, h) => sum + h.c, 0) / win.length;
    const mt = Astronomy.MakeTime(new Date(win[Math.floor(win.length / 2)].ms));
    const meq = Astronomy.Equator("Moon", mt, S.obs, true, true), mh = Astronomy.Horizon(mt, S.obs, meq.ra, meq.dec, "normal");
    const ill = Astronomy.Illumination("Moon", mt).phase_fraction, pen = mh.altitude > 0 ? ill * 25 : 0;
    const score = Math.max(0, Math.min(100, Math.round(100 - avg - pen)));
    const label = score >= 80 ? "Great" : score >= 60 ? "Good" : score >= 40 ? "Fair" : "Poor";
    setHTML(el, `<div class="row"><span>Sky score <b class="up">${score} · ${label}</b></span><span class="mid dim">Clouds ~${Math.round(avg)}%${mh.altitude > 0 ? " · Moon up" : ""}</span><span class="r dim">${bortle}</span></div>`);
  } catch (e) {
    if (!el._h) { setHTML(el, ""); el.style.minHeight = "0"; }
  }
}

// name, peak month, peak day, radiant RA (hours), radiant Dec, ZHR (ideal dark-sky rate)
const SHOWERS = [
  ["Quadrantids",1,4,15.30,49,110],["Lyrids",4,22,18.10,34,18],["Eta Aquariids",5,6,22.50,-1,50],
  ["Perseids",8,12,3.10,58,100],["Orionids",10,21,6.30,16,20],["Leonids",11,17,10.10,22,15],
  ["Geminids",12,14,7.50,33,120],["Ursids",12,22,14.50,76,10]
];
// The shower whose peak is within 3 days, if any — radiants only mark the
// map near peak nights, never as permanent clutter.
function activeRadiant() {
  const now = S.date.getTime();
  for (const [name, m, d, ra, dec, zhr] of SHOWERS) {
    for (const yr of [S.date.getFullYear() - 1, S.date.getFullYear(), S.date.getFullYear() + 1]) {
      const peak = new Date(yr, m - 1, d, 22, 0).getTime();
      if (Math.abs(now - peak) <= 3 * 86400000) {
        const enu = eqjToEnuVec(eqjVec(ra * 15 * D2R, dec * D2R));
        return { name, zhr, ra, dec, enu, ...altAz(enu) };
      }
    }
  }
  return null;
}
function upcomingEvents() {
  const now = S.date, t = Astronomy.MakeTime(now), lim = now.getTime() + 120 * 86400000, ev = [];
  [[0, "New Moon"], [180, "Full Moon"]].forEach(([deg, name]) => {
    let tt = Astronomy.SearchMoonPhase(deg, t, 120), n = 0;
    while (tt && tt.date.getTime() < lim && n < 3) { ev.push({ id: name + tt.date.toDateString(), name, at: tt.date }); tt = Astronomy.SearchMoonPhase(deg, tt.AddDays(1), 120); n++; }
  });
  SHOWERS.forEach(([name, m, d]) => {
    let dt = new Date(now.getFullYear(), m - 1, d, 22, 0);
    if (dt.getTime() < now.getTime() - 86400000) dt = new Date(now.getFullYear() + 1, m - 1, d, 22, 0);
    if (dt.getTime() < lim) ev.push({ id: name + dt.getFullYear(), name: name + " meteor shower peak (approx.)", at: dt });
  });
  try {
    const lon = ((Astronomy.SunPosition(t).elon % 360) + 360) % 360;
    const nextIdx = (Math.floor(lon / 30) + 1) % 12;
    const en = Astronomy.SearchSunLongitude(nextIdx * 30, t, 40);
    if (en && en.date.getTime() < lim) ev.push({ id: "sun" + nextIdx + en.date.toDateString(), name: "Sun enters " + SIGN_INFO[ZODIAC_ORDER[nextIdx]][0], at: en.date });
  } catch (e) {}
  try { const ec = Astronomy.SearchLunarEclipse(t); if (ec.kind !== "penumbral" && ec.peak.date.getTime() < lim + 60 * 86400000) ev.push({ id: "ecl" + ec.peak.date.toDateString(), name: "Lunar eclipse, " + ec.kind + " (check visibility)", at: ec.peak.date }); } catch (e) {}
  return ev.sort((x, y) => x.at - y.at).slice(0, 6);
}
let eventsKey = "";
function renderEvents() {
  const key = S.date.toDateString() + "|" + Math.floor(S.date.getTime() / 3600000);
  if (key === eventsKey) return; eventsKey = key;
  setHTML($("events"), upcomingEvents().map(e => {
    const body = /Moon/.test(e.name) ? ' data-find-body="Moon"' : "";
    const tag = body ? "button" : "div";
    const days = Math.round((new Date(e.at).setHours(0,0,0,0) - new Date(S.date).setHours(0,0,0,0)) / 86400000);
    const when = days <= 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + "d";
    return `<${tag} class="row${body ? " rowbtn" : ""}"${body}><span>${e.name}</span><span class="mid dim">${when}</span><span class="r dim">${e.at.toLocaleDateString([], { month: "short", day: "numeric" })}</span></${tag}>`;
  }).join(""));
}

// ---- Round C pick cards (Doug, Dec 16): Best next 30 min + Constellation
// of the night, both in the Tonight panel. No new chips. One honest pick
// each, computed from the same astronomy data as the rest of the app;
// below-horizon picks stay tappable and dimmed, never hidden or blocked.

// Scoring only — no DOM, no Astronomy — so it can be stub-tested
// outside the app. Candidates carry their own facts.
// [round-c-pure]
function scoreBest30(c) {
  if (!c || !c.special) return -1000 + (c ? (c.fallbackRank != null ? c.fallbackRank : (c.alt || 0)) : 0);
  if (c.kind === "station") return 1000 + (c.peakAlt || 0) - (c.inMin || 0) * 0.5;
  if (c.kind === "planet") return 500 - (c.mag || 0) * 25 + Math.min(c.alt || 0, 60) * 0.5 - (c.inMin || 0) * 0.3;
  if (c.kind === "shower") return 480 + Math.min(c.zhr || 0, 120) * 0.8 + Math.min(c.alt || 0, 60) * 0.3;
  if (c.kind === "moon") return 435 + (c.ill || 0) * 40 + Math.min(c.alt || 0, 60) * 0.3 - (c.inMin || 0) * 0.3;
  return 0;
}
function pickBest30(cands) {
  let best = null, bs = -Infinity;
  (cands || []).forEach(c => {
    const sc = scoreBest30(c);
    if (sc > bs || (sc === bs && best && (c.inMin || 0) < (best.inMin || 0))) { bs = sc; best = c; }
  });
  return best;
}
function scoreConstellation(c) {
  const peak = c.peakAlt || 0;
  const altScore = peak <= 0 ? peak : peak < 25 ? peak * 1.2 : peak <= 70 ? 30 + (peak - 25) * 0.4 : 48 - (peak - 70) * 0.5;
  return (c.prominence || 1) * 12 + altScore + (c.hoursUp || 0) * 4;
}
function pickConstellation(cands) {
  let best = null, bs = -Infinity;
  (cands || []).forEach(c => {
    const sc = scoreConstellation(c);
    if (sc > bs) { bs = sc; best = c; }
  });
  return best;
}
// [/round-c-pure]

// Well-known constellations eligible for Constellation of the night:
// IAU -> [proper name, prominence 1-5, one-line story].
const CON_NIGHT = {
  Ori: ["Orion", 5, "The hunter, Betelgeuse on one shoulder, Rigel at his foot."],
  UMa: ["Ursa Major", 5, "The Great Bear — its brightest stars form the Big Dipper."],
  Cas: ["Cassiopeia", 5, "The queen on her throne, drawn as a bright W in the north."],
  Cyg: ["Cygnus", 5, "The swan flying down the Milky Way, Deneb at its tail."],
  Leo: ["Leo", 5, "The Nemean lion, with Regulus marking its heart."],
  Sco: ["Scorpius", 5, "The scorpion whose sting felled Orion; Antares is its heart."],
  Gem: ["Gemini", 5, "The twins Castor and Pollux, side by side in the winter sky."],
  Tau: ["Taurus", 5, "The bull, red Aldebaran for an eye, the Pleiades on its back."],
  CMa: ["Canis Major", 5, "The greater dog, with Sirius, the brightest star, at its chest."],
  UMi: ["Ursa Minor", 4, "The Little Bear, with Polaris, the North Star, at its tail tip."],
  Lyr: ["Lyra", 4, "The lyre of Orpheus, anchored by bright blue-white Vega."],
  Aql: ["Aquila", 4, "The eagle that carried Zeus's thunderbolts; Altair is its eye."],
  Boo: ["Boötes", 4, "The herdsman following the bears; Arcturus is its bright knee."],
  Aur: ["Auriga", 4, "The charioteer carrying a goat; Capella shines on his shoulder."],
  Per: ["Perseus", 4, "The hero who rescued Andromeda, holding Medusa's head."],
  And: ["Andromeda", 4, "The princess chained to a rock, saved by Perseus."],
  Peg: ["Pegasus", 4, "The winged horse, marked by the Great Square of Pegasus."],
  Sgr: ["Sagittarius", 4, "The archer aiming at Scorpius, before the Milky Way's core."],
  Vir: ["Virgo", 4, "Astraea, goddess of justice, with Spica as a sheaf of wheat."],
  Her: ["Hercules", 3, "The hero on one knee, home to the great cluster M13."],
  Oph: ["Ophiuchus", 3, "The serpent-bearer, wrestling a snake across the summer sky."],
  CrB: ["Corona Borealis", 3, "The Northern Crown, a small arc of stars near Boötes."],
  CVn: ["Canes Venatici", 3, "The hunting dogs, under the Big Dipper's handle."],
  CMi: ["Canis Minor", 3, "The lesser dog, marked by bright Procyon."],
  Ari: ["Aries", 3, "The golden ram whose fleece Jason sailed to find."],
  Psc: ["Pisces", 3, "Aphrodite and Eros as two fish, escaping Typhon."],
  Aqr: ["Aquarius", 3, "Ganymede, cup-bearer to the gods, pouring out the waters."],
  Cap: ["Capricornus", 3, "The sea-goat who helped Zeus in the war with the Titans."],
  Lib: ["Libra", 3, "The scales of justice, the only zodiac sign not a creature."],
  Cnc: ["Cancer", 3, "The crab that pinched Heracles as he fought the Hydra."],
  Cet: ["Cetus", 3, "The sea monster sent for Andromeda, turned to stone."],
  Eri: ["Eridanus", 3, "The river winding south from Orion's foot."],
  Lep: ["Lepus", 2, "The hare crouching under Orion's feet."],
  Crv: ["Corvus", 2, "Apollo's crow, perched on the water snake's back."],
  Hya: ["Hydra", 2, "The many-headed water snake, the largest constellation."]
};

function altAzAt(name, date) {
  const t = Astronomy.MakeTime(date);
  const eq = Astronomy.Equator(name, t, S.obs, true, true);
  const hz = Astronomy.Horizon(t, S.obs, eq.ra, eq.dec, "normal");
  return { alt: hz.altitude, az: hz.azimuth };
}
function sunAltAt(date) { return altAzAt("Sun", date).alt; }

function best30Candidates() {
  const now = S.date, cands = [];
  const sunNow = sunAltAt(now), sun30 = sunAltAt(new Date(now.getTime() + 1800000));
  // Stations: a visible pass peaking in the next 30 min is the most
  // time-sensitive thing in the sky, so it outranks everything.
  [["ISS", S.satrec], ["Tiangong", S.tgRec]].forEach(([name, rec]) => {
    if (!rec) return;
    let peak = null, firstUp = null;
    for (let s = 0; s <= 1800; s += 30) {
      const d = new Date(now.getTime() + s * 1000), q = satAt(rec, d);
      if (!q) continue;
      if (q.alt >= 10 && firstUp == null) firstUp = s / 60;
      if (!peak || q.alt > peak.alt) peak = { ...q, at: d, inMin: s / 60 };
    }
    if (peak && peak.alt >= 15 && peak.sunlit && sunAltAt(peak.at) < -6) {
      cands.push({ kind: "station", name, special: true, peakAlt: peak.alt, alt: peak.alt, az: peak.az,
        inMin: firstUp == null ? peak.inMin : firstUp, peakAt: peak.at,
        detail: `Pass peaks ${Math.round(peak.alt)}° up toward ${dir8(peak.az)} at ${clock(peak.at)} · about ${name === "ISS" ? 420 : 390} km up` });
    }
  });
  // Meteor shower near peak, radiant up in a dark-enough sky.
  const rad = activeRadiant();
  if (rad && rad.zhr >= 15 && Math.min(sunNow, sun30) < -6) {
    const t30 = Astronomy.MakeTime(new Date(now.getTime() + 1800000));
    const hz30 = Astronomy.Horizon(t30, S.obs, rad.ra, rad.dec, "normal");
    const alt = Math.max(rad.alt, hz30.altitude);
    if (alt >= 15) cands.push({ kind: "shower", name: rad.name + " meteors", special: true, zhr: rad.zhr,
      alt, az: rad.alt >= hz30.altitude ? rad.az : hz30.azimuth, inMin: rad.alt >= 15 ? 0 : 30,
      detail: `Radiant ${Math.round(alt)}° up toward ${dir8(rad.az)} · up to ${rad.zhr}/hr in dark skies` });
  }
  // Brightest planet / Moon over the window, sampled every 10 min so a
  // planet rising in the next half hour counts too.
  ["Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Moon"].forEach(name => {
    const isMoon = name === "Moon";
    let mag = 99, ill = 0;
    try { const il = Astronomy.Illumination(name, Astronomy.MakeTime(now)); mag = il.mag; ill = il.phase_fraction; } catch (e) {}
    if (!isMoon && mag > 2.0) return;
    let first = null, best = null;
    [0, 10, 20, 30].forEach(m => {
      const d = new Date(now.getTime() + m * 60000), a = altAzAt(name, d), sa = sunAltAt(d);
      const darkEnough = sa < -6 || ((name === "Venus" || isMoon) && sa < 0);
      if (a.alt >= 8 && darkEnough && !first) first = { ...a, inMin: m };
      if (!best || a.alt > best.alt) best = { ...a, inMin: m };
    });
    if (first) {
      const at = first.inMin === 0 ? best : first;
      cands.push({ kind: isMoon ? "moon" : "planet", name, special: true, mag, ill,
        alt: Math.max(first.alt, best.alt), az: at.az, inMin: first.inMin,
        detail: isMoon
          ? `${Math.round(ill * 100)}% lit · ${Math.round(best.alt)}° up toward ${dir8(best.az)}`
          : first.inMin === 0
            ? `${Math.round(best.alt)}° up toward ${dir8(best.az)} · the best planet view in the next 30 min`
            : `Rises into view in about ${first.inMin} min, toward ${dir8(first.az)}` });
    } else {
      // Fallback material: honest best available when nothing is special.
      let rise = null;
      try { const r = Astronomy.SearchRiseSet(name, S.obs, +1, Astronomy.MakeTime(now), 1); if (r) rise = r.date; } catch (e) {}
      const riseInMin = rise ? (rise.getTime() - now.getTime()) / 60000 : 9999;
      // Bright sky: point at the highest thing up. Dark sky: the soonest
      // riser tonight beats a body that only rises tomorrow morning.
      const fallbackRank = sunNow > -6 && best && best.alt > 0
        ? 500 + best.alt + ((name === "Venus" || isMoon) ? 100 : name === "Mercury" ? -200 : 0)
        : riseInMin <= 600 ? 400 - riseInMin * 0.5
        : (best ? best.alt : -90);
      cands.push({ kind: isMoon ? "moon" : "planet", name, special: false, mag, ill, fallbackRank,
        alt: best ? best.alt : -90, az: best ? best.az : 0, inMin: 99, rise,
        detail: sunNow > -6 && best && best.alt > 0
          ? `Up toward ${dir8(best.az)}, but the sky is too bright right now`
          : rise ? `Nothing bright in the next 30 min — ${name} rises ${clock(rise)}`
          : `Nothing bright in the next 30 min — ${name} is below the horizon` });
    }
  });
  return cands;
}

function conNightCandidates() {
  if (!S.cons.length) return [];
  // Sample tonight: the next 10 hours, hourly. Dark samples (Sun well
  // down) decide the peak; if none are dark, fall back to all samples.
  const samples = [];
  for (let h = 0; h <= 10; h++) {
    const d = new Date(S.date.getTime() + h * 3600000);
    samples.push({ d, t: Astronomy.MakeTime(d), sunAlt: sunAltAt(d) });
  }
  const dark = samples.filter(x => x.sunAlt < -12);
  const use = dark.length ? dark : samples;
  const out = [];
  S.cons.forEach((c, ci) => {
    const info = CON_NIGHT[c.iau];
    if (!info || !c.disp) return;
    const raH = ((Math.atan2(c.disp[1], c.disp[0]) * R2D / 15) % 24 + 24) % 24;
    const dec = Math.asin(Math.max(-1, Math.min(1, c.disp[2]))) * R2D;
    let peak = null, hoursUp = 0;
    use.forEach(x => {
      const hz = Astronomy.Horizon(x.t, S.obs, raH, dec, "normal");
      if (hz.altitude > 25) hoursUp++;
      if (!peak || hz.altitude > peak.alt) peak = { alt: hz.altitude, az: hz.azimuth, at: x.d };
    });
    out.push({ ci, iau: c.iau, name: info[0], prominence: info[1], story: info[2],
      peakAlt: peak.alt, peakAz: peak.az, peakAt: peak.at, hoursUp, dark: dark.length > 0 });
  });
  return out;
}

function pickCardHTML(kicker, title, detail) {
  return `<span class="pick-kicker">${kicker}</span><span class="pick-title">${title}</span><span class="pick-detail">${detail}</span>`;
}
function renderPickCards(force) {
  if (!force && Date.now() - S.pickAt < 60000 && S.best30Pick) return;
  S.pickAt = Date.now();
  const bEl = $("best30Card"), cEl = $("conNightCard");
  if (!bEl || !cEl || !S.obs) return;
  // Station orbits load async; if they are not here yet, fetch once and
  // refresh just the cards so a pass in the next 30 min is not missed.
  if (!S.satrec && !S.tgRec && Date.now() - S.pickTleAt > 60000) {
    S.pickTleAt = Date.now();
    ensureTle().then(ok => { if (ok && !$("tonight").classList.contains("hidden")) { S.pickAt = 0; renderPickCards(true); } }).catch(() => {});
  }
  try {
    const pick = pickBest30(best30Candidates());
    S.best30Pick = pick;
    bEl.style.display = pick ? "" : "none";
    if (pick) bEl.innerHTML = pickCardHTML("Best next 30 min", pick.name, pick.detail);
  } catch (e) {
    S.best30Pick = null; bEl.style.display = "none";
  }
  try {
    const pick = pickConstellation(conNightCandidates());
    S.conPick = pick;
    cEl.style.display = pick ? "" : "none";
    if (pick) cEl.innerHTML = pickCardHTML("Constellation of the night", pick.name,
      `${pick.story} ${pick.peakAlt > 0
        ? `Peaks ${Math.round(pick.peakAlt)}° up toward ${dir8(pick.peakAz)} at ${clock(pick.peakAt)}.`
        : "Below the horizon tonight — best placed of the well-known ones."}`);
  } catch (e) {
    S.conPick = null; cEl.style.display = "none";
  }
}
// Tap a pick card: same gold arrow/target as Best and Find. Tonight
// closes so the arrow has the screen; Point mode still follows sensors.
$("best30Card").onclick = () => {
  const p = S.best30Pick; if (!p) return;
  if (p.kind === "station") {
    const rec = p.name === "ISS" ? S.satrec : S.tgRec;
    S.target = { label: p.name, prefix: "Next 30 min: ",
      get: () => { const q = satAt(rec, new Date(Date.now() + S.tOff * 60000)); return q ? q.enu : [0, 0, -1]; } };
  } else if (p.kind === "shower") {
    const rad = activeRadiant();
    S.target = { label: p.name, prefix: "Next 30 min: ",
      get: () => { const r = activeRadiant(); return r ? r.enu : (rad ? rad.enu : [0, 0, -1]); } };
  } else {
    const nm = p.name;
    S.target = { label: nm, prefix: "Next 30 min: ",
      get: () => { const b = S.bodies.find(x => x.name === nm); return b ? b.enu : [0, 0, -1]; } };
  }
  $("findbar").classList.add("hidden");
  closeTonight(); syncChips(); S.dirty = true;
};
$("conNightCard").onclick = () => {
  const p = S.conPick; if (!p) return;
  // Light it (mint-white lines, art figure if it has one) — the lit
  // constellation already carries the gold arrow when off-center.
  S.hiCon = p.ci; S.artCon = p.ci;
  if (ZODIAC.has(p.iau)) { S.hl.zodiac = true; S.hl.clear = false; }
  S.target = null; $("findbar").classList.add("hidden");
  closeTonight(); syncChips(); S.dirty = true;
};

$("dtGo").onclick = () => {
  const d = new Date($("dtInput").value); if (isNaN(d)) { toast("Pick a date and time first"); return; }
  S.tOff = (d.getTime() - Date.now()) / 60000; S.date = nowDate(); S.rsDirty = true; S.tonightAt = 0; S.pickAt = 0; darkTlKey = ""; updateSky(); renderTonight(true);
};


// Remember your setup (Doug, Dec 13): layers, mode and zoom persist
// between opens. The time-travel offset deliberately does NOT persist —
// reopening to yesterday's sky would look like a bug. Red mode and
// location already persist separately.
const SETUP_KEYS = ["moon", "stars", "dso", "galaxies", "mw", "iss", "rise", "clear"];
function saveSetup() {
  if (!S.setupReady) return;
  try {
    const hl = {}; SETUP_KEYS.forEach(k => hl[k] = !!S.hl[k]);
    localStorage.setItem("setup", JSON.stringify({
      hl, mode: S.autoDrag ? "point" : S.mode, fov: S.fov, hiPlanet: S.hiPlanet,
      hiConIau: S.hiCon >= 0 && S.cons[S.hiCon] ? S.cons[S.hiCon].iau : null
    }));
  } catch (e) {}
}
function restoreSetup() {
  let pendIau = null;
  try {
    const c = JSON.parse(localStorage.getItem("setup") || "null");
    if (c) {
      if (c.hl) SETUP_KEYS.forEach(k => { if (typeof c.hl[k] === "boolean") S.hl[k] = c.hl[k]; });
      if (c.mode === "drag" || c.mode === "point") { S.mode = c.mode; $("btnMode").textContent = c.mode === "point" ? "Point" : "Drag"; }
      if (isFinite(c.fov)) S.fov = Math.max(20, Math.min(100, c.fov));
      if (PLANETS.includes(c.hiPlanet)) { S.hiPlanet = c.hiPlanet; S.hl.planets = true; }
      pendIau = c.hiConIau || null;
    }
  } catch (e) {}
  return pendIau;
}
function resetView() {
  try { localStorage.removeItem("setup"); } catch (e) {}
  turnAllOff(); S.hl.clear = false;
  S.sel = null; S.target = null; S.fov = 65;
  $("card").classList.add("hidden"); $("findbar").classList.add("hidden");
  setMode("point");
  syncChips(); S.dirty = true;
  toast("View reset");
}

// tools tray
// Which dropdown menu is open: "planets" | "zodiac" | null.
let menuKind = null;
function openMenu(kind) {
  menuKind = kind;
  const m = $("hlMenu");
  m.innerHTML = "";
  m.setAttribute("role", "group");
  m.setAttribute("aria-label", kind === "planets" ? "Planets" : "Zodiac signs");
  const head = document.createElement("div"); head.className = "submenu-head";
  const lab = document.createElement("span"); lab.className = "submenu-label";
  lab.textContent = kind === "planets" ? "Planets — pick one" : "Zodiac — pick a sign";
  const x = document.createElement("button"); x.className = "submenu-x"; x.type = "button";
  x.textContent = "\u00d7"; x.setAttribute("aria-label", "Close");
  x.onclick = () => { closeMenu(); syncChips(); S.dirty = true; };
  head.appendChild(lab); head.appendChild(x); m.appendChild(head);
  const box = document.createElement("div"); box.className = "submenu-chips"; m.appendChild(box);
  const add = (label, fn, on) => { const b = document.createElement("button"); b.className = "chip" + (on ? " on" : ""); b.textContent = label; b.onclick = fn; box.appendChild(b); };
  if (kind === "planets") {
    PLANETS.forEach(n => add(n, () => {
      // Tapping the already-lit planet turns it off again.
      if (S.hiPlanet === n) { S.hiPlanet = null; S.hl.planets = false; }
      else { S.hiPlanet = n; S.hl.planets = true; S.hl.clear = false; }
      closeMenu(); syncChips(); S.dirty = true;
    }, S.hiPlanet === n));
  } else {
    ZODIAC_ORDER.forEach((iau, i) => add(SIGN_NAMES[i], () => {
      const ci = S.cons.findIndex(c => c.iau === iau);
      // Tapping the already-lit sign turns it off again.
      if (ci >= 0 && S.hiCon === ci) { S.hiCon = -1; S.artCon = -1; S.hl.zodiac = false; hideZodiacCard(); }
      else {
        // Picking a sign shows its art and its card; Layers closes so the
        // card and floating figure have the screen.
        if (ci >= 0) { S.hiCon = ci; S.artCon = ci; }
        S.hl.zodiac = true; S.hl.clear = false;
        closeMenu(); syncChips(); S.dirty = true;
        if (ci >= 0) { closeTonight(); select({ type: "zodiac", ci }); }
        return;
      }
      closeMenu(); syncChips(); S.dirty = true;
    }, S.hiCon >= 0 && S.cons[S.hiCon] && S.cons[S.hiCon].iau === iau));
  }
  add("Off", () => {
    if (kind === "planets") { S.hiPlanet = null; S.hl.planets = false; }
    else { S.hiCon = -1; S.artCon = -1; S.hl.zodiac = false; hideZodiacCard(); }
    closeMenu(); syncChips(); S.dirty = true;
  });
  m.classList.remove("hidden");
  document.querySelectorAll("[data-hl='planets'],[data-hl='zodiac']").forEach(c =>
    c.setAttribute("aria-expanded", c.dataset.hl === kind ? "true" : "false"));
}
function closeMenu() {
  menuKind = null; const m = $("hlMenu"); if (m) m.classList.add("hidden");
  document.querySelectorAll("[data-hl='planets'],[data-hl='zodiac']").forEach(c => c.setAttribute("aria-expanded", "false"));
}
// Tap elsewhere in Layers (sheet background, not the subsection or its
// toggle chip) closes just the expanded subsection.
$("tools").addEventListener("click", e => {
  if (!menuKind) return;
  if (e.target.closest("#hlMenu") || e.target.closest("[data-hl='planets'],[data-hl='zodiac']")) return;
  closeMenu(); syncChips(); S.dirty = true;
});
function turnAllOff() {
  Object.keys(S.hl).forEach(x => S.hl[x] = false);
  S.hiPlanet = null; S.hiCon = -1; S.artCon = -1;
}
function syncChips() {
  document.querySelectorAll("[data-hl]").forEach(c => {
    const k = c.dataset.hl;
    let on;
    if (k === "planets") on = S.hiPlanet != null;
    else if (k === "zodiac") on = !!S.hl.zodiac; // Orion etc. must not light Zodiac
    else on = !!S.hl[k];
    c.classList.toggle("on", on);
  });
  const best = $("chipBest"); if (best) best.classList.toggle("on", !!(S.target && S.target.prefix === "Best tonight: "));
  saveSetup();
}
$("btnTools").onclick = () => ($("tools").classList.contains("hidden") ? openSheet("tools") : closeTonight());
$("btnTools2").onclick = () => ($("tools2").classList.contains("hidden") ? openSheet("tools2") : closeTonight());
$("btnTonight").onclick = () => ($("tonight").classList.contains("hidden") ? openSheet("tonight") : closeTonight());
document.querySelectorAll("[data-hl]").forEach(c => c.onclick = () => {
  const k = c.dataset.hl;
  if (k === "planets") { if (menuKind === "planets") closeMenu(); else openMenu("planets"); syncChips(); S.dirty = true; return; }
  if (k === "zodiac") { if (menuKind === "zodiac") closeMenu(); else openMenu("zodiac"); syncChips(); S.dirty = true; return; }
  if (k === "clear") {
    const v = !S.hl.clear;
    turnAllOff(); S.hl.clear = v;
    closeMenu(); syncChips(); S.dirty = true; return;
  }
  closeMenu();
  S.hl[k] = !S.hl[k]; if (S.hl[k]) S.hl.clear = false;
  if (k === "rise") { S.rsDirty = true; updateSky(); }
  if (k === "iss" && S.hl.iss) ensureTle().then(() => { updateSky(); S.dirty = true; });
  syncChips(); S.dirty = true;
});
function timeJump(mins) { S.tOff = mins === 0 ? 0 : S.tOff + mins; S.date = nowDate(); S.rsDirty = true; S.tonightAt = 0; S.pickAt = 0; darkTlKey = ""; updateSky(); if (!$("tonight").classList.contains("hidden")) renderTonight(true); }
$("chipPlus").onclick = () => timeJump(60); $("chipMinus").onclick = () => timeJump(-60); $("chipNow").onclick = () => timeJump(0);
$("chipBest").onclick = () => {
  closeMenu();
  const t = Astronomy.MakeTime(S.date); let best = null, bm = 99;
  S.bodies.filter(b => PLANETS.slice(0, 5).includes(b.name) && b.alt > 5).forEach(b => { const m = Astronomy.Illumination(b.name, t).mag; if (m < bm) { bm = m; best = b; } });
  if (!best) { const mo = S.bodies.find(b => b.name === "Moon"); if (mo && mo.alt > 5) best = mo; }
  if (!best) { toast("Nothing bright is up right now"); return; }
  const nm = best.name;
  // No top bar for Best (Doug, Dec 14) — arrow/ring only. Tap Best again or tap empty sky to clear.
  if (S.target && S.target.prefix === "Best tonight: " && S.target.label === nm) { S.target = null; syncChips(); S.dirty = true; return; }
  S.target = { label: nm, prefix: "Best tonight: ", get: () => S.bodies.find(b => b.name === nm).enu };
  // Layers stays open (Doug, Dec 14) — arrow appears, keep tapping chips.
  $("findbar").classList.add("hidden"); syncChips(); S.dirty = true;
};
syncChips(); updateBottomBar();

async function wake() { try { if (navigator.wakeLock) await navigator.wakeLock.request("screen"); } catch (e) {} }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.started) { wake(); S.dirty = true; } });

function setLocation(lat, lon, alt) {
  S.rsDirty = true; S.obs = new Astronomy.Observer(lat, lon, alt || 0);
  S.tonightAt = 0; S.pickAt = 0; darkTlKey = ""; eventsKey = "";
  updateSky();
  if (!$("tonight").classList.contains("hidden")) renderTonight(true);
}
function getLocation() {
  if (S.locLocked) { S.locNote = "Location from link"; S.locReady = true; maybeHideSplash(); return; }
  // Always start from the current GPS fix on open (Doug, Dec 16). The last
  // known spot only fills in while GPS answers, or if it is denied — and
  // the Tools location line says which one is in use.
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem("loc")); } catch (e) {}
  if (cached) { S.locNote = "Last known location"; setLocation(cached.lat, cached.lon, cached.alt); }
  const fallback = () => {
    S.locNote = cached ? "Last known location" : "New York default";
    S.locReady = true; maybeHideSplash();
    if (!$("tonight").classList.contains("hidden")) renderTonight(true);
  };
  if (!navigator.geolocation) { fallback(); return; }
  navigator.geolocation.getCurrentPosition(p => {
    S.locNote = "GPS location";
    try { localStorage.setItem("loc", JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude, alt: p.coords.altitude || 0 })); } catch (e) {}
    setLocation(p.coords.latitude, p.coords.longitude, p.coords.altitude || 0);
    S.locReady = true; maybeHideSplash();
  }, fallback, { maximumAge: 0, timeout: 10000 });
}

let firstTap = false;
document.addEventListener("pointerdown", async () => {
  if (firstTap) return; firstTap = true;
  if (!S.gotReading) startSensor();
  try { await document.documentElement.requestFullscreen(); if (screen.orientation && screen.orientation.lock) screen.orientation.lock("portrait").catch(() => {}); } catch (e) {}
}, { once: true });

function boot() {
  if (!window.Astronomy) { setTimeout(boot, 100); return; }
  S.obs = new Astronomy.Observer(40.7128, -74.0060, 10);
  initExtras();
  const qs = new URLSearchParams(location.search);
  if (qs.get("t")) { const d = new Date(qs.get("t")); if (!isNaN(d)) { S.tOff = (d - Date.now()) / 60000; S.date = nowDate(); } }
  if (qs.get("lat") && qs.get("lon")) { S.locLocked = true; S.obs = new Astronomy.Observer(+qs.get("lat"), +qs.get("lon"), 0); }
  try { const cy = parseFloat(localStorage.getItem("calibYaw")); if (isFinite(cy)) S.calibYaw = cy; } catch (e) {}
  if (localStorage.getItem("red")) { S.red = true; document.body.classList.add("red"); }
  S.started = true; wake(); startSensor(); getLocation();
  // Safety: never trap anyone on the splash if GPS/data hang.
  setTimeout(() => { S.locReady = true; S.dataReady = true; maybeHideSplash(); }, 12000);
  const pendIau = restoreSetup();
  loadData().then(() => {
    if (pendIau) {
      const ci = S.cons.findIndex(c => c.iau === pendIau);
      if (ci >= 0) { S.hiCon = ci; S.artCon = ci; S.hl.zodiac = ZODIAC.has(pendIau); }
    }
    S.setupReady = true;
    if (S.hl.rise) S.rsDirty = true;
    if (S.hl.iss) ensureTle().then(() => { updateSky(); S.dirty = true; });
    syncChips(); updateBottomBar(); updateSky(); loop();
    S.dataReady = true; maybeHideSplash();
  }).catch(err => {
    S.dataReady = true; S.locReady = true; maybeHideSplash();
    $("hud").textContent = "Could not load star data"; console.error(err);
  });
  setTimeout(() => { ensureTle().then(() => { if (S.hl.iss) updateSky(); }); }, 2500);
  setTimeout(() => { if (!S.gotReading && S.mode === "point") setMode("drag", "No motion sensors — drag to explore the sky", true); }, 4000);
  setInterval(() => {
    S.date = nowDate(); updateSky();
    if (!$("tonight").classList.contains("hidden")) renderTonight(); // throttled inside
  }, 15000);
  setInterval(() => { if (!$("tonight").classList.contains("hidden")) tickCountdowns(); }, 1000);
}
boot();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { S.dirty = true; });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
})();
