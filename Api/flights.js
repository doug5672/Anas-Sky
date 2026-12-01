
export default async function handler(req,res){
 const lat=req.query.lat||"40.7722", lon=req.query.lon||"-73.9301", dist=req.query.dist||"25";
 const sources=[`https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/${dist}`,`https://opendata.adsb.fi/api/v2/lat/${lat}/lon/${lon}/dist/${dist}`];
 for(const s of sources){ try{ const r=await fetch(s,{headers:{"User-Agent":"AnasSky/1.0"}}); if(r.ok){ const j=await r.json(); return res.status(200).json({ac:j.ac||j.aircraft||[],source:s,now:Date.now()}); } }catch(e){} }
 return res.status(502).json({ac:[],error:"All ADS-B sources failed"});
}
