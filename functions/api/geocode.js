// Anas Sky — /api/geocode (Cloudflare Pages Function) — location (airport area / ZIP / city / country / address) -> lat/lon via OpenStreetMap Nominatim (free, no key)
export async function onRequest(ctx){
 const u=new URL(ctx.request.url); const q=(u.searchParams.get('q')||'').trim();
 if(!q) return Response.json({error:'no location given'},{status:400});
 try{
  const r=await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=1&q=${encodeURIComponent(q)}`,{headers:{'User-Agent':'AnasSky/1.0 (anas-sky standalone)','Accept':'application/json'}});
  if(r.ok){ const j=await r.json(); if(j&&j[0]) return Response.json({lat:+j[0].lat,lon:+j[0].lon,name:j[0].display_name}); }
 }catch(e){}
 return Response.json({error:'location not found'},{status:404});
}
