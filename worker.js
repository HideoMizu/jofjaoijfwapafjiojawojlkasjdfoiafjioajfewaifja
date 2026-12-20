// BBS v12. One private team per Worker. Bind DB (D1), optionally SOCCER_KV.
const id = () => crypto.randomUUID()
const key = () => id().replaceAll('-','')
const now = () => new Date().toISOString()
const jst = () => new Date(Date.now()+32400000).toISOString().slice(0,16)
function check(ok, message='入力内容を確認してください', status=400) {
  if (!ok) throw Object.assign(new Error(message),{status})
}
async function digest(s) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
    x=>x.toString(16).padStart(2,'0')).join('')
}
const find = (list,i) => list.find(x=>x.id===i)
const unique = a => [...new Set(a)]
const text = (s,max=100) => {
  check(typeof s==='string' && s.trim().length<=max)
  return s.trim()
}
export function initial(old={}) {
  const root={id:id(),name:'運営',admin:true,family:''}
  const d={accounts:[root],families:[],members:[],places:[],games:[],scores:[]}
  const families=new Map(), players=new Map()
  for(const u of old.users||[]){
    const family=id()
    families.set(u.id,family)
    d.families.push({id:family,name:u.name+' 家族'})
    d.accounts.push({id:id(),name:u.name,family,admin:['super','admin'].includes(u.role)})
  }
  for(const m of old.members||[]){
    const pid=id()
    players.set(m.id,pid)
    const uid=m.userId || old.users?.find(u=>u.memberIds?.includes(m.id))?.id
    d.members.push({id:pid,name:m.nickname||m.name||'未設定',year:Number(m.entranceYear)||0,family:families.get(uid)||''})
  }
  for(const g of old.games||[]){
    let place=d.places.find(p=>p.name===g.place)
    if(!place && g.place) d.places.push(place={id:id(),name:g.place,address:'',images:[]})
    check(/^\d{4}-\d\d-\d\d$/.test(g.date),'旧試合の日付を確認してください')
    const called=unique((g.callMemberIds||[]).map(i=>players.get(i)).filter(Boolean))
    const game={id:id(),name:g.name||'試合',date:g.date,start:g.startTime||'',end:g.endTime||'',
      deadline:g.deadline||g.date,place:place?.id||'',images:[],called,replies:{},
      notes:[(g.opponents||[]).join('・'),g.items,g.notes].filter(Boolean).join('\n')}
    for(const r of old.callReplies||[]) if(r.gameId===g.id && players.has(r.memberId))
      game.replies[players.get(r.memberId)]=r.answer
    for(const match of g.matches||[]) for(const mid of match.scorers||[]){
      const player=players.get(mid)
      if(!player)continue
      if(!called.includes(player))called.push(player)
      d.scores.push({id:id(),game:game.id,player,count:1,by:'旧版',at:'',name:find(d.members,player).name,title:game.name})
    }
    d.games.push(game)
  }
  return d
}
export function view(d,user) {
  const accounts=d.accounts.map(({hash,...a})=>a)
  const me=find(accounts,user.id)
  if(me.admin)return {...d,accounts,me}
  const members=d.members.filter(m=>me.family && m.family===me.family)
  const mine=i=>!!find(members,i)
  const games=d.games.filter(g=>!g.called.length||g.called.some(mine)).map(g=>({...g,
    called:g.called.filter(mine),replies:Object.fromEntries(Object.entries(g.replies).filter(([i])=>mine(i)))}))
  return {me,members,games,accounts:[me],families:d.families.filter(f=>f.id===me.family),
    places:d.places.filter(p=>games.some(g=>g.place===p.id)),scores:d.scores.filter(s=>mine(s.player)&&find(games,s.game))}
}
const allowedImages = d => [...d.games,...d.places].flatMap(x=>x.images)
export async function change(d,u,b) {
  const {action,kind}=b
  const game=find(d.games,b.game)
  if(action==='reply'){
    check(game && game.called.includes(b.player) && (u.admin || (u.family && find(d.members,b.player)?.family===u.family)),'招集対象外です',403)
    check(jst().slice(0,10)<=game.deadline && !ended(game),'回答を締め切りました')
    check(['参加','不参加','保留'].includes(b.answer))
    game.replies[b.player]=b.answer
    return
  }
  check(u.admin,'管理者のみ操作できます',403)
  if(action==='issue'){
    const a=find(d.accounts,b.id)
    check(a && a!==d.accounts[0],'運営キーはWorkerで管理します')
    const token=key()
    a.hash=await digest(token)
    return token
  }
  if(action==='score'){
    check(game && ended(game) && game.called.includes(b.player),'終了した試合の招集選手を選んでください')
    const count=Number(b.count)
    check(Number.isInteger(count)&&count>=1&&count<=99)
    d.scores.push({id:id(),game:game.id,player:b.player,name:find(d.members,b.player).name,
      title:game.name,count,by:u.name,at:now()})
    return
  }
  if(action==='void'){
    const s=find(d.scores,b.id)
    check(s&&!s.voided)
    s.voided={at:now(),by:u.name}
    return
  }
  if(action==='remove'){
    const g=find(d.games,b.id)
    check(g && !d.scores.some(s=>s.game===g.id),'得点履歴がある試合は削除できません')
    d.games=d.games.filter(x=>x!==g)
    return
  }
  check(action==='save' && ['accounts','families','members','places','games'].includes(kind))
  const list=d[kind], prev=find(list,b.id)
  check(!b.id||prev)
  const row={id:prev?.id||id(),name:text(b.name)}
  check(row.name,'名前が必要です')
  let token
  if(kind==='members'||kind==='accounts'){
    check(!b.family || find(d.families,b.family))
    row.family=b.family||''
    if(kind==='members'){
      row.year=Number(b.year)
      check(row.family && Number.isInteger(row.year)&&row.year>=1990&&row.year<=2100,'家族と小学校入学年を指定してください')
    }else{
      row.admin=b.admin===true
      check(row.family||row.admin,'一般アカウントには家族が必要です')
      check(prev!==d.accounts[0]||row.admin,'運営権限は変更できません')
      if(!prev){token=key();row.hash=await digest(token)}
      else if(prev.admin!==row.admin || prev.family!==row.family){
        if(prev!==d.accounts[0]){token=key();row.hash=await digest(token)}
      }
    }
  }
  if(kind==='places'||kind==='games'){
    check(Array.isArray(b.images)&&b.images.length<=5&&b.images.every(i=>typeof i==='string'&&/^[a-f0-9-]{36}$/.test(i)))
    row.images=unique(b.images)
    if(kind==='places')row.address=text(b.address,300)
    else{
      const date=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
      const time=s=>typeof s==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
      check(date(b.date)&&date(b.deadline)&&b.deadline<=b.date,'回答期限は試合日までです')
      check(time(b.start)&&time(b.end)&&b.end>b.start,'開始と終了の時刻を確認してください')
      check(!b.place||find(d.places,b.place))
      check(Array.isArray(b.called)&&b.called.every(i=>find(d.members,i)))
      const called=unique(b.called)
      check(!prev||!d.scores.some(s=>s.game===prev.id&&!s.voided&&(!called.includes(s.player)||b.date!==prev.date||b.end!==prev.end)),'先に該当する得点を取り消してください')
      Object.assign(row,{date:b.date,start:b.start,end:b.end,deadline:b.deadline,place:b.place||'',
        notes:text(b.notes,3000),called,replies:Object.fromEntries(Object.entries(prev?.replies||{}).filter(([i])=>called.includes(i)))})
    }
  }
  if(prev)Object.assign(prev,row)
  else list.push(row)
  return token
}
export function ended(g){return jst()>=g.date+'T'+(g.end||'23:59')}

