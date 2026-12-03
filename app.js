(() => {
"use strict";
const $ = id => document.getElementById(id);
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const CDN = "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/";
const FILES = { stars: "stars.6.json", names: "starnames.json", cons: "constellations.json", lines: "constellations.lines.json" };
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
const PAL = {
  normal: { star:[255,255,255], line:"rgba(110,140,225,0.38)", hi:"rgba(175,205,255,0.95)", label:"rgba(185,195,225,0.65)", horizon:"rgba(120,200,140,0.55)", planet:"#9fd8ff", moon:"#fff4c4", sun:"#ffd24d", text:"#e8ecf8", target:"#ffd24d" },
  red:    { star:[255,80,60], line:"rgba(170,30,20,0.45)", hi:"rgba(255,90,70,0.95)", label:"rgba(200,60,50,0.7)", horizon:"rgba(180,40,30,0.6)", planet:"#ff7a66", moon:"#ff9a88", sun:"#ff7a66", text:"#ff6a5a", target:"#ff3b2e" }
};

const S = {
  obs: null, date: new Date(), M: [1,0,0,0,1,0,0,0,1],
  n: 0, ra: null, dec: null, mag: null, ids: null, eqj: null, enu: null, scx: null, scy: null,
  names: {}, cons: [], verts: null, venu: null, vscr: null, bodies: [],
  mode: "point", az: 180, alt: 35, offYaw: 0, fov: 65, red: false,
  fwd: [0,1,0], up: [0,0,1], tf: [0,1,0], tu: [0,0,1], haveSensor: false, gotReading: false,
  sel: null, hiCon: -1, target: null, dirty: true, started: false, tonightOpen: false, findIndex: []
};

const cv = $("sky"), ctx = cv.getContext("2d");
let W = 0, H = 0, F = 1, dpr = 1;
function resize() {
  dpr = window.devicePixelRatio || 1; W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
  S.dirty = true;
}
addEventListener("resize", resize); resize();

const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const norm = a => { const l = Math.hypot(a[0],a[1],a[2]) || 1; return [a[0]/l,a[1]/l,a[2]/l]; };
const rotZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [c*v[0]-s*v[1], s*v[0]+c*v[1], v[2]]; };
const qRot = (q, v) => {
  const qv = [q[0],q[1],q[2]], w = q[3];
  const t = cross(qv, v).map(x => 2*x), c = cross(qv, t);
  return [v[0]+w*t[0]+c[0], v[1]+w*t[1]+c[1], v[2]+w*t[2]+c[2]];
};

function basis() {
  let f, u;
  if (S.mode === "point" && S.gotReading) {
    f = rotZ(S.fwd, S.offYaw * D2R); u = rotZ(S.up, S.offYaw * D2R);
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
    return { name, enu: e, ...altAz(e) };
  });
  S.dirty = true;
}

const fmtT = d => d ? d.date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "none";
function moonPhaseName(a) {
  const n = ["New Moon","Waxing crescent","First quarter","Waxing gibbous","Full Moon","Waning gibbous","Last quarter","Waning crescent"];
  return n[Math.round(a / 45) % 8];
}

function renderTonight() {
  const t = Astronomy.MakeTime(S.date), el = $("tonightBody");
  const row = (a, b, cls) => `<div class="row"><span>${a}</span><span class="${cls||""}">${b}</span></div>`;
  const ph = Astronomy.MoonPhase(t), ill = Astronomy.Illumination("Moon", t).phase_fraction;
  const mr = Astronomy.SearchRiseSet("Moon", S.obs, +1, t, 1), ms = Astronomy.SearchRiseSet("Moon", S.obs, -1, t, 1);
  const sr = Astronomy.SearchRiseSet("Sun", S.obs, +1, t, 1), ss = Astronomy.SearchRiseSet("Sun", S.obs, -1, t, 1);
  let h = row("Sunset / sunrise", `${fmtT(ss)} / ${fmtT(sr)}`);
  h += row("Moon", `${moonPhaseName(ph)} · ${Math.round(ill*100)}% lit`);
  h += row("Moonrise / moonset", `${fmtT(mr)} / ${fmtT(ms)}`);
  S.bodies.filter(b => PLANETS.includes(b.name)).forEach(b => {
    const bino = (b.name === "Uranus" || b.name === "Neptune") ? " (optics)" : "";
    if (b.alt > 0) h += row(b.name + bino, `${Math.round(b.alt)}° up · ${dir8(b.az)}`, "up");
    else {
      const r = Astronomy.SearchRiseSet(b.name, S.obs, +1, t, 1);
      h += row(b.name + bino, r ? `rises ${fmtT(r)}` : "not up today", "dim");
    }
  });
  el.innerHTML = h;
  $("locLine").textContent = `Location: ${S.obs.latitude.toFixed(2)}, ${S.obs.longitude.toFixed(2)}`;
}

