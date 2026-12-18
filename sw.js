const V = "anas-sky-v29";
const SHELL = ["./", "index.html", "style.css", "app.js", "manifest.json", "icon-192.png", "icon-maskable-512.png"];
const LOCAL = ["fonts/inter-var-latin.woff2", "data/stars.6.json", "data/starnames.json", "data/constellations.json", "data/constellations.lines.json", "data/mw.json", "data/constellations.bounds.json", "lib/astronomy.browser.min.js", "lib/satellite.min.js", "art/aquarius.webp", "art/aries.webp", "art/capricornus.webp", "art/cancer.webp", "art/gemini.webp", "art/leo.webp", "art/libra.webp", "art/orion.webp", "art/pisces.webp", "art/scorpius.webp", "art/sagittarius.webp", "art/taurus.webp", "art/ursa-major.webp", "art/ursa-minor.webp", "art/virgo.webp", "planets/mercury.jpg", "planets/venus.jpg", "planets/mars.jpg", "planets/jupiter.jpg", "planets/saturn.jpg", "planets/uranus.jpg", "planets/neptune.jpg", "planets/sun.jpg", "planets/moon.jpg"];
const CDN = [
  "https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/astronomy.browser.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/satellite.js/4.1.4/satellite.min.js",
  "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/stars.6.json",
  "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/starnames.json",
  "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/constellations.json",
  "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/constellations.lines.json",
  "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/mw.json",
  "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/constellations.bounds.json"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(async c => {
    await c.addAll(SHELL);
    await Promise.all(LOCAL.map(u => c.add(u).catch(() => {})));
    await Promise.all(CDN.map(u => c.add(u).catch(() => {})));
  }));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const cross = new URL(req.url).origin !== location.origin;
  if (cross && !req.url.startsWith("https://cdn.jsdelivr.net/") && !req.url.startsWith("https://cdnjs.cloudflare.com/")) return;
  if (cross) {
    e.respondWith(caches.match(req).then(h => h || fetch(req).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(req, k)); } return r; })));
  } else {
    e.respondWith(fetch(req).then(r => { if (r.ok) { const k = r.clone(); caches.open(V).then(c => c.put(req, k)); } return r; }).catch(() => caches.match(req)));
  }
});
