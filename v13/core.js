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
 const d={families:[1,2,3].map(n=>({id:'FAMILY'+n,name:'FAMILY'+n,admin:n!==2})),
 members:['はると','かずき','おおとよ','ゆたか'].map((name,j)=>({id:'p'+j,name,family:'FAMILY'+[1,1,2,3][j],birth:sample?[(fy(today())-8)+'-09',(fy(today())-10)+'-01',(fy(today())-11)+'-05',(fy(today())-8)+'-08'][j]:'',status:'在籍'})),
 places:[],templates:[],calls:[],events:[]}
 if(!sample)return d
 d.places=[{id:'river',name:'多摩川グラウンド',address:'東京都大田区 多摩川緑地',lat:35.548,lng:139.703,images:[]},
 {id:'park',name:'萩中公園',address:'東京都大田区萩中3丁目26-46',lat:35.55,lng:139.737,images:[]}]
 d.templates=[{id:'t',name:'リーグ戦の持ち物',one:'水筒・すね当て・着替えを持参してください。',two:'集合場所はグラウンド入口です。'}]
 const players=d.members.map(m=>m.id)
 ;['大田区リーグ戦','冬の交流会','ジュニアカップ','多摩川交流戦','区民大会','地区リーグ'].forEach((name,j)=>{
  const n=[7,11,5,2,-1,-8][j],date=today(n)
  const slots=[0,1].map(k=>({date:today(n+k),start:'09:00',end:'14:00'}))
  const c={id:'c'+j,name,place:j%2?'park':'river',deadline:today([2,0,-1,-2,-4,-10][j]),need:3,players:[...players],answers:{},slots}
  for(const i of players)if(j>=3||i==='p2'||i==='p3')c.answers[i]={[date]:'○',[today(n+1)]:i==='p3'?'△':'○'}
  d.calls.push(c)
  if(j<3)return
  c.event='e'+j
  const e={id:c.event,call:c.id,chosen:date,name,place:c.place,date,start:'09:00',end:'14:00',meet:'08:15',players:[...players],extra:[],replies:{},images:[],one:d.templates[0].one,two:d.templates[0].two,comment:'',matches:[],cancelled:false}
  for(const [k,opponent] of ['蒲田FC','大森SC'].entries()){
   const m={id:uid(),start:k?'11:30':'09:00',opponent,history:[]}
   if(j===5||j===4&&!k){
    m.score={p0:1,p1:2,p2:0,p3:0,own:0,against:k?2:1}
    m.history.push({by:'FAMILY1',at:date+'T04:00:00Z',after:m.score,before:null})
   }
   e.matches.push(m)
  }
  d.events.push(e)
 })
 return d
}
export function project(d,u,admin){
 const me={id:u.id,name:u.name,admin:u.admin}
 if(admin&&u.admin)return {...d,me,families:d.families.map(({id,name,admin})=>({id,name,admin}))}
 const mine=i=>get(d.members,i)?.family===u.id
 const calls=d.calls.filter(c=>!c.event&&!c.cancelled&&c.players.some(mine)).map(c=>({...c,
   players:c.players.filter(mine),counts:Object.fromEntries(c.slots.map(s=>[s.date,count(c,s.date)])),
   answers:Object.fromEntries(Object.entries(c.answers).filter(([i])=>mine(i)))}))
 const events=d.events.filter(e=>[...e.players,...e.extra].some(mine)).map(e=>({...e,
   extra:e.extra.filter(i=>mine(i)||e.replies[i]==='参加'),
   replies:Object.fromEntries(Object.entries(e.replies).filter(([i,v])=>mine(i)||v==='参加')),
   matches:e.matches.map(({history,...m})=>m)}))
 const places=d.places.filter(p=>[...calls,...events].some(x=>x.place===p.id))
 const visible=new Set([...events.flatMap(participants),...ranking(d,fy(today())).map(([i])=>i)])
 return {me,calls,events,places,members:d.members.filter(m=>mine(m)||visible.has(m.id)).map(m=>mine(m)?m:{id:m.id,name:m.name})}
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
 check(u.admin&&b.adminMode,'管理者専用です',403)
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
  return
 }
 if(action==='family'){
  const code=str(b.code,32).toUpperCase()
  check(/^[A-Z0-9_-]+$/.test(code)&&!get(d.families,code),'別の家族IDを指定してください')
  d.families.push({id:code,name:str(b.name,32),admin:b.manager===true})
  return
 }
 if(action==='place'){
  const lat=Number(b.lat),lng=Number(b.lng)
  check(lat>=20&&lat<=46&&lng>=122&&lng<=154,'会場の緯度経度を確認してください')
  return put(d.places,{name:str(b.name),address:str(b.address,250),lat,lng,images:media(b.images)})
 }
 if(action==='template')return put(d.templates,{name:str(b.name),one:str(b.one,2000,true),two:str(b.two,2000,true)})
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
  check(selected&&range(b)&&time(b.meet)&&b.meet<=b.start,'日時と集合時間を確認してください')
  check(e||b.date===selected.date,'候補日から選択してください')
  const players=e?e.players:call.players.filter(i=>call.answers[i]?.[b.chosen]==='○')
  const matches=b.matches.map(m=>{
   const old=e&&get(e.matches,m.id)
   check(!m.id||old)
   check(time(m.start)&&m.start>=b.start&&m.start<=b.end,'各試合はイベント時間内に設定してください')
   const opponent=str(m.opponent)
   check(!old?.score||old.opponent===opponent,'得点確定後の対戦相手は変更できません')
   return {id:old?.id||uid(),opponent,start:m.start,history:old?.history||[],score:old?.score||null}
  }).sort((a,b)=>a.start.localeCompare(b.start))
  check(unique(matches.map(m=>m.id)).length===matches.length)
  check(!e||e.matches.every(m=>!m.score||(get(matches,m.id)&&e.date===b.date)),'得点確定後の日付変更・試合削除はできません')
  const row={name:call.name,call:call.id,chosen:e?.chosen||b.chosen,place:call.place,players,date:b.date,start:b.start,end:b.end,meet:b.meet,
   comment:str(b.comment,1500,true),one:str(b.one,2000,true),two:str(b.two,2000,true),matches,images:media(b.images)}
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