function project(e, B) {
  const x = dot(e, B.r), y = dot(e, B.u), z = dot(e, B.f);
  if (z <= 0.02) return null;
  return [W/2 + F*x/z, H/2 - F*y/z, z];
}

function render() {
  const pal = S.red ? PAL.red : PAL.normal, B = basis();
  F = Math.max(W, H) / (2 * Math.tan(S.fov * D2R / 2));
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  const e3 = new Array(3), pr = (a,i) => { e3[0]=a[3*i]; e3[1]=a[3*i+1]; e3[2]=a[3*i+2]; return project(e3, B); };

  // horizon
  ctx.strokeStyle = pal.horizon; ctx.lineWidth = 1.2; ctx.beginPath();
  let pen = false;
  for (let az = 0; az <= 360; az += 3) {
    const a = az * D2R, p = project([Math.sin(a), Math.cos(a), 0], B);
    if (p) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false;
  }
  ctx.stroke();
  ctx.fillStyle = pal.text; ctx.font = "bold 15px system-ui"; ctx.textAlign = "center";
  [["N",0],["E",90],["S",180],["W",270]].forEach(([l, az]) => {
    const a = az * D2R, p = project([Math.cos(3*D2R)*Math.sin(a), Math.cos(3*D2R)*Math.cos(a), Math.sin(3*D2R)], B);
    if (p && p[0] > 0 && p[0] < W && p[1] > 0 && p[1] < H) ctx.fillText(l, p[0], p[1]);
  });

  // constellation lines
  if (S.verts) {
    S.vscr.fill(NaN);
    const nv = S.verts.length / 3;
    for (let i = 0; i < nv; i++) { const p = pr(S.venu, i); if (p) { S.vscr[2*i] = p[0]; S.vscr[2*i+1] = p[1]; } }
    S.cons.forEach((c, ci) => {
      const hi = ci === S.hiCon;
      ctx.strokeStyle = hi ? pal.hi : pal.line; ctx.lineWidth = hi ? 2 : 1; ctx.beginPath();
      c.lines.forEach(l => {
        for (let k = 0; k < l.length - 1; k++) {
          const a = l[k], b = l[k+1], ax = S.vscr[2*a], bx = S.vscr[2*b];
          if (ax !== ax || bx !== bx) continue;
          ctx.moveTo(ax, S.vscr[2*a+1]); ctx.lineTo(bx, S.vscr[2*b+1]);
        }
      });
      ctx.stroke();
    });
    if (S.fov < 100) {
      ctx.fillStyle = pal.label; ctx.font = "12px system-ui"; ctx.textAlign = "center";
      S.cons.forEach(c => {
        if (!c.disp) return;
        const e = eqjToEnuVec(c.disp);
        if (e[2] < 0) return;
        const p = project(e, B);
        if (p && p[0] > 30 && p[0] < W-30 && p[1] > 60 && p[1] < H-80) ctx.fillText(c.name, p[0], p[1]);
      });
    }
  }

  // stars
  const [sr, sg, sb] = pal.star;
  for (let i = 0; i < S.n; i++) {
    const p = pr(S.enu, i);
    if (!p || p[0] < -5 || p[0] > W+5 || p[1] < -5 || p[1] > H+5) { S.scx[i] = NaN; continue; }
    S.scx[i] = p[0]; S.scy[i] = p[1];
    const m = S.mag[i], above = S.enu[3*i+2] > -0.02;
    let a = Math.max(0.3, Math.min(1, 1.15 - (m + 1.5) * 0.12));
    if (!above) a *= 0.12;
    const r = Math.max(0.7, Math.min(3.8, 2.6 - m * 0.38));
    ctx.fillStyle = `rgba(${sr},${sg},${sb},${a})`;
    ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
    if (m < 1.9 && above && S.names[S.ids[i]] && S.fov < 95) {
      ctx.fillStyle = pal.label; ctx.font = "11px system-ui"; ctx.textAlign = "left";
      ctx.fillText(starName(i), p[0] + r + 4, p[1] + 4);
    }
  }

  // sun, moon, planets
  S.bodies.forEach(b => {
    const p = project(b.enu, B); b.sx = p ? p[0] : NaN; b.sy = p ? p[1] : NaN;
    if (!p) return;
    const above = b.alt > -1, big = b.name === "Moon" || b.name === "Sun";
    ctx.globalAlpha = above ? 1 : 0.25;
    const col = b.name === "Moon" ? pal.moon : b.name === "Sun" ? pal.sun : pal.planet;
    if (big) { ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; }
    else ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(p[0], p[1], big ? 8 : 4.5, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0;
    ctx.font = "12px system-ui"; ctx.textAlign = "left"; ctx.fillStyle = pal.text;
    ctx.fillText(b.name, p[0] + 11, p[1] + 4);
    ctx.globalAlpha = 1;
  });

  // selection ring
  if (S.sel) {
    const e = S.sel.type === "body" ? S.sel.body.enu : [S.enu[3*S.sel.i], S.enu[3*S.sel.i+1], S.enu[3*S.sel.i+2]];
    const p = project(e, B);
    if (p) { ctx.strokeStyle = pal.target; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p[0], p[1], 14, 0, 6.2832); ctx.stroke(); }
  }

  // find target
  if (S.target) {
    const e = S.target.get(), p = project(e, B);
    const inView = p && p[0] > 20 && p[0] < W-20 && p[1] > 20 && p[1] < H-20;
    ctx.strokeStyle = ctx.fillStyle = pal.target; ctx.lineWidth = 2;
    if (inView) { ctx.beginPath(); ctx.arc(p[0], p[1], 22, 0, 6.2832); ctx.stroke(); }
    else {
      const x = dot(e, B.r), y = dot(e, B.u), ang = Math.atan2(y, x), rad = Math.min(W, H) * 0.36;
      const cx = W/2 + Math.cos(ang) * rad, cy = H/2 - Math.sin(ang) * rad;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-ang);
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-10, -13); ctx.lineTo(-4, 0); ctx.lineTo(-10, 13); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
  $("hud").textContent = S.mode === "point" ? (S.gotReading ? "Point mode" : "Waiting for sensors...") : "Drag mode";
}