const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization, Content-Type',
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
const json=(data,status=200)=>Response.json(data,{status,headers})
export default {
  async fetch(req,env){
    if(req.method==='OPTIONS')return new Response(null,{headers})
    try{
      const db=env.DB
      check(db && env.ADMIN_KEY?.length>=32,'DBとADMIN_KEYを設定してください',503)
      const path=new URL(req.url).pathname
      const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'')
      check(token.length>=32 && token.length<=200,'ログインキーを確認してください',401)
      const root=token===env.ADMIN_KEY
      if(root && path==='/setup' && req.method==='POST'){
        await db.batch([
          db.prepare('CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, rev INTEGER, body TEXT)'),
          db.prepare('CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, bytes BLOB, created INTEGER)')])
        if(!await db.prepare('SELECT id FROM state WHERE id=1').first()){
          const old=env.SOCCER_KV?await env.SOCCER_KV.get('team:BBS','json'):undefined
          check(!env.SOCCER_KV||old,'旧データが見つかりません。KVの接続を確認してください')
          await db.prepare('INSERT OR IGNORE INTO state VALUES(1,1,?)').bind(JSON.stringify(initial(old))).run()
        }
      }
      const data=await db.prepare('SELECT * FROM state WHERE id=1').first()
      check(data,'運営による初期設定が必要です',503)
      const d=JSON.parse(data.body), hash=await digest(token)
      const u=root?d.accounts[0]:d.accounts.find(a=>a.hash===hash)
      check(u,'ログインキーが無効です',401)
      if(path.startsWith('/photo/') && req.method==='GET'){
        const i=path.slice(7)
        check(allowedImages(view(d,u)).includes(i),'閲覧できません',403)
        const file=await db.prepare('SELECT bytes FROM photos WHERE id=?').bind(i).first()
        check(file,'画像が見つかりません',404)
        return new Response(new Uint8Array(file.bytes),{headers:{...headers,'Content-Type':'image/jpeg'}})
      }
      check(req.method==='POST'&&['/setup','/team','/photo'].includes(path),'未対応の操作です',404)
      if(path==='/photo'){
        check(u.admin,'管理者のみ',403)
        check(Number(req.headers.get('Content-Length'))<=450000)
        const bytes=await req.arrayBuffer(), arr=new Uint8Array(bytes)
        check(bytes.byteLength<=450000 && arr[0]===255 && arr[1]===216 && arr[2]===255,'画像サイズまたは形式を確認してください')
        // Reclaim unlinked uploads after a grace period, using the current committed state.
        await db.prepare(`DELETE FROM photos WHERE created < ? AND id NOT IN (
          SELECT img.value FROM state, json_each(state.body,'$.places') p, json_each(p.value,'$.images') img
          UNION ALL SELECT img.value FROM state, json_each(state.body,'$.games') g, json_each(g.value,'$.images') img
        )`).bind(Date.now()-86400000).run()
        const i=id()
        const result=await db.prepare('INSERT INTO photos SELECT ?,?,? WHERE (SELECT COUNT(*) FROM photos)<800').bind(i,bytes,Date.now()).run()
        check(result.meta.changes,'画像の保存上限です')
        return json({id:i})
      }
      const b=await req.json()
      let issued
      if(b.action!=='read'){
        const conflict='別の更新があります。再読込してから操作してください'
        check(data.rev===b.rev,conflict,409)
        issued=await change(d,u,b)
        if(b.action==='save' && ['places','games'].includes(b.kind)){
          for(const i of b.images)check(await db.prepare('SELECT id FROM photos WHERE id=?').bind(i).first(),'画像を添付し直してください')
        }
        const body=JSON.stringify(d)
        check(new TextEncoder().encode(body).length<1900000,'データ容量の上限です')
        const result=await db.prepare('UPDATE state SET rev=rev+1,body=? WHERE id=1 AND rev=?').bind(body,data.rev).run()
        check(result.meta.changes,conflict,409)
        data.rev++
      }
      return json({team:view(d,u),rev:data.rev,issued})
    }catch(e){return json({error:e.status?e.message:'保存先を確認してください。初回は運営として初期設定してください'},e.status||500)}
  }
}
