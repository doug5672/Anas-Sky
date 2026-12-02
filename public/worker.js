
export default {
 async fetch(request, env, ctx){
  const url=new URL(request.url);
  if(url.pathname==="/api/flights") return flights(url);
  if(url.pathname==="/api/route") return route(url);
  if(url.pathname==="/api/geocode") return geocode(url);
  if(url.pathname==="/api/photo") return photoEp(url);
  if(url.pathname==="/api/disruptions") return disruptions(url);
  if(url.pathname==="/api/diversions") return diversionsEp(url);
  // static fallback: let Cloudflare Pages / assets handle, else proxy to origin
  return new Response("Anas Sky: static files are served by Cloudflare Pages. API is at /api/flights",{status:200,headers:{"content-type":"text/plain"}});
 }
}
async function flights(url){
 const lat=url.searchParams.get("lat")||"40.7722", lon=url.searchParams.get("lon")||"-73.9301", dist=url.searchParams.get("dist")||"25";
 const sources=[
  `https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${dist}`,
  `https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${dist}`,
 ];
 for(const s of sources){ try{ const r=await fetch(s,{headers:{"User-Agent":"AnasSky/1.0"}}); if(r.ok){ const j=await r.json(); return json({ac:j.ac||j.aircraft||[],source:s,now:Date.now()}); } }catch(e){} }
 // OpenSky fallback (bounding box approx)
 try{ const d=parseFloat(dist)*0.016; const r=await fetch(`https://opensky-network.org/api/states/all?lamin=${+lat-d}&lomin=${+lon-d*1.3}&lamax=${+lat+d}&lomax=${+lon+d*1.3}`); if(r.ok){ const j=await r.json(); const ac=(j.states||[]).map(s=>({hex:s[0],flight:(s[1]||"").trim(),lat:s[6],lon:s[5],alt_baro:s[7]?Math.round(s[7]*3.281):null,gs:s[9]?Math.round(s[9]*1.944):null,track:s[10],squawk:s[14],r:s[2]})); return json({ac,source:"opensky",now:Date.now()}); } }catch(e){}
 return json({ac:[],error:"All ADS-B sources failed"},502);
}
async function route(url){
 const cs=(url.searchParams.get("callsign")||"").trim(); if(!cs) return json({error:"no callsign"},400);
 try{ const r=await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`); if(r.ok){ const j=await r.json(); const fr=j.response?.flightroute; if(fr) return json({origin:fr.origin,destination:fr.destination,airline:fr.airline}); } }catch(e){}
 return json({origin:null,destination:null});
}
const WX_EVENTS=["Tornado Warning","Tornado Watch","Severe Thunderstorm Warning","Severe Thunderstorm Watch","Hurricane Warning","Hurricane Watch","Tropical Storm Warning","Tropical Storm Watch","Winter Storm Warning","Winter Storm Watch","Blizzard Warning","Ice Storm Warning","High Wind Warning","Extreme Wind Warning","Snow Squall Warning","Winter Weather Advisory","Wind Advisory"];
function parseMin(s){if(s==null)return 0;if(typeof s==="number")return s;let m=0;const h=String(s).match(/(\d+)\s*hour/),n=String(s).match(/(\d+)\s*min/);if(h)m+=60*+h[1];if(n)m+=+n[1];if(!h&&!n){const d=parseFloat(s);if(!isNaN(d))m=d}return m}
function fmtMin(v){if(v==null)return"—";const m=Math.round(v);if(m<60)return m+" min";return Math.floor(m/60)+"h "+String(m%60).padStart(2,"0")+"m"}
function pick(o,ks){for(const k of ks)if(o&&o[k])return o[k];return null}
async function fetchFaa(){
  const r=await fetch("https://nasstatus.faa.gov/api/airport-events",{headers:{"User-Agent":"AnasSky/1.0","Accept":"application/json"}});
  if(!r.ok)throw new Error("FAA HTTP "+r.status);
  const arr=await r.json();const out=[];let minor=0;
  for(const e of arr||[]){
    const ap=e.airportId||"",nm=e.airportLongName||"";
    if(e.groundStop){const g=e.groundStop;out.push({type:"Ground Stop",rank:0,level:"red",airport:ap,airportName:nm,why:pick(g,["reason","impactingCondition","updateReason"])||"FAA ground stop in effect — departures to this airport are held on the ground",detail:"Flights bound for "+ap+" are held at their origin.",start:g.startTime||null,end:g.endTime||g.updateTime||null,source:"FAA NAS Status"})}
    const clos=e.airportClosure||(e.freeForm&&(e.freeForm.text||e.freeForm.simpleText)?e.freeForm:null);
    if(clos){const txt=clos.text||clos.simpleText||clos.reason||"Airport closure reported by FAA";const partial=/NON SKED|GA ACFT|TRANSIENT|VTOL|PPR/i.test(txt);out.push({type:partial?"Airport Closure (partial, per FAA)":"Airport Closure",rank:partial?4:1,level:partial?"amber":"red",airport:ap,airportName:nm,why:txt,detail:partial?"Partial closure (per FAA wording).":"Airport closed as reported by the FAA.",start:clos.startTime||null,end:clos.endTime||clos.reopenTime||null,source:"FAA NAS Status"})}
    if(e.groundDelay){const g=e.groundDelay;out.push({type:"Ground Delay Program",rank:2,level:(g.avgDelay>=60?"red":"amber"),airport:ap,airportName:nm,why:g.impactingCondition||"FAA ground delay program",detail:"Average delay "+fmtMin(g.avgDelay)+" • Maximum "+fmtMin(g.maxDelay),start:g.startTime||null,end:g.endTime||null,source:"FAA NAS Status"})}
    for(const [key,label] of [["arrivalDelay","Arrival Delay"],["departureDelay","Departure Delay"]]){const d=e[key];if(!d)continue;const ad=d.arrivalDeparture||{};const mx=parseMin(ad.max);if(mx>=45){out.push({type:label,rank:3,level:"amber",airport:ap,airportName:nm,why:d.reason||label+" reported by FAA",detail:(ad.type||label)+" delays "+(ad.min||"?")+" – "+(ad.max||"?")+((ad.trend||d.trend)?" • "+(ad.trend||d.trend):""),start:null,end:d.updateTime||null,source:"FAA NAS Status"})}else if(mx>0)minor++}
    if(e.deicing){out.push({type:"Deicing",rank:4,level:"amber",airport:ap,airportName:nm,why:"Deicing in progress — expect departure delays",detail:"",start:null,end:null,source:"FAA NAS Status"})}
  }
  out.sort((a,b)=>a.rank-b.rank||a.airport.localeCompare(b.airport));
  return{ok:true,disruptions:out,minorDelaysOmitted:minor};
}
async function fetchWx(lat,lon){
  const H={"User-Agent":"AnasSky/1.0 (anas-sky standalone)","Accept":"application/geo+json"};
  const urls=[`https://api.weather.gov/alerts/active?status=actual&point=${lat},${lon}`,`https://api.weather.gov/alerts/active?status=actual&severity=Severe,Extreme`];
  const seen={},out=[];let anyOk=false;
  for(const u of urls){
    try{const r=await fetch(u,{headers:H});if(!r.ok)continue;anyOk=true;const j=await r.json();
      for(const f of j.features||[]){const p=f.properties||{};if(seen[p.id])continue;
        const local=u.includes("point=");const sev=p.severity||"";
        const relevant=WX_EVENTS.includes(p.event)||sev==="Extreme"||(local&&(sev==="Severe"||sev==="Extreme"));
        if(!relevant)continue;seen[p.id]=1;
        out.push({event:p.event||"Weather alert",severity:sev,area:p.areaDesc||"",headline:p.headline||p.event||"",why:(p.description||"").split("\n").slice(0,3).join(" ").slice(0,320),expires:p.expires||p.ends||null,sender:p.senderName||"National Weather Service",source:"National Weather Service",local:!!local});}
    }catch(e){}
  }
  if(!anyOk)throw new Error("NWS unavailable");
  const rank={Extreme:0,Severe:1,Moderate:2,Minor:3};
  out.sort((a,b)=>(rank[a.severity]??4)-(rank[b.severity]??4));
  return{ok:true,alerts:out.slice(0,12),total:out.length};
}

async function geocode(url){
 const q=(url.searchParams.get("q")||"").trim(); if(!q) return json({error:"no location given"},400);
 try{ const r=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(q)}`,{headers:{"User-Agent":"AnasSky/1.0 (anas-sky standalone)","Accept":"application/json"}}); if(r.ok){ const j=await r.json(); if(j&&j[0]) return json({lat:+j[0].lat,lon:+j[0].lon,name:j[0].display_name}); } }catch(e){}
 return json({error:"location not found"},404);
}
async function disruptions(url){
 const lat=url.searchParams.get("lat")||"40.7722",lon=url.searchParams.get("lon")||"-73.9301";
 let faa,wx;
 try{faa=await fetchFaa()}catch(e){faa={ok:false,error:String(e&&e.message||e),disruptions:[],minorDelaysOmitted:0}}
 try{wx=await fetchWx(lat,lon)}catch(e){wx={ok:false,error:String(e&&e.message||e),alerts:[],total:0}}
 return json({now:Date.now(),faa,wx,note:"There is no free live feed that lists individual cancelled flights. Cancellations are represented here by the FAA ground stops and ground delay programs that cause them."});
}
// Anas Sky — /api/diversions (Cloudflare Pages Function)
// Diversion scope, as specified by the owner — NO route is hard-coded:
//  (1) LOCAL: any possible diversion near the location being viewed
//      (250 nm scan around the selected lat/lon), whatever its route.
//  (2) MAJOR: anywhere in the US scan — an emergency squawk (7700/7600/7500),
//      a widebody/heavy aircraft, or a route that uses a major airport.
// Origin/destination come from adsbdb per flight, at scan time.
// A "possible diversion" is a heuristic, not an official airline feed:
// descending below 18,000 ft, well off the direct origin→destination line,
// and still far from the destination. Normal arrivals fail that test.
const HEAVY=new Set(["A388","B748","B744","B741","B742","B743","B77W","B773","B772","B77L","B789","B788","B78X","A359","A35K","A346","A345","A343","A333","A332","A339","A338","B763","B764","B762","A306","A30B","MD11","DC10","IL96"]);
const MAJOR_AP=new Set(["ATL","JFK","LGA","EWR","ORD","DFW","DEN","LAX","SFO","SEA","SLC","PHX","LAS","MIA","CLT","IAD","DCA","BOS","DTW","MSP","IAH","AUS","SAN","PDX","BNA","MSY","STL","MCI","IND","PIT","BWI","FLL","MDW","DAL","HOU"]);
const CENTERS=[[40.77,-73.93],[33.64,-84.43],[41.97,-87.91],[32.9,-97.04],[39.86,-104.67],[34.05,-118.24],[47.45,-122.31],[28.55,-81.38]];
function nmB(a,b,c,d){const R=3440,x=(c-a)*Math.PI/180,y=(d-b)*Math.PI/180;const h=Math.sin(x/2)**2+Math.cos(a*Math.PI/180)*Math.cos(c*Math.PI/180)*Math.sin(y/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
function apC(a){if(!a)return null;const la=a.latitude!=null?a.latitude:a.lat,lo=a.longitude!=null?a.longitude:a.lon;return(la!=null&&lo!=null)?{lat:+la,lon:+lo,code:(a.iata_code||a.icao_code||"").toUpperCase()}:null}
function xtNm(f,o,d){const x1=o.lon*Math.PI/180,y1=o.lat*Math.PI/180,x2=d.lon*Math.PI/180,y2=d.lat*Math.PI/180,px=f.lon*Math.PI/180,py=f.lat*Math.PI/180;const dx=x2-x1,dy=y2-y1;const L2=dx*dx+dy*dy;if(!L2)return 999;let t=((px-x1)*dx+(py-y1)*dy)/L2;t=Math.max(0,Math.min(1,t));return nmB(f.lat,f.lon,(y1+t*dy)*180/Math.PI,(x1+t*dx)*180/Math.PI)}
async function sweep(lat,lon,dist){for(const s of [`https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${dist}`,`https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${dist}`]){try{const r=await fetch(s,{headers:{"User-Agent":"AnasSky/1.0"}});if(r.ok){const j=await r.json();return j.ac||j.aircraft||[]}}catch(e){}}return null}
async function squawk(code){try{const r=await fetch(`https://api.adsb.lol/v2/squawk/${code}`,{headers:{"User-Agent":"AnasSky/1.0"}});if(r.ok){const j=await r.json();return j.ac||[]}}catch(e){}return[]}
const routeCache={};
async function routeOf(cs){if(cs in routeCache)return routeCache[cs];let out=null;try{const r=await fetch(`https://api.adsbdb.com/v0/callsign/${encodeURIComponent(cs)}`);if(r.ok){const j=await r.json();const fr=j.response&&j.response.flightroute;if(fr)out={origin:fr.origin,destination:fr.destination}}}catch(e){}routeCache[cs]=out;return out}
function lowDesc(a){return typeof a.alt_baro==="number"&&a.alt_baro>1000&&a.alt_baro<18000&&(((a.baro_rate!=null?a.baro_rate:a.geom_rate)||0)<=-300)}
function isAirline(cs){return /^[A-Z]{3}\d/.test(cs||"")}
async function scanDiversions(lat,lon){
 const localAc=await sweep(lat,lon,250);
 const conusLists=await Promise.all(CENTERS.map(c=>sweep(c[0],c[1],250)));
 const sqLists=await Promise.all(["7700","7600","7500"].map(squawk));
 let anyOk=!!localAc;const conus={};
 (conusLists||[]).forEach(l=>{if(l){anyOk=true;l.forEach(a=>{if(a&&a.hex)conus[a.hex]=a})}});
 if(localAc)localAc.forEach(a=>{if(a&&a.hex&&!conus[a.hex])conus[a.hex]=a});
 if(!anyOk)return{ok:false,error:"All ADS-B sources failed",local:[],major:[]};
 const byHex={};
 function add(a,scopes,title,why,extra){const k=a.hex;const cur=byHex[k]||{hex:k,flight:(a.flight||"").trim(),type:a.t||"",tail:a.r||"",squawk:String(a.squawk||""),alt:a.alt_baro||null,rate:(a.baro_rate!=null?a.baro_rate:(a.geom_rate||null)),lat:a.lat,lon:a.lon,distFromLoc:Math.round(nmB(lat,lon,a.lat,a.lon)),scopes:[],titles:[],why:why||"",majorReasons:[]};scopes.forEach(s=>{if(!cur.scopes.includes(s))cur.scopes.push(s)});if(title&&!cur.titles.includes(title))cur.titles.push(title);if(why&&!cur.why)cur.why=why;if(extra)Object.assign(cur,extra);byHex[k]=cur;return cur}
 const emerg=new Map();sqLists.flat().forEach(a=>{if(a&&a.hex)emerg.set(a.hex,a)});Object.values(conus).forEach(a=>{if(["7700","7600","7500"].includes(String(a.squawk)))emerg.set(a.hex,a)});
 emerg.forEach(a=>{const near=a.lat!=null&&nmB(lat,lon,a.lat,a.lon)<=250;const it=add(a,near?["local","major"]:["major"],`SQUAWK ${a.squawk}`,a.squawk=="7700"?"Emergency declared":a.squawk=="7600"?"Radio failure":"Hijack code");it.majorReasons.push("emergency squawk "+a.squawk)});
 const cand=new Map();
 function consider(a,fromLocal){const cs=(a.flight||"").trim();if(!cs||!lowDesc(a))return;const cur=cand.get(a.hex);cand.set(a.hex,{a,fromLocal:fromLocal||(cur&&cur.fromLocal),heavy:HEAVY.has(a.t||"")})}
 (localAc||[]).forEach(a=>consider(a,true));
 Object.values(conus).forEach(a=>{if(HEAVY.has(a.t||""))consider(a,false)});
 let list=[...cand.values()];
 const score=c=>(c.fromLocal?1:0)+(c.heavy?2:0)+(isAirline((c.a.flight||"").trim())?1:0);
 list.sort((x,y)=>score(y)-score(x)||x.a.alt_baro-y.a.alt_baro);
 list=list.slice(0,48);
 let checked=0;
 for(let i=0;i<list.length;i+=8){await Promise.all(list.slice(i,i+8).map(async c=>{
  const a=c.a,cs=(a.flight||"").trim();const rt=await routeOf(cs);checked++;if(!rt)return;
  const o=apC(rt.origin),d=apC(rt.destination);if(!o||!d)return;
  const xt=xtNm(a,o,d),dd=nmB(a.lat,a.lon,d.lat,d.lon);if(!(xt>40&&dd>80))return;
  const reasons=[];if(HEAVY.has(a.t||""))reasons.push(`widebody / heavy aircraft (${a.t})`);if(MAJOR_AP.has(o.code))reasons.push(`route from major airport ${o.code}`);if(MAJOR_AP.has(d.code))reasons.push(`route to major airport ${d.code}`);
  const near=nmB(lat,lon,a.lat,a.lon)<=250;const scopes=[];if(c.fromLocal||near)scopes.push("local");if(reasons.length)scopes.push("major");if(!scopes.length)return;
  const it=add(a,scopes,"POSSIBLE DIVERSION",`Descending (${a.baro_rate!=null?a.baro_rate:a.geom_rate} ft/min) at ${a.alt_baro} ft, ${Math.round(xt)} nm off the direct ${o.code||"origin"} → ${d.code||"destination"} line and still ${Math.round(dd)} nm from ${d.code||"destination"} — consistent with diverting (heuristic, not confirmed by the airline)`,{origin:o.code,destination:d.code,offNm:Math.round(xt),destNm:Math.round(dd)});
  reasons.forEach(r=>{if(!it.majorReasons.includes(r))it.majorReasons.push(r)});
 }))}
 const items=Object.values(byHex);
 return{ok:true,now:Date.now(),local:items.filter(i=>i.scopes.includes("local")),major:items.filter(i=>i.scopes.includes("major")),scanned:{localAircraft:(localAc||[]).length,conusAircraft:Object.keys(conus).length,candidatesChecked:checked},note:"Diversions are a heuristic: descending below 18,000 ft, well off the direct origin→destination line, far from destination. Local = within 250 nm of the selected location, any route. Major = anywhere in the US scan: emergency squawk, widebody/heavy aircraft, or a route using a major airport. No route is hard-coded."};
}

async function diversionsEp(url){ const lat=+(url.searchParams.get("lat")||40.7722),lon=+(url.searchParams.get("lon")||-73.9301); const out=await scanDiversions(lat,lon); return json(out,out.ok?200:502); }
// --- /api/photo: real aircraft photo for the Poster (Planespotters exact, Wikimedia Commons similar) ---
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

async function photoEp(url){
 const out=await findPhoto({reg:url.searchParams.get("reg")||"",hex:url.searchParams.get("hex")||"",airline:url.searchParams.get("airline")||"",typename:url.searchParams.get("typename")||"",type:url.searchParams.get("type")||""});
 return new Response(JSON.stringify(out),{status:200,headers:{"content-type":"application/json","access-control-allow-origin":"*","cache-control":out.found?"public, max-age=86400":"public, max-age=3600"}});
}
function json(o,status=200){ return new Response(JSON.stringify(o),{status,headers:{"content-type":"application/json","access-control-allow-origin":"*","cache-control":"no-store"}}); }
