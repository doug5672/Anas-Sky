// Anas Sky — /api/disruptions (Cloudflare Pages Function)
// Major flight disruptions from live official sources:
//  - FAA NAS Status: https://nasstatus.faa.gov/api/airport-events
//    (ground stops, ground delay programs, closures, major arrival/departure delays)
//  - National Weather Service: https://api.weather.gov/alerts/active
//    (severe weather that affects flights — local point + nationwide aviation-relevant)
// No free live feed lists individual cancelled flights, so cancellations are
// represented by the FAA programs that cause them (ground stops / GDPs).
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
    if(e.groundStop){const g=e.groundStop;out.push({type:"Ground Stop",rank:0,level:"red",airport:ap,airportName:nm,why:pick(g,["reason","impactingCondition","updateReason"])||"FAA ground stop in effect — departures to this airport are held on the ground",detail:"Flights bound for "+ap+" are held at their origin airports. This is a common cause of knock-on cancellations.",start:g.startTime||null,end:g.endTime||g.updateTime||null,source:"FAA NAS Status"})}
    const clos=e.airportClosure||(e.freeForm&&(e.freeForm.text||e.freeForm.simpleText)?e.freeForm:null);
    if(clos){const txt=clos.text||clos.simpleText||clos.reason||"Airport closure reported by FAA";const partial=/NON SKED|GA ACFT|TRANSIENT|VTOL|PPR/i.test(txt);out.push({type:partial?"Airport Closure (partial, per FAA)":"Airport Closure",rank:partial?4:1,level:partial?"amber":"red",airport:ap,airportName:nm,why:txt,detail:partial?"Partial closure as worded by the FAA — scheduled airline flights may be unaffected. Read the FAA wording above.":"Airport closed as reported by the FAA.",start:clos.startTime||null,end:clos.endTime||clos.reopenTime||null,source:"FAA NAS Status"})}
    if(e.groundDelay){const g=e.groundDelay;out.push({type:"Ground Delay Program",rank:2,level:(g.avgDelay>=60?"red":"amber"),airport:ap,airportName:nm,why:g.impactingCondition||"FAA ground delay program",detail:"Average delay "+fmtMin(g.avgDelay)+" • Maximum "+fmtMin(g.maxDelay)+" — departures to "+ap+" are metered, which drives major delays and some cancellations.",start:g.startTime||null,end:g.endTime||null,source:"FAA NAS Status"})}
    for(const [key,label] of [["arrivalDelay","Arrival Delay"],["departureDelay","Departure Delay"]]){const d=e[key];if(!d)continue;const ad=d.arrivalDeparture||{};const mx=parseMin(ad.max);if(mx>=45){out.push({type:label,rank:3,level:"amber",airport:ap,airportName:nm,why:d.reason||label+" reported by FAA",detail:(ad.type||label)+" delays "+(ad.min||"?")+" – "+(ad.max||"?")+((ad.trend||d.trend)?" • "+(ad.trend||d.trend):""),start:null,end:d.updateTime||null,source:"FAA NAS Status"})}else if(mx>0)minor++}
    if(e.deicing){out.push({type:"Deicing",rank:4,level:"amber",airport:ap,airportName:nm,why:"Deicing in progress — expect departure delays",detail:"FAA reports deicing operations at this airport.",start:null,end:null,source:"FAA NAS Status"})}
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
export async function onRequest(ctx){
  const u=new URL(ctx.request.url);
  const lat=u.searchParams.get("lat")||"40.7722",lon=u.searchParams.get("lon")||"-73.9301";
  let faa,wx;
  try{faa=await fetchFaa()}catch(e){faa={ok:false,error:String(e&&e.message||e),disruptions:[],minorDelaysOmitted:0}}
  try{wx=await fetchWx(lat,lon)}catch(e){wx={ok:false,error:String(e&&e.message||e),alerts:[],total:0}}
  return Response.json({now:Date.now(),faa,wx,note:"There is no free live feed that lists individual cancelled flights. Cancellations are represented here by the FAA ground stops and ground delay programs that cause them."});
}
