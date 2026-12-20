import base64,json,mimetypes
from pathlib import Path
public=Path('public')
assets={}
for p in public.iterdir():
    assets['/'+p.name]=[mimetypes.guess_type(p.name)[0] or 'application/octet-stream',base64.b64encode(p.read_bytes()).decode()]
worker=Path('worker.js').read_text().split('\n',1)[1].replace('return env.ASSETS.fetch(req)','return staticPage(path)')
Path('dashboard.mjs').write_text('// Bombers v14.0 | Cloudflare dashboard build\n'+(public/'core.js').read_text().replace('export ','')+'\n'+worker.replace('export async function forecasts','async function forecasts')+"""
function staticPage(path){
 const asset=assets[path==='/'?'/index.html':path]
 if(!asset)return new Response('Not found',{status:404})
 return new Response(Uint8Array.from(atob(asset[1]),c=>c.charCodeAt(0)),{headers:{
 'Content-Type':asset[0]+(path.endsWith('.png')?'':'; charset=utf-8'),
 'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'}})
}
const assets="""+json.dumps(assets)+'\n// End Bombers build\n')
