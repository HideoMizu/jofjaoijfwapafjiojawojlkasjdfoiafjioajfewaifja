// Pure team operations shared by the Worker and the standalone demo.
export const today=(offset=0)=>new Date(Date.now()+32400000+86400000*offset).toISOString().slice(0,10)
export const fy=s=>+s.slice(0,4)-(s.slice(5,7)<'04'?1:0)
export const grade=b=>b?fy(today())-fy(b)-6:0
export const age=b=>b?+today().slice(0,4)-Number(b.slice(0,4))-(today().slice(5,7)<b.slice(5,7)?1:0):null
export const get=(a,i)=>a.find(x=>x.id===i)
export const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('')
export function check(ok,msg='入力内容を確認してください',status=400){
 if(!ok)throw Object.assign(Error(msg),{status})
}
const str=(s,max=100,optional=false)=>{
 check(typeof s==='string'&&s.trim().length<=max&&(optional||s.trim()))
 return s.trim()
}
const date=s=>typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)
const time=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s)
const range=x=>date(x.date)&&time(x.start)&&time(x.end)&&x.end>x.start
const unique=a=>[...new Set(a)]
const media=a=>{
 check(Array.isArray(a)&&a.length<=5&&a.every(i=>typeof i==='string'&&/^[0-9a-f]{24}$/.test(i)))
 return unique(a)
}
export const count=(c,s)=>c.counts?.[s]??c.players.filter(i=>c.answers[i]?.[s]==='○').length
export const pending=(c,i)=>c.slots.some(s=>!c.answers[i]?.[s.date])
export const participants=e=>[...e.players,...e.extra.filter(i=>e.replies[i]==='参加')]
export const total=r=>Object.entries(r).reduce((n,[i,v])=>i==='against'?n:n+v,0)
export function seed(sample=false){
 const d={families:[],members:[],places:[],events:[],calls:[],templates:[]}
 const grades=[2,5,2,2,2,2,2,2,2,2,2,2,2,2,1,3,4,4,4]
 grades.forEach((g,j)=>{
  const n=j===0?1:j, family='FAMILY'+n
  if(j!==1)d.families.push({id:family,name:family,admin:n===1||n===3})
  const birth=j%3===1?(2021-g)+'-01':(2020-g)+'-04'
  d.members.push({id:'p'+j,name:'選手'+String(j+1).padStart(2,'0'),family,birth,status:'在籍'})
 })
 const base='https://www.city.ota.tokyo.jp/shisetsu/'
 d.places=[
 ['showa','昭和島グラウンド','昭和島2-3-1',35.57439,139.7521,'昭和島二丁目公園 少年サッカー場','sports/soccer/foot_shouwajima'],
 ['hagi','萩中小学校','本羽田3-4-22',35.54903,139.73865,'大田区立萩中小学校','shougakkou/haginaka'],
 ['school','新宿小（校庭）','蒲田本町1-5-1',35.55724,139.71595,'大田区立新宿小学校','shougakkou/shinshuku'],
 ['second','新宿小（２グラ）','蒲田本町1-5-1',35.55724,139.71595,'大田区立新宿小学校','shougakkou/shinshuku','校庭に隣接する第2グラウンド。地図は学校の代表地点です。'],
 ['roku','六郷グラウンド','西六郷4丁目地先',35.54038,139.70477,'多摩川緑地サッカー場','sports/soccer/tamagawaryokuchi_soccer'],
 ['heiwa','平和島グラウンド','平和島4-2-2',35.58269,139.74345,'平和島公園','park/heiwajima','要確認 ・ 平和島公園の所在地で仮登録しています。'],
 ['gas','ガス橋グラウンド','下丸子2〜4丁目地先',35.56408,139.68028,'多摩川ガス橋緑地球技場','sports/soccer/tamagawagasbashi_soccer']
 ].map(([id,name,a,lat,lng,official,path,info])=>({id,name,address:'東京都大田区'+a,lat,lng,official,source:base+path+'.html',info,images:[]}))
 if(!sample)return d
 const players=d.members.filter((m,i)=>grades[i]<=2).map(m=>m.id)
 const makeCall=(id,name,dates,deadline)=>({id,name,place:'second',deadline,need:8,players:[...players],answers:{},slots:dates.map(date=>({date,start:'09:00',end:'15:00'}))})
 const old=makeCall('dec','ボンバーズカップ',['2026-12-19','2026-12-20'],'2026-12-18')
 old.event='cup'
 d.calls.push(old,makeCall('jan','ボンバーズカップ第二回（サンプル）',['2027-01-16','2027-01-17'],'2027-01-12'))
 // Results transcribed from the 12/19 report. Only named participants are known.
 const squads=[
  {id:'red',name:'レッド',block:'A',qualifier:1,place:'優勝',mvp:'p0',mip:'p6'},
  {id:'blue',name:'ブルー',block:'B',qualifier:2,place:'4位',mvp:'p2',mip:'p9'}
 ]
 const game=(team,n,opponent,against,goals,assist=null)=>({
  id:team+n,team,start:'',stage:n<5?'予選'+n:team==='red'?'決勝':'3位決定戦',
  opponent,score:{...goals,against},assist,history:[]
 })
 const matches=[
  game('red',1,'ミッキーSC',1,{p3:1,p8:1},{from:'p3',to:'p8'}),
  game('red',2,'大田クラブ',0,{p8:1,own:1,p5:1,p7:1}),
  game('red',3,'ミッキーSC',0,{p6:1,p7:1}),
  game('red',4,'大田クラブ',1,{p5:1}),
  game('red',5,'山王キッカーズ',0,{p7:1}),
  game('blue',1,'萩中・羽田',0,{}),
  game('blue',2,'山王キッカーズ',4,{}),
  game('blue',3,'萩中・羽田',0,{p2:1,p4:1}),
  game('blue',4,'山王キッカーズ',0,{}),
  game('blue',5,'ミッキーSC',4,{})
 ]
 d.events.push({id:'cup',call:old.id,chosen:'2026-12-19',date:'2026-12-19',finished:true,name:old.name,
  place:old.place,start:'',end:'',meet:'',players:players.filter(i=>Number(i.slice(1))<=9),invitees:players,
  extra:[],replies:{},images:[],one:'',two:'',comment:'',matches,squads,cancelled:false})
 return d
}
export function project(d,u,admin){
 const me={id:u.id,name:u.name,admin:u.admin}
 if(admin&&u.admin)return {...d,me,families:d.families.map(({id,name,admin})=>({id,name,admin}))}
 const mine=i=>get(d.members,i)?.family===u.id
 const calls=d.calls.filter(c=>!c.event&&!c.cancelled&&c.players.some(mine)).map(c=>({...c,
   players:c.players.filter(mine),counts:Object.fromEntries(c.slots.map(s=>[s.date,count(c,s.date)])),
   answers:Object.fromEntries(Object.entries(c.answers).filter(([i])=>mine(i)))}))
 const events=d.events.filter(e=>[...e.players,...e.extra,...(e.invitees||[])].some(mine)).map(e=>({...e,
   invitees:undefined,extra:e.extra.filter(i=>mine(i)||e.replies[i]==='参加'),
   replies:Object.fromEntries(Object.entries(e.replies).filter(([i,v])=>mine(i)||v==='参加')),
   matches:e.matches.map(({history,...m})=>m)}))
 const places=d.places.filter(p=>[...calls,...events].some(x=>x.place===p.id))
 const visible=new Set(events.flatMap(participants))
 return {me,calls,events,places,members:d.members.filter(m=>mine(m.id)||visible.has(m.id)).map(m=>mine(m.id)?m:{id:m.id,name:m.name})}
}
export function apply(d,u,b){
 const {action,id}=b, c=get(d.calls,id),e=get(d.events,id)
 const mine=i=>get(d.members,i)?.family===u.id
 const active=i=>get(d.members,i)?.status==='在籍'
 if(action==='answer'){
  check(c&&!c.event&&!c.cancelled&&c.deadline>=today(),'回答は締め切られました')
  for(const [i,a] of Object.entries(b.answers)){
   check(mine(i)&&c.players.includes(i),'対象外の選手です',403)
   const ans={}
   for(const s of c.slots){
    check(['○','△','×'].includes(a[s.date]),'全日程に回答してください')
    ans[s.date]=a[s.date]
   }
   c.answers[i]=ans
  }
  return
 }
 if(action==='extraReply'){
  check(e&&!e.cancelled&&e.date>=today()&&e.extra.includes(b.player)&&mine(b.player)&&!e.replies[b.player],'回答できません',403)
  check(['参加','不参加'].includes(b.value))
  e.replies[b.player]=b.value
  return
 }
 check(u.admin&&b.adminMode===true,'管理者専用です',403)
 if(action==='roster'){
  check(!d.rosterLoaded&&Array.isArray(b.names)&&b.names.length===19,'初期名簿を確認してください')
  const initial=seed(true)
  const names=b.names.map(n=>str(n,24))
  for(const [j,m] of initial.members.entries()){
   const current=get(d.members,m.id)
   check(current?.family===m.family&&current.name===m.name&&(get(d.families,m.family)?.name===m.family||m.family==='FAMILY1'&&get(d.families,m.family)?.name===names[0]+'FAMILY'),'登録済みの選手・家族は上書きできません')
  }
  check(!get(d.events,'cup')&&!initial.calls.some(c=>get(d.calls,c.id))&&get(d.places,'second'),'既存の大会と重複しています')
  initial.members.forEach((m,j)=>{
   get(d.members,m.id).name=names[j]
   if(j!==1)get(d.families,m.family).name=names[j]+'FAMILY'
  })
  d.calls.push(...initial.calls)
  d.events.push(...initial.events)
  ensureUnique(d.families)
  d.rosterLoaded=true
  return
 }
 function ensureUnique(families){
  const names=families.map(f=>f.name.normalize('NFKC').trim().toUpperCase().replace(/FAMILY$/,'').trim())
  check(new Set(names).size===names.length,'同じ家族名が登録されています')
 }
 function put(list,row){
  const prev=get(list,id)
  check(!id||prev)
  if(prev)Object.assign(prev,row)
  else list.push({id:uid(),...row})
 }
 if(action==='member'){
  check(['在籍','退団','卒団'].includes(b.status))
  check((!b.birth&&get(d.members,id))||(typeof b.birth==='string'&&date(b.birth+'-01')&&b.birth<=today().slice(0,7)),'生年月を確認してください')
  check(get(d.families,b.family))
  return put(d.members,{name:str(b.name),birth:b.birth||'',status:b.status,family:b.family})
 }
 if(action==='rename'){
  const family=get(d.families,id)
  check(family)
  family.name=str(b.name,32)
  ensureUnique(d.families)
  return
 }
 if(action==='family'){
  const code=str(b.code,32).toUpperCase()
  check(/^[A-Z0-9_-]+$/.test(code)&&!get(d.families,code),'別の家族IDを指定してください')
  d.families.push({id:code,name:str(b.name,32),admin:b.manager===true})
  ensureUnique(d.families)
  return
 }
 if(action==='place'){
  const address=str(b.address,250),old=get(d.places,id)
  const same=old?.address===address
  const {lat=null,lng=null}=same?old:d.places.find(x=>x.address===address&&x.lat)||{}
  const ref=old&&!same?{official:'',source:'',info:''}:{}
  return put(d.places,{name:str(b.name),address,lat,lng,...ref,hideAerial:b.hideAerial===true,images:media(b.images)})
 }
 if(action==='template'){
  const kind=b.kind||'notice'
  check(['notice','opponent','uniform'].includes(kind))
  check(!id||(get(d.templates,id)?.kind||'notice')===kind)
  return put(d.templates,{kind,name:str(b.name),one:str(b.one??'',2000,true),two:str(b.two??'',2000,true)})
 }
 if(action==='call'){
  check(!id||c&&!c.event&&!c.cancelled)
  check(get(d.places,b.place)&&date(b.deadline),'会場と回答期限を指定してください')
  const players=unique(b.players)
  check(players.length&&players.every(i=>active(i)||c?.players.includes(i)),'選手を選んでください')
  check(Number.isInteger(b.need)&&b.need>0&&b.need<=999)
  check(b.slots.length&&b.slots.every(range)&&unique(b.slots.map(s=>s.date)).length===b.slots.length,'候補日は重複なく、開始・終了を正しく指定してください')
  const slots=b.slots.map(({date,start,end})=>({date,start,end})).sort((a,b)=>a.date.localeCompare(b.date))
  check(b.deadline<=slots[0].date,'回答期限は最初の候補日までに設定してください')
  const answers={}
  if(c&&c.place===b.place)for(const i of players)for(const s of slots){
   if(c.answers[i]?.[s.date]&&c.slots.some(t=>t.date===s.date&&t.start===s.start&&t.end===s.end)){
    answers[i]??={};answers[i][s.date]=c.answers[i][s.date]
   }
  }
  return put(d.calls,{name:str(b.name),place:b.place,deadline:b.deadline,need:b.need,players,slots,answers})
 }
 if(action==='stop'){
  check(c&&!c.event);c.cancelled=true;return
 }
 if(action==='event'){
  const call=get(d.calls,b.call)
  check(call&&!call.cancelled&&(id?e&&!e.cancelled&&call.event===id:!call.event),'すでに設定済みです')
  const selected=call.slots.find(s=>s.date===b.chosen)
  check(selected&&((e?.squads&&b.date===e.date&&!b.start&&!b.end&&!b.meet)||(range(b)&&time(b.meet)&&b.meet<=b.start)),'日時と集合時間を確認してください')
  check(e||b.date===selected.date,'候補日から選択してください')
  const players=e?e.players:call.players.filter(i=>call.answers[i]?.[b.chosen]==='○')
  if(e?.invitees&&b.attended){
   check(b.attended.every(i=>e.invitees.includes(i)))
   check(e.players.every(i=>b.attended.includes(i)||(!e.squads&&!e.matches.some(m=>m.score?.[i]))),'記録のある選手は外せません')
   players.splice(0,players.length,...unique(b.attended))
  }
  const matches=b.matches.map(m=>{
   const old=e&&get(e.matches,m.id)
   check(!m.id||old)
   check((old?.stage&&!m.start)||(time(m.start)&&((!b.start&&!b.end)||(m.start>=b.start&&m.start<=b.end))),'各試合はイベント時間内に設定してください')
   const opponent=str(m.opponent)
   check(!old?.score||old.opponent===opponent,'得点確定後の対戦相手は変更できません')
   return {...old,id:old?.id||uid(),opponent,start:m.start,history:old?.history||[],score:old?.score||null}
  }).sort((a,b)=>a.start.localeCompare(b.start))
  check(unique(matches.map(m=>m.id)).length===matches.length)
  check(!e||e.matches.every(m=>!m.score||(get(matches,m.id)&&e.date===b.date)),'得点確定後の日付変更・試合削除はできません')
  const row={name:call.name,call:call.id,chosen:e?.chosen||b.chosen,place:call.place,players,date:b.date,start:b.start,end:b.end,meet:b.meet,
   comment:str(b.comment,1500,true),uniform:str(b.uniform??e?.uniform??'',2000,true),one:str(b.one,2000,true),two:str(b.two,2000,true),matches,images:media(b.images)}
  if(e)Object.assign(e,row)
  else {call.event=uid();d.events.push({...row,id:call.event,extra:[],replies:{},cancelled:false})}
  return
 }
 check(e&&!e.cancelled,'対象イベントがありません')
 if(action==='cancel'){e.cancelled=true;e.comment=str(b.comment,1500,true);return}
 if(action==='invite'){
  check(e.date>=today()&&b.players.length&&b.players.every(i=>active(i)&&![...e.players,...e.extra].includes(i)))
  e.extra.push(...unique(b.players));return
 }
 check(action==='score'&&e.date<=today(),'当日以降に登録できます')
 const m=get(e.matches,b.match)
 check(m)
 const score={}
 for(const i of [...participants(e),'own','against']){
  const n=b.score[i]
  check(Number.isInteger(n)&&n>=0&&n<=99,'得点は0〜99の整数で入力してください')
  score[i]=n
 }
 m.history.push({at:new Date().toISOString(),by:u.name,account:u.id,before:m.score||null,after:score,
   event:e.name,opponent:m.opponent,names:Object.fromEntries(participants(e).map(i=>[i,get(d.members,i).name]))})
 m.score=score
}
export function ranking(d,y){
 const scores=new Map()
 for(const e of d.events)if(!e.cancelled&&fy(e.date)===y)for(const m of e.matches)if(m.score)
  for(const i of participants(e))scores.set(i,(scores.get(i)||0)+(m.score[i]||0))
 return [...scores].sort((a,b)=>b[1]-a[1])
}
