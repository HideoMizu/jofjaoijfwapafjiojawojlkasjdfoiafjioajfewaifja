import {TERMS_VERSION,apply,check,project,seed,today,uid,get,ranking,fy} from './public/core.js'
const reply=(o,status=200,headers={})=>Response.json(o,{status,headers:{'Cache-Control':'no-store',...headers}})
const hash=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('')
const cookie=v=>`__Host-bbs=${v}; Path=/; Max-Age=${v?2592000:0}; HttpOnly; Secure; SameSite=Strict`
export async function forecasts(db,d){
 const day=today(),out={}
 const events=d.events.filter(e=>!e.cancelled&&e.date>=day&&e.date<=today(15))
 const cache=await db.prepare('SELECT * FROM forecast WHERE stamp=?').bind(day).all()
 const jobs=new Map()
 for(const e of events){
  const p=get(d.places,e.place)
  if(!p)continue
  const key=[p.lat,p.lng,e.date].join(':')
  if(!p.lat||!p.lng)continue
  const hit=cache.results.find(r=>r.k===key)
  if(hit){out[e.id]=JSON.parse(hit.data);continue}
  if(!jobs.has(key)&&jobs.size<12)jobs.set(key,{p,date:e.date,ids:[]})
  jobs.get(key)?.ids.push(e.id)
 }
 await Promise.all([...jobs].map(async([key,{p,date,ids}])=>{
  const lock=await db.prepare("INSERT INTO forecast VALUES(?,?,'null') ON CONFLICT(k) DO UPDATE SET stamp=excluded.stamp,data='null' WHERE stamp<>excluded.stamp").bind(key,day).run()
  if(!lock.meta.changes)return
  try{
   const url='https://api.open-meteo.com/v1/forecast?'+new URLSearchParams({latitude:p.lat,longitude:p.lng,start_date:date,end_date:date,timezone:'Asia/Tokyo',daily:'weather_code,temperature_2m_max,temperature_2m_min'})
   const r=await fetch(url,{signal:AbortSignal.timeout(4000)})
   if(!r.ok)throw Error('forecast')
   const {daily:a}=await r.json()
   if(![a.weather_code[0],a.temperature_2m_max[0],a.temperature_2m_min[0]].every(Number.isFinite))throw Error('forecast')
   const val={code:a.weather_code[0],hi:Math.round(a.temperature_2m_max[0]),lo:Math.round(a.temperature_2m_min[0])}
   await db.prepare('UPDATE forecast SET data=? WHERE k=? AND stamp=?').bind(JSON.stringify(val),key,day).run()
   ids.forEach(i=>out[i]=val)
  }catch{await db.prepare('DELETE FROM forecast WHERE k=? AND stamp=?').bind(key,day).run()}
 }))
 return out
}
async function locate(p){
 if(p.lat&&p.lng)return
 try{
  const r=await fetch('https://msearch.gsi.go.jp/address-search/AddressSearch?q='+encodeURIComponent(p.address),{signal:AbortSignal.timeout(3500)})
  if(!r.ok)return
  const rows=await r.json()
  const [lng,lat]=rows[0]?.geometry?.coordinates||[]
  if(Number.isFinite(lat)&&Number.isFinite(lng)&&lat>=20&&lat<=46&&lng>=122&&lng<=154)Object.assign(p,{lat,lng})
 }catch{} // Address and Maps link remain usable when lookup is unavailable.
}
const images=d=>[...d.events,...d.places].flatMap(x=>x.images)
export default {
 async fetch(req,env){
  const url=new URL(req.url),path=url.pathname
  if(!path.startsWith('/api/'))return env.ASSETS.fetch(req)
  try{
   const db=env.DB
   check(db,'D1が未設定です',503)
   const stmt=(q,...args)=>db.prepare(q).bind(...args)
   const photo=path.startsWith('/api/image/')
   check(photo?req.method==='GET':req.method==='POST'&&req.headers.get('Origin')===url.origin,'不正なリクエスト',403)
   const token=(req.headers.get('cookie')||'').match(/(?:^|; *)__Host-bbs=([a-f0-9]+)/)?.[1]||''
   // Rotating the lead secret must also invalidate prior administrator sessions.
   const shared=!!env.INITIAL_PASSWORD
   const leadKey=env.INITIAL_PASSWORD||env.FAMILY1_KEY
   const sessionKey=raw=>hash(JSON.stringify(shared?[raw,leadKey,'initial']:[raw,env.FAMILY1_KEY||'','v139']))
   const session=await sessionKey(token)
   if(path==='/api/logout'){
    await stmt('DELETE FROM sessions WHERE token=?',session).run()
    return reply({},200,{'Set-Cookie':cookie('')})
   }
   const b=photo||path==='/api/upload'?{}:await req.json()
   const login=path==='/api/login'
   const norm=v=>String(v??'').normalize('NFKC').trim().toUpperCase()
   const name=login?norm(b.family):''
   const base=name.replace(/FAMILY$/,'').trim()
   const first=login&&base.length>0&&base.length<=26&&!/^FAMILY[0-9]+$/.test(base)
   if(login){
    check(name&&typeof b.pass==='string'&&b.pass.length>0,'家族名とパスワードを入力してください')
    const ip=req.headers.get('CF-Connecting-IP')
    if(ip){
     const key=await hash(ip)
     await db.prepare('CREATE TABLE IF NOT EXISTS login_attempts(ip TEXT PRIMARY KEY,until_ms INTEGER,n INTEGER)').run()
     const now=Date.now()
     await stmt('DELETE FROM login_attempts WHERE until_ms<=?',now).run()
     const limit=await stmt('INSERT INTO login_attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET n=n+1 RETURNING n',key,now+60000).first()
     check(limit.n<=15,'少し待ってからもう一度お試しください',429)
    }
   }
   if(login&&(name==='FAMILY1'||first)&&b.pass===leadKey){
    if(!(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='club'").first())){
     await db.batch(schema.map(q=>db.prepare(q)))
    }
    await stmt('INSERT OR IGNORE INTO club VALUES(1,1,?)',JSON.stringify(seed())).run()
   }
   if(login&&!(await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='club'").first()))return reply({error:'家族名またはパスワードを確認してください'},401)
   if(path==='/api/changes'&&b.termsVersion===TERMS_VERSION){
    const current=await stmt('SELECT rev FROM club WHERE id=1 AND EXISTS(SELECT 1 FROM sessions WHERE token=? AND expires>?)',session,Date.now()).first()
    check(current,'ログインしてください',401)
    if(current.rev===b.rev)return reply({rev:current.rev})
   }
   const row=await db.prepare('SELECT * FROM club WHERE id=1').first()
   check(row,'ログインしてください',401)
   const d=JSON.parse(row.body)
   let u,headers={}
   if(path==='/api/login'){
    let matches=d.families.filter(f=>norm(f.name)===name)
    if(!matches.length&&base)matches=d.families.filter(f=>norm(f.name).replace(/FAMILY$/,'').trim()===base)
    if(!matches.length&&base)matches=d.families.filter(f=>f.name===f.id&&norm(d.members.find(m=>m.family===f.id)?.name)===base)
    u=matches.length===1?matches[0]:null
    const lead=get(d.families,'FAMILY1')
    const setup=first&&!matches.length&&!d.rosterLoaded&&lead.name===lead.id
    if(setup)u=lead
    const personal=u?.hash&&(!shared||u.individual===true)
    const secret=u&&(personal?u.hash:shared?leadKey:env[u.id+'_KEY'])
    const good=u&&secret&&
      (personal?await hash(b.pass)===u.hash:b.pass===secret)
    check(good,'家族名またはパスワードを確認してください',401)
    if(setup){
     lead.name=base+'FAMILY'
     check((await stmt('UPDATE club SET body=?,rev=rev+1 WHERE id=1 AND rev=?',JSON.stringify(d),row.rev).run()).meta.changes,'再度ログインしてください',409)
     row.rev++
    }
    const raw=uid()+uid()
    await stmt('DELETE FROM sessions WHERE expires<?',Date.now()).run()
    await stmt('INSERT INTO sessions VALUES(?,?,?)',await sessionKey(raw),u.id,Date.now()+2592000000).run()
    headers={'Set-Cookie':cookie(raw)}
   }else{
    const s=await stmt('SELECT family FROM sessions WHERE token=? AND expires>?',session,Date.now()).first()
    u=get(d.families,s?.family)
    check(u,'ログインしてください',401)
   }
   if(!login&&path==='/api/read'){
    const expiry=Date.now()+2592000000
    await stmt('UPDATE sessions SET expires=? WHERE token=? AND expires>?',expiry,session,Date.now()).run()
    headers={'Set-Cookie':cookie(token)}
   }
   const admin=u.admin&&b.adminMode===true
   if(path==='/api/accept'){
    check(b.agree===true&&b.version===TERMS_VERSION,'規約が更新されました。再読み込みしてください')
    if(u.terms?.version!==TERMS_VERSION){
     u.terms={version:TERMS_VERSION,at:new Date().toISOString()}
     check((await stmt('UPDATE club SET body=?,rev=rev+1 WHERE id=1 AND rev=?',JSON.stringify(d),row.rev).run()).meta.changes,'再度お試しください',409)
     row.rev++
    }
   }
   if(u.terms?.version!==TERMS_VERSION){
    const view=login||path==='/api/read'||path==='/api/changes'
    return reply({termsRequired:TERMS_VERSION},view?200:403,headers)
   }
   if(photo){
    const i=path.split('/').pop()
    check(images(project(d,u,u.admin)).includes(i),'画像なし',404)
    const pic=await stmt('SELECT bytes FROM photos WHERE id=?',i).first()
    check(pic,'画像なし',404)
    return new Response(new Uint8Array(pic.bytes),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}})
   }
   if(path==='/api/upload'){
    check(u.admin,'管理者専用です',403)
    check(+req.headers.get('Content-Length')<=450000)
    const buf=await req.arrayBuffer(),a=new Uint8Array(buf)
    check(a.length<=450000&&a[0]===255&&a[1]===216&&a[2]===255,'画像サイズを確認してください')
    await stmt(`DELETE FROM photos WHERE created<? AND id NOT IN (
      SELECT x.value FROM club,json_each(body,'$.places') p,json_each(p.value,'$.images') x
      UNION ALL SELECT x.value FROM club,json_each(body,'$.events') e,json_each(e.value,'$.images') x)`,Date.now()-86400000).run()
    const id=uid()
    check((await stmt('INSERT INTO photos SELECT ?,?,? WHERE (SELECT COUNT(*) FROM photos)<800',id,buf,Date.now()).run()).meta.changes,'画像の上限です')
    return reply({id})
   }
   let issued
   if(path==='/api/update'){
    const conflict='他の端末から更新されました。再読込して入力し直してください'
    check(row.rev===b.rev,conflict,409)
    if(b.action==='issue'){
     check(admin&&u.id==='FAMILY1'&&(shared||b.id!==u.id),'代表管理者専用です',403)
     const family=get(d.families,b.id)
     check(family)
     issued=uid()+uid()
     family.hash=await hash(issued)
     family.individual=true
    }else apply(d,u,b)
    if(b.action==='family'){
     issued=uid()+uid()
     d.families.at(-1).hash=await hash(issued)
     d.families.at(-1).individual=true
    }
    if(['place','event'].includes(b.action))for(const i of b.images)check(await stmt('SELECT id FROM photos WHERE id=?',i).first(),'画像を添付し直してください')
    if(b.action==='place')await locate(b.id?get(d.places,b.id):d.places.at(-1))
    const body=JSON.stringify(d)
    check(new TextEncoder().encode(body).length<1900000,'容量上限です')
    check((await stmt('UPDATE club SET rev=rev+1,body=? WHERE id=1 AND rev=?',body,row.rev).run()).meta.changes,conflict,409)
    if(b.action==='issue'){
     await stmt('DELETE FROM sessions WHERE family=?',b.id).run()
     if(b.id===u.id)headers={'Set-Cookie':cookie('')}
    }
    row.rev++
   }
   const team=project(d,u,admin)
   if(path==='/api/venue-weather'){
    const place=get(team.places,b.place)
    check(place,'会場を確認してください',404)
    const report=await forecasts(db,{places:[place],events:[{id:'now',place:place.id,date:today()}]})
    return reply({weather:report.now||null})
   }
   team.sharedTest=shared&&admin
   if(admin)team.rank=ranking(d,fy(today()))
   if(path!=='/api/update'&&path!=='/api/changes')team.weather=await forecasts(db,team).catch(()=>({}))
   return reply({team,rev:row.rev,issued},200,headers)
  }catch(e){return reply({error:e.status?e.message:'通信またはDBの設定を確認してください'},e.status||500)}
 }
}

const schema=['CREATE TABLE IF NOT EXISTS club(id INTEGER PRIMARY KEY,rev INTEGER,body TEXT);', 'CREATE TABLE IF NOT EXISTS photos(id TEXT PRIMARY KEY,bytes BLOB,created INTEGER);', 'CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,family TEXT,expires INTEGER);', 'CREATE TABLE IF NOT EXISTS forecast(k TEXT PRIMARY KEY,stamp TEXT,data TEXT);']
