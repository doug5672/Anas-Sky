// Anas Sky — /api/geocode (Vercel) — location (airport area / ZIP / city / country / address) -> lat/lon via OpenStreetMap Nominatim (free, no key)
export default async function handler(req,res){
 const q=((req.query&&req.query.q)||"").trim();
 if(!q) return res.status(400).json({error:"no location given"});
 try{
  const r=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(q)}`,{headers:{"User-Agent":"AnasSky/1.0 (anas-sky standalone)","Accept":"application/json"}});
  if(r.ok){ const j=await r.json(); if(j&&j[0]) return res.status(200).json({lat:+j[0].lat,lon:+j[0].lon,name:j[0].display_name}); }
 }catch(e){}
 return res.status(404).json({error:"location not found"});
}
