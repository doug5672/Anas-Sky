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
async function scan(lat,lon){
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
export async function onRequest(ctx){const u=new URL(ctx.request.url);const lat=+(u.searchParams.get("lat")||40.7722),lon=+(u.searchParams.get("lon")||-73.9301);const out=await scan(lat,lon);return Response.json(out,{status:out.ok?200:502})}