function loop() {
  if (S.mode === "point" && S.gotReading) {
    const k = 0.35;
    const nf = [0,1,2].map(i => S.fwd[i] + (S.tf[i] - S.fwd[i]) * k);
    const nu = [0,1,2].map(i => S.up[i] + (S.tu[i] - S.up[i]) * k);
    if (Math.abs(nf[0]-S.fwd[0]) + Math.abs(nf[1]-S.fwd[1]) + Math.abs(nf[2]-S.fwd[2]) > 1e-5) S.dirty = true;
    S.fwd = norm(nf); S.up = norm(nu);
  }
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

function select(hit) {
  S.sel = hit; S.hiCon = -1;
  let title, sub, fact = "";
  if (hit.type === "body") {
    const b = hit.body; title = b.name;
    sub = b.alt > 0 ? `${Math.round(b.alt)}° above the horizon, toward ${dir8(b.az)}` : "Below the horizon right now";
    fact = FACTS[b.name.toLowerCase()] || "";
  } else {
    const i = hit.i, nm = starName(i), e = [S.enu[3*i], S.enu[3*i+1], S.enu[3*i+2]], aa = altAz(e);
    title = nm || "Star";
    const c = conOf([S.eqj[3*i], S.eqj[3*i+1], S.eqj[3*i+2]]);
    let cn = "";
    if (c && c.ang < 8) { S.hiCon = c.ci; cn = (c.exact ? " · in " : " · near ") + S.cons[c.ci].name; }
    sub = `Brightness ${S.mag[i].toFixed(1)}${cn} · ${aa.alt > 0 ? Math.round(aa.alt) + "° up, " + dir8(aa.az) : "below horizon"}`;
    fact = FACTS[(nm || "").toLowerCase()] || (nm ? "" : "A star too faint to have a common name.");
  }
  $("cardTitle").textContent = title; $("cardSub").textContent = sub; $("cardFact").textContent = fact;
  $("card").classList.remove("hidden"); S.dirty = true;
}

function pick(x, y) {
  let best = null, bd = 40;
  S.bodies.forEach(b => { if (b.sx === b.sx) { const d = Math.hypot(b.sx - x, b.sy - y); if (d < bd) { bd = d; best = { type: "body", body: b }; } } });
  if (best) return best;
  bd = 1e9;
  for (let i = 0; i < S.n; i++) {
    if (S.scx[i] !== S.scx[i] || S.enu[3*i+2] < -0.02) continue;
    const d = Math.hypot(S.scx[i] - x, S.scy[i] - y) - (6 - S.mag[i]) * 2.5;
    if (d < bd) { bd = d; best = { type: "star", i }; }
  }
  return bd < 22 ? best : null;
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
  if (S.mode === "drag" || !S.gotReading) {
    S.az = (S.az - dx * k + 360) % 360; S.alt = Math.max(-89, Math.min(89, S.alt + dy * k));
  } else S.offYaw += dx * k;
  S.dirty = true;
});
const endPtr = e => {
  const wasTap = !moved && ptrs.size === 1; ptrs.delete(e.pointerId);
  if (wasTap) { const h = pick(e.clientX, e.clientY); if (h) select(h); else { S.sel = null; S.hiCon = -1; $("card").classList.add("hidden"); S.dirty = true; } }
  if (ptrs.size < 2) pinch0 = 0;
};
cv.addEventListener("pointerup", endPtr); cv.addEventListener("pointercancel", endPtr);

