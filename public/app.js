import {apply,seed,project,today,uid,get,grade,age,count,pending,participants,total,fy,ranking} from './core.js'
const offline=false
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const root=$('#app'),modal=$('dialog'),out=$('output')
const h=s=>String(s??'').replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';')
const map=(a,f)=>a.map(f).join('')
const btn=(action,label,cls='')=>`<button type="button" data-action="${h(action)}" class="${cls}">${label}</button>`
const line=(a,b='')=>`<div class="line">${a}${b}</div>`
const small=s=>'<small>'+s+'</small>'
const empty=s=>'<div class="empty">'+s+'</div>'
const box=s=>'<section>'+s+'</section>'
const label=(s,v)=>'<label>'+s+v+'</label>'
const input=(n,s,v='',type='text',attrs='required')=>label(s,`<input type="${type}" name="${n}" value="${h(v)}" ${attrs}>`)
const area=(n,s,v='')=>label(s,`<textarea name="${n}" rows="3" maxlength="1500">${h(v)}</textarea>`)
const select=(n,s,list,v,first='選択してください')=>label(s,`<select name="${n}">${first?'<option value="">'+first+'</option>':''}${map(list,x=>`<option value="${h(x.id)}" ${v===x.id?'selected':''}>${h(x.name)}</option>`)}</select>`)
const checkBox=(n,value,s,on=false)=>`<label class="check"><input type="checkbox" name="${n}" value="${h(value)}" ${on?'checked':''}>${s}</label>`
const pair=(...a)=>'<div class="pair">'+a.join('')+'</div>'
const dt=s=>Number(s.slice(5,7))+'/'+Number(s.slice(8,10))+'（'+'日月火水木金土'[new Date(s+'T00:00:00').getDay()]+'）'
const rest=s=>Math.round((Date.parse(s)-Date.parse(today()))/86400000)
const due=s=>rest(s)<0?'期限超過 '+(-rest(s))+'日':rest(s)===0?'本日締切':'期限まであと'+rest(s)+'日'
const paths={
 call:'M3 9h4l13-5v16L7 15H3ZM7 15l2 6h4l-2-4M8 9v6',
 member:'M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 7 0 0 1 14 0m3-13v8m-4-4h8',
 place:'M12 22Q4 14 4 10a8 8 0 0 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 template:'M5 3h10l4 4v14H5ZM9 9h3m-3 4h6m-6 4h5',
 list:'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
 rank:'M7 4h10v6a5 5 0 0 1-10 0ZM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v5m-4 1h8',
 refresh:'M20 10a8 8 0 1 0-1 7m1-13v6h-6'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const logo='<img class="logo" src="icon.png" alt="ボンバーズ">'
let d,admin=false,mode=null,rev,chosen='',timer,busy=false,attachments=[]
let demo=offline,db,account,cache={},passwords={}
const storage={
 get(k){try{return localStorage.getItem('bbs13.'+k)}catch{return null}},
 put(k,v){try{localStorage.setItem('bbs13.'+k,v)}catch{}}
}
function toast(s){
 ;(modal.open?modal:document.body).append(out)
 out.textContent=s;clearTimeout(timer);timer=setTimeout(()=>out.textContent='',4000)
}
async function task(f){
 if(busy)return
 busy=true;document.body.classList.add('busy')
 try{await f()}catch(err){toast(err.message)}
 finally{busy=false;document.body.classList.remove('busy')}
}
async function api(path,body={}){
 const blob=body instanceof Blob
 const r=await fetch('/api/'+path,{method:'POST',headers:blob?{}:{'Content-Type':'application/json'},body:blob?body:JSON.stringify({...body,adminMode:admin,rev})})
 const x=await r.json()
 if(!r.ok){
  if(r.status===401){d=null;admin=false;modal.close();render()}
  if(r.status===409){modal.close();await read();render()}
  throw Error(x.error||'通信できませんでした')
 }
 return x
}
function sample(){
 const u=get(db.families,account)
 d=project(db,u,admin)
 d.rank=ranking(db,fy(today()))
 d.weather=Object.fromEntries(d.events.map(e=>[e.id,{code:1,hi:14,lo:5}]))
}
async function read(){
 if(demo)sample()
 else {const r=await api('read');rev=r.rev;d=r.team}
}
function reset(){
 chosen='';modal.close();window.scrollTo(0,0)
}
async function enter(id,pass,test){
 reset();demo=test;account=id.trim().toUpperCase()
 if(demo){
  db??=seed(true)
  if(!get(db.families,account)||pass!==(passwords[account]||'A'))throw Error('家族IDまたはパスワードを確認してください')
  admin=false;sample()
  if(offline)storage.put('demo',account)
 }else{
  admin=false;const r=await api('login',{family:account,pass});d=r.team;rev=r.rev
 }
 mode=d.me.admin?'choose':'family'
 admin=false;render()
}
async function switchMode(on){
 reset();admin=on;mode=on?'admin':'family'
 storage.put('mode',mode)
 await read();render()
}
async function save(body){
 let issued
 if(demo){
  const next=structuredClone(db)
  apply(next,get(next.families,account),{...body,adminMode:admin})
  db=next
  if(body.action==='family')passwords[body.code.toUpperCase()]=issued='A'
  sample()
 }else{
  const r=await api('update',body)
  const old=d.weather
  d=r.team;rev=r.rev;issued=r.issued;d.weather=old
  if(['event','place'].includes(body.action))await read().catch(()=>{})
 }
 modal.close();chosen='';render()
 if(issued)show('家族の初回パスワード','<p>この画面でのみ表示します。個別に渡してください。</p><input readonly value="'+h(issued)+'">')
 else toast('保存しました')
}
function login(){
 return `<main class="login">${logo}<h1>ボンバーズアプリ</h1><p>${offline?'体験版 ・ 変更は再読込でリセット':'チーム専用ログイン'}</p>
 <form id="login">${input('family','家族ID','FAMILY1','text','autocomplete="username" required')}${input('pass','パスワード',offline?'A':'','password','autocomplete="current-password" required')}
 ${btn('login','ログイン','red wide')}</form>
 ${offline?'<div class="pair">'+btn('quickAdmin','管理者で試す')+btn('quickFamily','利用者で試す')+'</div>':''}
 ${offline?'<p>FAMILY1・FAMILY3 は管理者兼用<br>FAMILY2 は利用者専用　パスワードは A</p>':btn('demo','体験版で試す','wide')}</main>`
}
const person=i=>h(get(d.members,i)?.name||'未登録')
const place=i=>h(get(d.places,i)?.name||'未設定')
const roster=a=>map(a,i=>'<span class="chip">'+person(i)+'</span>')||'なし'
const todo=c=>c.players.filter(i=>pending(c,i))
const openCalls=()=>d.calls.filter(c=>!c.event&&!c.cancelled)
const extras=e=>e.extra.filter(i=>!e.replies[i])
const missing=e=>!e.cancelled&&e.date<=today()?e.matches.filter(m=>!m.score):[]
const weather=e=>{
 const w=d.weather?.[e.id]
 if(!w)return e.date>today(15)?'予報前':'—'
 return (w.code<=1?'☀️':w.code<=3?'☁️':w.code<=48?'🌫️':w.code>=95?'⛈️':w.code>=71&&w.code<=77||w.code>=85?'❄️':'☔')+' '+w.hi+'°'
}
const result=m=>m.score?total(m.score)+' − '+m.score.against:'未登録'
function alerts(){
 const rows=[]
 for(const c of openCalls()){
  const ids=todo(c)
  if(ids.length)rows.push(btn('focus:c:'+c.id,`<b>${due(c.deadline)}</b><span>${h(c.name)}</span><strong>${admin?ids.length+'名':ids.map(person).join('・')} 未回答</strong>`,rest(c.deadline)<0?'alert late':'alert'))
  if(admin&&rest(c.deadline)<0)rows.push(btn('focus:c:'+c.id,'<b>イベント未設定</b><span>'+h(c.name)+'</span> ›','alert late'))
 }
 for(const e of d.events){
  if(!e.cancelled&&extras(e).length&&e.date>=today())rows.push(btn('focus:e:'+e.id,'<b>追加招集</b><span>'+h(e.name)+'</span>'+extras(e).length+'名 未回答','alert'))
  if(admin&&missing(e).length)rows.push(btn('focus:e:'+e.id,'<b>得点未設定</b><span>'+h(e.name)+'</span>'+missing(e).length+'試合 ›','alert'))
 }
 return rows.length?'<aside>'+rows.join('')+'</aside>':empty('✓　現在、要対応の項目はありません')
}
function actions(){
 if(!chosen)return ''
 const [kind,id]=chosen.split(':')
 let buttons=btn('clear','×')+btn('detail:'+chosen,'詳細','dark')
 if(kind==='c'){
  const c=get(d.calls,id)
  if(!c.event&&!c.cancelled)buttons+=admin?btn('call:'+id,'招集編集')+btn('event:'+id,'イベント設定','red'):c.deadline>=today()?btn('answer:'+id,'招集回答','red'):''
 }else{
  const e=get(d.events,id)
  if(!e.cancelled){
   if(admin)buttons+=btn('event:'+e.call+':'+id,'試合設定')+(e.date>=today()?btn('invite:'+id,'追加招集'):'')+(e.date<=today()&&e.matches.length?btn('score:'+id,'得点登録','red'):'')
   else if(extras(e).length&&e.date>=today())buttons+=btn('reply:'+id,'追加回答','red')
  }
 }
 return '<div class="actions">'+buttons+'</div>'
}
function header(){
 return `<header><div class="bar">${logo}<b>${demo?'体験版':'ボンバーズ'}</b>${btn('profile',h(d.me.name)+' ▾','profile')}
 ${d.me.admin?btn(admin?'user':'admin',admin?'利用者へ':'管理者へ'):''}${btn('refresh',icon('refresh')+'<span class="sr">更新</span>')}</div>
 ${admin?`<div class="menu">${map([['call','招集'],['member','選手'],['place','場所'],['template','テンプレ'],['list','選手一覧'],['rank','得点ランキング']],([a,s])=>btn(a,icon(a)+s))}</div>`:''}
 ${actions()}</header>`
}
function callTable(list){
 return box(map(list,c=>{
  const n=todo(c).length
  const state=c.cancelled?'取消':c.event?'確定済み':rest(c.deadline)<0?'期限超過':due(c.deadline)
  return `<div class="row ${chosen==='c:'+c.id?'selected':''}" id="r${c.id}">${btn('pick:c:'+c.id,
   '<span><b>'+h(c.name)+'</b>'+small(place(c.place)+' ・ '+c.slots.length+'候補')+'</span><span>'+dt(c.deadline)+small(state)+'</span>','callrow')}
   ${admin?btn('pick:c:'+c.id,(c.players.length-n)+'/'+c.players.length+small('回答'),'number'):rest(c.deadline)>=0?btn('answer:'+c.id,n?'回答':'変更',n?'red':''):'締切済'}</div>`
 }))
}
function eventTable(list){
 return box(map(list,e=>`<div class="row ${chosen==='e:'+e.id?'selected':''}" id="r${e.id}">
  ${btn('pick:e:'+e.id,`<span>${dt(e.date)}${small('集合 '+e.meet)}</span><span><b>${h(e.name)}</b>${small(place(e.place)+' ・ '+e.start+'〜'+e.end)}</span>
  <span>${e.cancelled?'取消':e.date>=today()?weather(e):e.matches.length+'試合'}${small(e.cancelled?'':participants(e).length+'名')}</span>
  ${e.matches.length?'<span class="results">'+map(e.matches,m=>'<em>'+h(m.opponent)+(m.score?' '+result(m):' '+m.start)+'</em>')+'</span>':''}`,'eventrow')}
  </div>`)||empty('該当するイベントはありません'))
}
function render(){
 if(!d){root.innerHTML=login();return}
 if(mode==='choose'){root.innerHTML=`<main class="login">${logo}<h1>${h(d.me.name)}</h1><p>利用する画面を選んでください</p>${btn('admin','管理者','wide red')}${btn('user','利用者','wide')}${btn('logout','ログアウト','wide')}</main>`;return}
 const list=openCalls().sort((a,b)=>a.deadline.localeCompare(b.deadline))
 const events=[...d.events].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
 const past=events.filter(e=>e.date<today()).reverse()
 const closed=d.calls.filter(c=>c.event||c.cancelled)
 root.innerHTML=header()+'<main>'+alerts()+
  '<h2>'+(admin?'招集一覧':'招集・回答')+'<i>'+list.length+'</i></h2>'+(list.length?callTable(list):empty('募集中の招集はありません'))+
  (admin&&closed.length?'<details><summary>確定・取消済みの招集　'+closed.length+'</summary>'+callTable(closed)+'</details>':'')+
  '<h2>今後のイベント</h2>'+eventTable(events.filter(e=>e.date>=today()))+
  '<h2>過去のイベント</h2>'+eventTable(past)+
  (!admin?btn('rank','年度得点ランキング','wide'):'')+
  '<footer>'+(demo?'体験版 ・ 天気はサンプル':'天気予報提供　<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>')+'　v13</footer></main>'
}
function show(title,body,back=''){
 modal.innerHTML='<div class="modalhead">'+(back?btn(back,'‹ 戻る'):'')+'<h2>'+title+'</h2>'+btn('close','閉じる')+'</div><article>'+body+'</article>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
const form=(action,id,body,submit='保存する')=>`<form id="edit" data-kind="${action}" data-id="${id||''}">${body}<div class="submit">${btn('saveForm',submit,'red wide')}</div></form>`
const address=p=>`<a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}">${h(p.address)} ↗</a>`
const src=i=>cache[i]||'/api/image/'+i
const pictures=ids=>map(ids,i=>`<img class="photo" src="${src(i)}" alt="添付資料" loading="lazy">`)
const note=s=>s?'<p class="note">'+h(s)+'</p>':''
const candidates=c=>c.slots.map(s=>({...s,n:count(c,s.date)}))
function option(s,c){
 const n=count(c,s.date)
 return `<b>${dt(s.date)} ${s.start}〜${s.end}</b> <strong class="${n>=c.need?'ok':'warn'}">${n}名 OK　${n>=c.need?'必要人数達成':'あと'+(c.need-n)+'名'}</strong>`
}
function callDetail(c){
 const slots=candidates(c),max=Math.max(...slots.map(s=>s.n))
 let body='<h2>'+h(c.name)+'</h2>'+place(c.place)+' ・ 必要 '+c.need+'名'+note('回答期限 '+c.deadline+'　'+due(c.deadline))
 if(admin){
  body+=map(slots,s=>box((s.n===max?'<div class="top">第一候補</div>':'')+option(s,c)+
   map(['○','△','×','未回答'],a=>'<div class="response"><b>'+a+'</b>'+roster(c.players.filter(i=>(c.answers[i]?.[s.date]||'未回答')===a))+'</div>')))
  if(todo(c).length)body+=btn('copy:'+c.id,'未回答者の名前をコピー','wide')
  if(!c.event&&!c.cancelled)body+=btn('event:'+c.id,'イベント設定','red wide')+btn('stop:'+c.id,'招集を取り消す','wide')
 }else{
  const can=c.deadline>=today()
  body+=small('○ 参加可能　△ 未定　× 不参加')
  body+=map(c.players,i=>'<h2>'+person(i)+'</h2>'+map(slots,s=>box(option(s,c)+
    (can?'<div class="radios">'+map(['○','△','×'],a=>`<label><input type="radio" required name="${i}_${s.date}" value="${a}" ${c.answers[i]?.[s.date]===a?'checked':''}><span>${a}</span></label>`)+'</div>':note(c.answers[i]?.[s.date]||'未回答')))))
  if(can)body=form('answer',c.id,body,'回答を保存')
  else body+=empty('受付終了 ・ 変更はLINEでご連絡ください')
 }
 show(admin?'招集詳細':'招集回答',body)
}
function eventDetail(e){
 const p=get(d.places,e.place)
 show('イベント詳細',`<div class="summary"><small>${e.cancelled?'取消済み':e.date.slice(0,4)+'年 '+dt(e.date)+'　'+weather(e)}</small><h1>${h(e.name)}</h1>
 ${pair('集合 <b>'+e.meet+'</b>','試合 <b>'+e.start+'〜'+e.end+'</b>')}</div>
 ${note(e.comment)}${btn('venue:'+p.id+':'+e.id,icon('place')+h(p.name)+' ›','link')}${address(p)}
 <h2>試合スケジュール</h2>${box(map(e.matches,m=>line(m.start+'　'+h(m.opponent),'<b>'+(m.score?result(m):'—')+'</b>'))||empty('対戦表は後日掲載します'))}
 <h2>参加メンバー　${participants(e).length}名</h2>${roster(participants(e))}
 ${admin&&e.extra.length?'<h2>追加招集</h2>'+map(e.extra,i=>line(person(i),e.replies[i]||'未回答')):''}
 ${e.one||e.two?'<h2>注意事項</h2>'+note(e.one)+note(e.two):''}${pictures(e.images)}
 ${p.images.length?'<h2>会場案内</h2>'+pictures(p.images):''}`)
}
const active=()=>d.members.filter(m=>m.status==='在籍')
const gradeText=m=>m.birth?grade(m.birth)+'年':'学年未設定'
const players=(list,ids)=>'<div class="players">'+map(list,m=>checkBox('players',m.id,person(m.id)+' '+small(gradeText(m)),ids.includes(m.id)))+'</div>'
function slot(s={}){
 return '<fieldset>'+line(input('date','候補日',s.date||'','date'),btn('drop','外す'))+pair(input('start','開始',s.start||'09:00','time'),input('end','終了',s.end||'15:00','time'))+'</fieldset>'
}
function callEdit(id){
 const c=get(d.calls,id)||{},list=d.members.filter(m=>m.status==='在籍'||c.players?.includes(m.id))
 if(!d.places.length)return show('招集設定',btn('place','最初に場所を登録してください','wide'))
 show('招集設定',form('call',id,input('name','招集名',c.name)+select('place','場所',d.places,c.place)+
 pair(input('deadline','回答期限',c.deadline||today(),'date'),input('need','必要人数',c.need||8,'number','required min="1" max="999"'))+
 '<div id="slots">'+map(c.slots||[{}],slot)+'</div>'+btn('addDate','＋ 候補日を追加','wide')+
 '<h2>招集メンバー</h2><div class="grades">'+map([1,2,3,4,5,6],n=>btn('grade:'+n,n+'年'))+'</div>'+small('学年で選択・解除した後、個別に調整できます。')+
 players(list,c.players||[])+(id?note('会場変更で全回答、日時変更で該当日の回答がリセットされます。'):'')))
}
function photoInput(x){
 attachments=[...(x.images||[])]
 return label('画像資料（5枚まで）','<input type="file" accept="image/*" multiple id="files">')+'<div id="previews"></div>'
}
function previews(){
 $('#previews').innerHTML=map(attachments,(i,k)=>btn('detach:'+k,'<img src="'+src(i)+'" alt="添付">外す'))
}
function match(m={}){
 return '<fieldset class="match" data-key="'+(m.id||'')+'">'+line(input('kick','開始',m.start||$('#edit [name=start]')?.value||'09:00','time'),input('opponent','対戦相手',m.opponent,'text','required list="opponents"'),m.score?'確定済':btn('drop','×'))+'</fieldset>'
}
function eventEdit(cid,id){
 const c=get(d.calls,cid),e=get(d.events,id)||{}
 const slots=candidates(c),max=Math.max(...slots.map(s=>s.n))
 const s=slots.find(x=>x.date===e.chosen)||slots.find(x=>x.n===max)
 const opp=[...new Set(d.events.flatMap(x=>x.matches.map(m=>m.opponent)))]
 const options=map(slots,x=>`<label class="choice ${x.n===max?'best':''}"><input type="radio" name="chosen" value="${x.date}" ${s.date===x.date?'checked':''}><span>${x.n===max?'<small>第一候補</small>':''}${option(x,c)}</span></label>`)
 show(id?'試合設定':'イベント設定',form('event',id,
  '<h2>'+h(c.name)+'</h2>'+place(c.place)+'<input type="hidden" name="call" value="'+cid+'">'+
  (id?input('date','開催日',e.date,'date')+input('chosen','',e.chosen,'hidden'):options)+
  '<div id="automatic"></div>'+input('meet','集合時間',e.meet||before(s.start),'time')+
  pair(input('start','試合開始',e.start||s.start,'time'),input('end','試合終了',e.end||s.end,'time'))+
  area('comment','変更連絡・コメント',e.comment)+
  '<h2>試合</h2><datalist id="opponents">'+map(opp,v=>'<option value="'+h(v)+'"></option>')+'</datalist>'+
  '<div id="matches">'+map(e.matches||[],match)+'</div>'+btn('addMatch','＋ 試合を追加','wide')+small('対戦表が未定なら、後から追加できます。')+
  select('template','試合注意テンプレ',d.templates,'','直接入力')+area('one','注意事項 1',e.one)+area('two','注意事項 2',e.two)+photoInput(e),id?'変更を保存':'イベントを確定')+
  (id?btn('cancel:'+id,'イベントを取り消す','wide danger'):''))
 previews()
 $('#automatic').innerHTML=roster(id?participants(e):c.players.filter(i=>c.answers[i]?.[s.date]==='○'))
}
function before(t){
 const n=Math.max(0,Number(t.slice(0,2))*60+Number(t.slice(3))-30)
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
function directory(type,id){
 const data=type==='place'?d.places:d.templates,x=get(data,id)||{}
 const fields=type==='place'?input('name','場所名',x.name)+input('address','住所',x.address)+
 pair(input('lat','緯度',x.lat,'number','step="any" required'),input('lng','経度',x.lng,'number','step="any" required'))+
 btn('here','現在地の座標を使う')+small('会場にいるときだけ使用。天気予報に使います。')+photoInput(x):
 input('name','タイトル',x.name)+area('one','注意事項 1',x.one)+area('two','注意事項 2',x.two)
 show(type==='place'?'場所の登録':'試合注意テンプレ',form(type,id,fields)+
 '<h2>登録済み</h2>'+map(data,x=>btn(type+':'+x.id,h(x.name)+' ›','wide'))+(id?btn(type,'＋ 新規登録','wide'):''))
 if(type==='place')previews()
}
function memberEdit(id){
 const m=get(d.members,id)||{}
 show('選手登録',form('member',id,input('name','ニックネーム',m.name)+input('birth','生年月',m.birth,'month',id?'':'required')+
 select('family','家族（兄弟は同じ家族を選択）',d.families.map(x=>({id:x.id,name:x.name+' / '+x.id})),m.family)+
 btn('family','家族グループの作成・名字の変更','wide')+select('status','在籍区分',['在籍','退団','卒団'].map(id=>({id,name:id})),m.status||'在籍','')))
}
const scoreName=i=>i==='own'?'相手オウンゴール':i==='against'?'対戦相手':person(i)
const scoreLine=s=>map(Object.entries(s).filter(([,n])=>n),([i,n])=>scoreName(i)+' '+n+'点　')||'0 − 0'
function scoreEdit(id,mid){
 const e=get(d.events,id),m=get(e.matches,mid)
 if(!m)return show('得点登録','<h2>'+h(e.name)+'</h2>'+map(e.matches,x=>btn('score:'+id+':'+x.id,x.start+'　'+h(x.opponent)+'　'+result(x),'wide')))
 const ids=[...participants(e),'own','against']
 show('得点登録',form('score',id,'<h2>'+h(e.name)+'</h2>'+input('match','',mid,'hidden')+
  '<div class="summary">ボンバーズ　<b id="sum"></b>　'+h(m.opponent)+'</div>'+
  map(ids,i=>`<div class="counter"><b>${scoreName(i)}</b>${btn('minus','−')}<input type="number" name="${i}" value="${m.score?.[i]||0}" min="0" max="99" inputmode="numeric" required>${btn('plus','＋')}</div>`),'得点確定')+
  '<h2>変更履歴</h2>'+map([...m.history].reverse(),x=>box(h(x.by)+' ・ '+new Date(x.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+note((x.before?scoreLine(x.before):'未登録')+' → '+scoreLine(x.after)))),'score:'+id)
 sum()
}
function sum(){
 const s=Object.fromEntries(all('.counter input').map(x=>[x.name,+x.value]))
 $('#sum').textContent=total(s)+' − '+s.against
}
async function compress(file){
  if(file.size>25000000)throw Error('25MB以下の画像を選んでください')
  const bmp=await createImageBitmap(file).catch(()=>{throw Error('画像を開けません。JPEGまたはPNGを選んでください')})
  try{
    const canvas=document.createElement('canvas')
    for(let side=1800;side>=600;side-=200){
      const ratio=Math.min(1,side/Math.max(bmp.width,bmp.height))
      canvas.width=Math.round(bmp.width*ratio);canvas.height=Math.round(bmp.height*ratio)
      const c=canvas.getContext('2d')
      c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.drawImage(bmp,0,0,canvas.width,canvas.height)
      const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.84))
      if(blob&&blob.size<=450000)return blob
    }
    throw Error('圧縮できません。別の画像をお試しください')
  }finally{bmp.close()}
}
function ask(message){
 return new Promise(resolve=>{
  const pop=document.createElement('dialog')
  pop.className='ask'
  pop.innerHTML='<article><p>'+h(message)+'</p><div class="pair"><button type="button">戻る</button><button type="button" class="red">確定</button></div></article>'
  document.body.append(pop)
  pop.querySelectorAll('button').forEach((el,i)=>el.onclick=()=>pop.close(i?'yes':'no'))
  pop.onclose=()=>{pop.remove();resolve(pop.returnValue==='yes')}
  pop.showModal()
 })
}
async function click(action,el){
 const [a,i,v]=action.split(':')
 const c=get(d?.calls||[],i),e=get(d?.events||[],i)
 switch(a){
  case 'login':return processForm($('#login'))
  case 'saveForm':return processForm($('#edit'))
  case 'quickAdmin':case 'quickFamily':
   if(!offline)return
   await enter('FAMILY1','A',true)
   return switchMode(a==='quickAdmin')
  case 'demo':return enter('FAMILY1','A',true)
  case 'admin':return switchMode(true)
  case 'user':return switchMode(false)
  case 'profile':return show(h(d.me.name),note(d.me.id+' ・ '+(admin?'管理者':'利用者'))+btn('logout','ログアウト','wide'))
  case 'logout':
   Object.values(cache).forEach(x=>URL.revokeObjectURL(x));cache={}
   if(!demo)await api('logout')
   storage.put('demo','');storage.put('mode','');reset();d=null;admin=false;render();return
  case 'refresh':await read();chosen='';render();return toast('更新しました')
  case 'clear':chosen='';return render()
  case 'pick':case 'focus':{
   const open=$('details')?.open
   chosen=i+':'+v;render()
   if(open&&$('details'))$('details').open=true
   const row=$('#r'+v)
   if(row&&(a==='focus'||row.getBoundingClientRect().top<$('header').offsetHeight))row.scrollIntoView({block:'center'})
   return
  }
  case 'detail':return i==='c'?callDetail(get(d.calls,v)):eventDetail(get(d.events,v))
  case 'venue':{
   const p=get(d.places,i)
   return show('場所の詳細','<h2>'+h(p.name)+'</h2>'+address(p)+pictures(p.images),'detail:e:'+v)
  }
  case 'answer':return callDetail(c)
  case 'close':return modal.close()
  case 'call':return callEdit(i)
  case 'member':return memberEdit(i)
  case 'family':return show('家族グループ',form('family','',input('code','家族ID（半角英数字）')+input('name','名字・表示名')+checkBox('manager','1','管理権限を付与する'),'家族を作成')+'<h2>名字の変更</h2>'+map(d.families,x=>btn('rename:'+x.id,h(x.name)+' ・ '+h(x.id),'wide')))
  case 'rename':return show('名字の変更',form('rename',i,input('name','名字・表示名',get(d.families,i).name)))
  case 'place':case 'template':return directory(a,i)
  case 'here':
   return navigator.geolocation.getCurrentPosition(p=>{
    if($('#edit')?.dataset.kind==='place'){
     $('#edit [name=lat]').value=p.coords.latitude.toFixed(5)
     $('#edit [name=lng]').value=p.coords.longitude.toFixed(5)
    }
   },()=>toast('位置情報を取得できませんでした'))
  case 'list':return show('選手一覧',btn('member','＋ 選手登録','wide')+map(d.members,m=>btn('member:'+m.id,
   line(person(m.id),h(get(d.families,m.family)?.name)+'　'+(m.birth?age(m.birth)+'歳':'—')+'　'+gradeText(m)+'　'+m.status),'wide')))
  case 'rank':return show('年度得点ランキング','<h2>'+fy(today())+'年度</h2>'+small('4月から翌年3月まで ・ 自軍選手のみ')+
   (map(d.rank,([i,n],j)=>box(line((d.rank.findIndex(x=>x[1]===n)+1)+'位　'+person(i),'<b>'+n+' 点</b>')))||empty('得点記録なし')))
  case 'grade':{
   const boxes=all('[name=players]').filter(x=>grade(get(d.members,x.value).birth)===+i)
   if(!boxes.length)return toast('この学年の在籍選手はいません')
   const on=boxes.some(x=>!x.checked)
   boxes.forEach(x=>x.checked=on);return
  }
  case 'copy':{
   const names=todo(c).map(j=>get(d.members,j).name).join('、')
   try{await navigator.clipboard.writeText(names);toast('コピーしました')}catch{show('未回答者',area('names','長押ししてコピー',names),'detail:c:'+i)}
   return
  }
  case 'addDate':return $('#slots').insertAdjacentHTML('beforeend',slot())
  case 'addMatch':return $('#matches').insertAdjacentHTML('beforeend',match())
  case 'drop':return el.closest('fieldset').remove()
  case 'event':return eventEdit(i,v)
  case 'detach':attachments.splice(+i,1);return previews()
  case 'invite':{
   const list=active().filter(m=>![...e.players,...e.extra].includes(m.id))
   return show('追加招集',list.length?form('invite',i,note(e.name+'　'+dt(e.date))+players(list,[]),'追加招集を送る'):empty('追加できる在籍選手はいません'))
  }
  case 'reply':return show('追加招集',note(e.name+'　'+dt(e.date)+' '+e.start+'〜'+e.end)+
   map(extras(e),j=>box(line(person(j),btn('yes:'+i+':'+j,'参加','red')+btn('no:'+i+':'+j,'不参加')))))
  case 'yes':case 'no':
   if(await ask('回答を確定しますか？変更はLINEでご連絡ください'))return save({action:'extraReply',id:i,player:v,value:a==='yes'?'参加':'不参加'})
   return
  case 'cancel':case 'stop':
   if(await ask(a==='cancel'?'イベントを取り消し、集計・アラートから除外しますか？':'招集を取り消しますか？'))return save({action:a,id:i,comment:$('#edit [name=comment]')?.value||''})
   return
  case 'score':return scoreEdit(i,v)
  case 'plus':case 'minus':{
   const x=el.parentNode.querySelector('input')
   if(a==='plus')x.stepUp();else x.stepDown()
   return sum()
  }
 }
}
document.addEventListener('click',e=>{
 const x=e.target.closest('button[data-action]')
 if(x){e.preventDefault();return task(()=>click(x.dataset.action,x))}
})
document.addEventListener('input',e=>{if(e.target.closest('.counter'))sum()})
document.addEventListener('change',e=>{
 const x=e.target,f=x.form
 if(x.name==='template'){
  const t=get(d.templates,x.value)
  if(t){f.elements.one.value=t.one;f.elements.two.value=t.two}
 }
 if(x.name==='chosen'){
  const c=get(d.calls,f.elements.call.value),s=c.slots.find(s=>s.date===x.value)
  f.elements.start.value=s.start;f.elements.end.value=s.end;f.elements.meet.value=before(s.start)
  $('#automatic').innerHTML=roster(c.players.filter(i=>c.answers[i]?.[s.date]==='○'))
 }
 if(x.id==='files')task(async()=>{
  const list=[...x.files];x.value=''
  if(attachments.length+list.length>5)throw Error('画像は5枚までです')
  for(const file of list){
   const blob=await compress(file),id=demo?uid():(await api('upload',blob)).id
   cache[id]=URL.createObjectURL(blob);attachments.push(id);previews()
  }
 })
})
modal.oncancel=e=>{if(busy)e.preventDefault()}
document.addEventListener('submit',e=>{
 e.preventDefault()
 return task(()=>processForm(e.target))
})
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&e.target.form?.id==='login'){
  e.preventDefault()
  return task(()=>processForm(e.target.form))
 }
})
async function processForm(f){
  if(f.id==='login'){
   const id=f.elements.namedItem('family').value
   const pass=f.elements.namedItem('pass').value
   if(!id.trim()||!pass)throw Error('家族IDとパスワードを入力してください')
   return enter(id,pass,offline)
  }
  if(!f.reportValidity())return
  const fd=new FormData(f),fields=Object.fromEntries(fd)
  const {kind:action,id}=f.dataset,b={...fields,action,id}
  if(action==='call'||action==='invite')b.players=fd.getAll('players')
  if(action==='call'){
   b.need=Number(b.need)
   b.slots=fd.getAll('date').map((date,k)=>({date,start:fd.getAll('start')[k],end:fd.getAll('end')[k]}))
  }
  if(action==='family'){b.manager=fd.has('manager');b.code=b.code.trim().toUpperCase()}
  if(action==='answer'){
   b.answers={}
   const c=get(d.calls,id)
   for(const i of c.players)b.answers[i]=Object.fromEntries(c.slots.map(s=>[s.date,fields[i+'_'+s.date]]))
  }
  if(action==='event'||action==='place')b.images=attachments
  if(action==='event'){
   if(!id)b.date=b.chosen
   b.matches=all('.match').map((r,k)=>({id:r.dataset.key,start:fd.getAll('kick')[k],opponent:fd.getAll('opponent')[k]}))
   if(!id&&!await ask('選択日の○回答者で確定します。未回答者は追加招集できます。'))return
  }
  if(action==='score')b.score=Object.fromEntries(all('.counter input').map(x=>[x.name,+x.value]))
  await save(b)
}
async function boot(){
 if(offline){
  const last=storage.get('demo')
  if(!['FAMILY1','FAMILY2','FAMILY3'].includes(last))return render()
  account=last;db=seed(true);sample()
 }else{
  try{await read()}catch{return render()}
 }
 mode=d.me.admin?storage.get('mode')||'choose':'family'
 if(mode==='admin')return switchMode(true)
 render()
}
task(boot)
