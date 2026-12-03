// Run once: node fetch-data.mjs   (Node 18+). Then commit the data/ and lib/ folders for fully local files.
import { writeFile, mkdir } from "node:fs/promises";
const base = "https://cdn.jsdelivr.net/gh/ofrohn/d3-celestial@master/data/";
await mkdir("data", { recursive: true }); await mkdir("lib", { recursive: true });
for (const f of ["stars.6.json", "starnames.json", "constellations.json", "constellations.lines.json"]) {
  const r = await fetch(base + f); if (!r.ok) throw new Error(f);
  await writeFile("data/" + f, Buffer.from(await r.arrayBuffer())); console.log("saved", f);
}
const a = await fetch("https://cdn.jsdelivr.net/npm/astronomy-engine@2.1.19/astronomy.browser.min.js");
await writeFile("lib/astronomy.browser.min.js", Buffer.from(await a.arrayBuffer())); console.log("saved astronomy");
const s = await fetch("https://cdnjs.cloudflare.com/ajax/libs/satellite.js/4.1.4/satellite.min.js");
await writeFile("lib/satellite.min.js", Buffer.from(await s.arrayBuffer())); console.log("saved satellite.js");