// orientation
function setBasis(r, u, b) { S.tf = norm([-b[0], -b[1], -b[2]]); S.tu = norm(u);
  if (!S.gotReading) { S.fwd = S.tf.slice(); S.up = S.tu.slice(); }
  S.gotReading = true; S.dirty = true; }

function startDeviceEvents() {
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
  try {
    if ("AbsoluteOrientationSensor" in window) {
      const names = ["accelerometer", "magnetometer", "gyroscope"];
      const perms = await Promise.all(names.map(n => navigator.permissions.query({ name: n }).catch(() => ({ state: "granted" }))));
      if (perms.every(p => p.state !== "denied")) {
        const s = new AbsoluteOrientationSensor({ frequency: 30, referenceFrame: "screen" });
        s.addEventListener("reading", () => {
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
async function getJSON(k) {
  try { const r = await fetch("data/" + FILES[k]); if (!r.ok) throw 0; return await r.json(); }
  catch (e) { const r = await fetch(CDN + FILES[k]); return r.json(); }
}
async function loadData() {
  const [st, nm, co, li] = await Promise.all([getJSON("stars"), getJSON("names"), getJSON("cons").catch(() => null), getJSON("lines").catch(() => null)]);
  const f = st.features, n = f.length;
  S.n = n; S.mag = new Float32Array(n); S.ids = new Array(n); S.eqj = new Float64Array(3*n); S.enu = new Float64Array(3*n);
  S.scx = new Float32Array(n); S.scy = new Float32Array(n); S.names = nm;
  f.forEach((s, i) => {
    const [lon, lat] = s.geometry.coordinates, v = eqjVec(lon * D2R, lat * D2R);
    S.eqj[3*i] = v[0]; S.eqj[3*i+1] = v[1]; S.eqj[3*i+2] = v[2];
    S.mag[i] = s.properties.mag; S.ids[i] = s.id != null ? s.id : i;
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
    return { name: lb.name, lines, disp: lb.disp ? eqjVec(lb.disp[0] * D2R, lb.disp[1] * D2R) : null };
  });
  S.verts = vt.length ? new Float64Array(vt) : null; S.vcon = vcon; S.venu = new Float64Array(vt.length); S.vscr = new Float32Array(2 * vcon.length);
  buildFind();
}

// find
function buildFind() {
  const list = [];
  ["Moon","Sun"].concat(PLANETS).forEach(n => list.push({ label: n, get: () => S.bodies.find(b => b.name === n).enu }));
  S.cons.forEach(c => { if (c.disp) list.push({ label: c.name + " (constellation)", key: c.name, get: () => eqjToEnuVec(c.disp) }); });
  for (let i = 0; i < S.n; i++) { const nm = starName(i); if (nm && S.mag[i] < 4) list.push({ label: nm, get: () => [S.enu[3*i], S.enu[3*i+1], S.enu[3*i+2]] }); }
  S.findIndex = list;
}
function doFind(q) {
  const box = $("findResults"); box.innerHTML = "";
  q = q.trim().toLowerCase(); if (!q) return;
  S.findIndex.filter(x => x.label.toLowerCase().includes(q)).slice(0, 8).forEach(x => {
    const b = document.createElement("button"); b.textContent = x.label;
    b.onclick = () => { S.target = x; $("findText").textContent = "Finding " + x.label; $("findbar").classList.remove("hidden"); closeTonight(); S.dirty = true; };
    box.appendChild(b);
  });
}

// ui
function openTonight() { renderTonight(); $("tonight").classList.remove("hidden"); $("handle").classList.add("hidden"); $("card").classList.add("hidden"); S.tonightOpen = true; }
function closeTonight() { $("tonight").classList.add("hidden"); $("handle").classList.remove("hidden"); S.tonightOpen = false; }
$("handle").onclick = openTonight; $("tonightClose").onclick = closeTonight;
$("cardClose").onclick = () => { $("card").classList.add("hidden"); S.sel = null; S.hiCon = -1; S.dirty = true; };
$("findInput").oninput = e => doFind(e.target.value);
$("findClear").onclick = () => { S.target = null; $("findbar").classList.add("hidden"); S.dirty = true; };
$("btnRed").onclick = () => { S.red = !S.red; document.body.classList.toggle("red", S.red); localStorage.setItem("red", S.red ? "1" : ""); S.dirty = true; };
$("btnMode").onclick = () => {
  S.mode = S.mode === "point" ? "drag" : "point";
  if (S.mode === "drag") { const B = basis(); const a = altAz(B.f); S.az = a.az; S.alt = a.alt; }
  $("btnMode").textContent = "Mode: " + (S.mode === "point" ? "Point" : "Drag"); S.dirty = true;
};
$("btnCalib").onclick = () => { closeTonight(); $("calib").classList.remove("hidden"); };
$("btnCalibDone").onclick = () => { $("calib").classList.add("hidden"); localStorage.setItem("calibrated", "1"); };
$("btnResetAlign").onclick = () => { S.offYaw = 0; S.dirty = true; };

async function wake() { try { if (navigator.wakeLock) await navigator.wakeLock.request("screen"); } catch (e) {} }
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.started) { wake(); S.dirty = true; } });

function setLocation(lat, lon, alt) { S.obs = new Astronomy.Observer(lat, lon, alt || 0); updateSky(); if (S.tonightOpen) renderTonight(); }
function getLocation() {
  try { const c = JSON.parse(localStorage.getItem("loc")); if (c) setLocation(c.lat, c.lon, c.alt); } catch (e) {}
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition(p => {
    localStorage.setItem("loc", JSON.stringify({ lat: p.coords.latitude, lon: p.coords.longitude, alt: p.coords.altitude || 0 }));
    setLocation(p.coords.latitude, p.coords.longitude, p.coords.altitude || 0);
  }, () => {}, { maximumAge: 3600000, timeout: 10000 });
}

$("btnStart").onclick = async () => {
  $("start").classList.add("hidden"); S.started = true;
  wake(); startSensor(); getLocation();
  try { await document.documentElement.requestFullscreen(); if (screen.orientation && screen.orientation.lock) screen.orientation.lock("portrait").catch(() => {}); } catch (e) {}
  if (!localStorage.getItem("calibrated")) $("calib").classList.remove("hidden");
};

function boot() {
  if (!window.Astronomy) { setTimeout(boot, 100); return; }
  S.obs = new Astronomy.Observer(40.7128, -74.0060, 10);
  if (localStorage.getItem("red")) { S.red = true; document.body.classList.add("red"); }
  loadData().then(() => { updateSky(); loop(); }).catch(err => { $("hud").textContent = "Could not load star data"; console.error(err); });
  setInterval(() => { S.date = new Date(); updateSky(); if (S.tonightOpen) renderTonight(); }, 15000);
}
boot();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
})();
