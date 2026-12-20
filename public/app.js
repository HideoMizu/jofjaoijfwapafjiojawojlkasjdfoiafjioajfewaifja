import {apply,seed,project,today,uid,get,grade,age,count,pending,participants,total,fy,ranking} from './core.js?v=139'
const offline=false
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const root=$('#app'),modal=$('dialog'),out=$('output')
modal.addEventListener?.('close',()=>{if(!modal.open&&modal.querySelector('#copyText'))modal.innerHTML=''})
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
 if(admin)d.rank=ranking(db,fy(today())).filter(([,n])=>n>0)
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
  db??=trial()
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
 modal.close();chosen=body.action==='answer'?'c:'+body.id:'';render()
 if(issued){
  const family=body.action==='issue'?get(d.families,body.id):d.families.at(-1)
  const user=demo?family.id:family.name
  show('家族のパスワード',small('この画面でのみ表示します。該当のご家庭だけにお渡しください。')+
   '<textarea id="copyText" readonly rows="4" aria-label="ログイン情報">'+h('ユーザー名：'+user+'\nパスワード：'+issued)+'</textarea>'+btn('sendCopy','ユーザー名とパスワードをコピー','red wide'))
 }
 else toast('保存しました')
}
function login(){
 return `<main class="login">${btn('help','HELP','help')}${logo}<h1>ボンバーズアプリ</h1><p>${offline?'体験版 ・ 変更は再読込でリセット':'チーム専用ログイン ・ 共有DB'}</p>
 <form id="login">${input('family','家族名',offline?'FAMILY1':'','text','placeholder="名前だけでOK" autocomplete="username" required')}${input('pass','パスワード',offline?'A':'','password','autocomplete="current-password" required')}
 ${btn('login','ログイン','red wide')}</form>
 ${offline?'<div class="pair">'+btn('quickAdmin','管理者で試す')+btn('quickFamily','利用者で試す')+'</div>':''}
 ${rosterImport()}
 ${offline?'<p>FAMILY1・FAMILY3 は管理者兼用<br>FAMILY2・4〜18 は利用者専用　パスワードは A</p>':''}</main>`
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
  if(!e.cancelled&&extras(e).length&&!finished(e))rows.push(btn('focus:e:'+e.id,'<b>追加招集</b><span>'+h(e.name)+'</span>'+extras(e).length+'名 未回答','alert'))
  if(admin&&missing(e).length)rows.push(btn('focus:e:'+e.id,'<b>得点未設定</b><span>'+h(e.name)+'</span>'+missing(e).length+'試合 ›','alert'))
 }
 return rows.length?'<aside>'+rows.join('')+'</aside>':empty('✓　現在、要対応の項目はありません')
}
function familyLabel(f){
 if(!f)return '未登録'
 const name=/^FAMILY[0-9]+$/i.test(f.name)?d.members.find(m=>m.family===f.id)?.name||f.name:f.name
 return h(name.replace(/family$/i,'').trim()+'Family')
}
function header(){
 const kids=admin?'':d.members.filter(m=>m.family===d.me.id&&m.status==='在籍').map(m=>person(m.id)).join('・')
 const profile=familyLabel(d.me)+(kids?'<span class="kids">('+kids+')</span>':'')
 return `<header><div class="bar">${logo}${btn('profile',profile+' ▾','profile')}
 ${d.me.admin?btn(admin?'user':'admin',admin?'利用者画面へ':'管理者画面へ'):''}${btn('help','HELP','help')}${btn('refresh',icon('refresh')+'<span class="sr">更新</span>')}</div>
 ${admin?`<div class="menu">${map([['call','招集'],['list','選手一覧'],['rank','得点ランキング']],([a,s])=>btn(a,icon(a)+s))}</div>`:''}</header>`
}
const finished=e=>e.finished||e.date<today()
function drawer(k,id,summary){
 const active=chosen===k+':'+id
 return `<div id="r${id}" class="drawer ${active?'opened':''}"><button type="button" aria-expanded="${active}" aria-controls="panel${id}" class="toggle ${k}" data-action="pick:${k}:${id}">${summary}<span class="chev">⌄</span></button>
 <div class="slide" ${active?'':'inert'}><div><div class="inside" id="panel${id}">${active?content(k,id):''}</div></div></div></div>`
}
function content(k,id){return k==='c'?callDetail(get(d.calls,id)):eventDetail(get(d.events,id))}
function toggle(k,id,force){
 const next=k+':'+id,old=chosen,row=$('#r'+id)
 if(!row)return
 if(old){
  const prev=$('#r'+old.split(':')[1])
  if(prev&&(!force||old!==next)){
   prev.classList.remove('opened')
   prev.querySelector('.toggle').setAttribute('aria-expanded','false')
   prev.querySelector('.slide').inert=true
   chosen=''
  }
  if(old===next&&!force)return
 }
 chosen=next
 if(!row.classList.contains('opened')){
  row.querySelector('.inside').innerHTML=content(k,id)
  row.querySelector('.slide').inert=false
  row.querySelector('.toggle').setAttribute('aria-expanded','true')
  row.classList.add('opened')
 }
 setTimeout(()=>{
  if(!row.isConnected||chosen!==next)return
  const r=row.getBoundingClientRect(),top=$('header').offsetHeight
  if(force||r.top<top||r.bottom>innerHeight)row.scrollIntoView({block:'start',behavior:'smooth'})
 },260)
}
function callTable(list){
 return box(map(list,c=>{
  const n=todo(c).length
  const state=c.cancelled?'取消':c.event?'確定':rest(c.deadline)<0?'締切':admin?(c.players.length-n)+'/'+c.players.length+' 回答':n?'未回答':'回答済'
  return drawer('c',c.id,'<b>'+h(c.name)+'</b><span>'+dt(c.deadline).split('（')[0]+' 締切</span><em>'+state+'</em>')
 }))
}
function eventTable(list){
 return box(map(list,e=>drawer('e',e.id,'<span>'+dt(e.date)+small(e.meet?e.meet+' 集合':'U-8')+'</span><b>'+h(e.name)+small(place(e.place)+(e.start?'　'+e.start+'〜'+e.end:''))+'</b><em>'+(e.cancelled?'取消':!finished(e)?weather(e):e.matches.length?e.matches.length+'試合':'結果待ち')+'</em>'))||empty('イベントなし'))
}
function render(){
 if(!d){root.innerHTML=login();return}
 if(mode==='choose'){root.innerHTML=`<main class="login">${logo}<h1>${h(d.me.name)}</h1><p>利用する画面を選んでください</p>${btn('admin','管理者','wide red')}${btn('user','利用者','wide')}${btn('logout','ログアウト','wide')}${btn('help','HELP')}</main>`;return}
 const list=openCalls().sort((a,b)=>a.deadline.localeCompare(b.deadline))
 const events=[...d.events].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
 const closed=d.calls.filter(c=>c.event||c.cancelled)
 root.innerHTML=header()+'<main>'+(d.sharedTest?small('共通の初期パスワード設定中 ・ 個別発行済みの家庭は個別パスワードを使用'):'')+'<h2 class="alertTitle">アラート</h2>'+alerts()+
  '<h2>招集<i>'+list.length+'</i></h2>'+(list.length?callTable(list):empty('招集なし'))+
  '<h2>確定済みイベント</h2>'+eventTable(events.filter(e=>!finished(e)))+
  '<h2>過去のイベント</h2>'+eventTable(events.filter(finished).reverse())+
  (admin&&closed.length?'<details><summary>確定・取消済みの招集　'+closed.length+'</summary>'+callTable(closed)+'</details>':'')+
  (admin?'<details class="manage"><summary>登録・管理</summary><div class="bottom">'+btn('member','選手')+btn('place','場所')+btn('template','テンプレ')+'</div></details>':'')+
  '<footer>'+(demo?'体験版 ・ 入力は再読込でリセット':'天気予報提供　<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>')+'　v13.9</footer></main>'
}
function show(title,body,back=''){
 modal.innerHTML='<div class="modalhead">'+(back?btn(back,'‹ 戻る'):'')+'<h2>'+title+'</h2>'+btn('help','HELP','help')+btn('close','閉じる')+'</div><article>'+body+'</article>'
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
 return `<b>${dt(s.date)}</b> <strong class="${n>=c.need?'ok':'warn'}">${n}名 OK　${n>=c.need?'必要人数達成':'あと'+(c.need-n)+'名'}</strong>`
}
function aerial(p){
 if(p.hideAerial||!p.lat||!p.lng)return ''
 const n=2**17,x=n*(p.lng+180)/360,y=n*(1-Math.asinh(Math.tan(p.lat*Math.PI/180))/Math.PI)/2
 let tiles=''
 for(let i=Math.floor(x-1);i<=Math.floor(x+1);i++)for(let j=Math.floor(y-.56);j<=Math.floor(y+.56);j++)
  tiles+='<img loading="lazy" referrerpolicy="no-referrer" alt="" style="left:'+((i-x+1)*50)+'%;top:'+((j-y+.56)*100/1.12)+'%" src="https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/17/'+i+'/'+j+'.jpg">'
 return '<div class="sky">'+tiles+'</div><a class="credit" href="https://maps.gsi.go.jp/#17/'+p.lat+'/'+p.lng+'/&base=seamlessphoto" target="_blank" rel="noopener">周辺の航空写真 ・ 出典 国土地理院 ↗</a>'
}
function venue(p){
 return (p.info?note(h(p.info)):'')+address(p)+pictures(p.images)+aerial(p)+(p.source?'<a target="_blank" rel="noopener" href="'+h(p.source)+'">大田区 ・ '+h(p.official)+' ↗</a>':'')
}
const foot=s=>'<div class="foot">'+s+'</div>'
function callDetail(c){
 const slots=candidates(c),max=Math.max(...slots.map(s=>s.n)),s=slots[0]
 const can=!c.cancelled&&!c.event&&c.deadline>=today()
 let body='<div class="sub">'+btn('venue:'+c.place,place(c.place)+' ›','link')+'<b>'+s.start+'〜'+s.end+'</b></div>'+small('必要 '+c.need+'人　・　期限 '+c.deadline)
 const info=s=>'<span>'+dt(s.date)+'</span><strong class="'+(s.n>=c.need?'ok':'warn')+'">'+(s.n>=c.need?'OK':'あと'+(c.need-s.n)+'人')+'</strong>'
 if(admin){
  body+=map(slots,x=>'<details class="votes '+(x.n===max&&x.n?'best':'')+'"><summary>'+info(x)+'<b>'+x.n+'人 ○</b>'+(x.n===max&&x.n?'第一候補':'')+' ⌄</summary>'+
   map(['○','△','×','未回答'],a=>'<div class="response"><b>'+(a==='△'?'▲':a)+'</b>'+roster(c.players.filter(i=>(c.answers[i]?.[x.date]||'未回答')===a))+'</div>')+'</details>')
  if(!c.event&&!c.cancelled)body+=foot((todo(c).length?btn('copy:'+c.id,'未回答者メッセージ作成'):'')+btn('stop:'+c.id,'招集取り消し','danger')+btn('call:'+c.id,'招集情報変更')+btn('event:'+c.id,'イベント設定','red'))
 }else{
  const rows=map(c.players,i=>'<h3>'+person(i)+'</h3>'+map(slots,x=>'<div class="vote">'+info(x)+
   (can?'<div class="radios">'+map(['○','△','×'],a=>`<label><input type="radio" aria-label="${person(i)} ${x.date} ${a}" required name="${i}_${x.date}" value="${a}" ${c.answers[i]?.[x.date]===a?'checked':''}><span>${a==='△'?'▲':a}</span></label>`)+'</div>':h(c.answers[i]?.[x.date]||'未回答'))+'</div>'))
  body+=can?`<form data-kind="answer" data-id="${c.id}">${rows}${foot(btn('saveForm','回答を保存','red'))}</form>`:rows+small('受付終了 ・ 変更はLINEでご連絡ください')
 }
 return body
}
function cupResults(e){
 return map(e.squads,t=>{
  const list=e.matches.filter(m=>m.team===t.id)
  return '<section class="cup '+t.id+'">'+
   line('<b>ボンバーズ'+t.name+'</b>','<b>'+t.place+(t.id==='red'?' 🏆':'')+'</b>')+
   small('予選'+t.block+'ブロック '+t.qualifier+'位通過')+
   '<div class="medals">MVP　'+person(t.mvp)+'　 /　MIP　'+person(t.mip)+'</div>'+
   map(list,m=>{
    const goals=Object.entries(m.score).filter(([i,n])=>i!=='against'&&n)
    const assist=m.assist&&m.score[m.assist.to]?'　'+person(m.assist.to)+'へのアシスト '+person(m.assist.from):''
    return '<div class="fixture">'+line('<span>'+m.stage+'　'+h(m.opponent)+'</span>','<b>'+result(m)+'</b>')+
      (goals.length?small(map(goals,([i,n])=>(i==='own'?'OG':person(i))+(n>1?'×'+n:'')+'　')+assist):'')+'</div>'
   })+'</section>'
 })+map(e.matches.filter(m=>!m.team),m=>line(h(m.opponent),result(m)))
}
function eventDetail(e){
 const p=get(d.places,e.place),id=e.id
 let commands=''
 if(!e.cancelled){
  if(admin)commands=btn('event:'+e.call+':'+id,'変更')+(!finished(e)?btn('invite:'+id,'追加招集'):'')+(e.date<=today()&&e.matches.length?btn('score:'+id,'得点登録','red'):'')
  else if(extras(e).length&&!finished(e))commands=btn('reply:'+id,'追加回答','red')
 }
 return '<div class="sub">'+btn('venue:'+p.id,place(p.id)+' ›','link')+e.date+'</div>'+
  (e.start?pair('集合 '+e.meet,'試合 '+e.start+'〜'+e.end):'')+note(e.comment)+(e.uniform?'<h3>ユニフォーム</h3>'+note(e.uniform):'')+
  (e.squads?cupResults(e):'<h3>試合・得点</h3>'+(map(e.matches,m=>line(m.start+'　'+h(m.opponent),'<b>'+(m.score?result(m):'未登録')+'</b>')+(m.score?small(scoreLine(m.score)):''))||small(finished(e)?'結果待ち':'対戦表は後日掲載')))+
  (e.squads?'<h3>結果から確認できた参加者</h3>':'<h3>参加メンバー</h3>')+(e.finished&&!e.players.length?'出席未入力':roster(participants(e)))+
  (admin&&e.extra.length?'<h3>追加招集</h3>'+map(e.extra,i=>line(person(i),e.replies[i]||'未回答')):'')+
  (e.one||e.two?'<h3>注意事項</h3>'+note(e.one)+note(e.two):'')+pictures(e.images)+
  '<h3>会場案内</h3>'+venue(p)+foot(commands)
}
const active=()=>d.members.filter(m=>m.status==='在籍')
const gradeText=m=>m.birth?grade(m.birth)+'年':'学年未設定'
const players=(list,ids)=>'<div class="players">'+map(list,m=>checkBox('players',m.id,person(m.id)+' '+small(gradeText(m)),ids.includes(m.id)))+'</div>'
function slot(s={}){
 return '<fieldset>'+line(input('date','候補日',s.date||'','date'),btn('drop','外す'))+'</fieldset>'
}
function callEdit(id){
 const c=get(d.calls,id)||{},list=d.members.filter(m=>m.status==='在籍'||c.players?.includes(m.id))
 if(!d.places.length)return show('招集設定',btn('place','最初に場所を登録してください','wide'))
 show('招集設定',form('call',id,input('name','招集名',c.name)+select('place','場所',d.places,c.place)+
 pair(input('deadline','回答期限',c.deadline||today(),'date'),input('need','必要人数',c.need||8,'number','required min="1" max="999"'))+
 pair(input('start','開始（共通）',c.slots?.[0].start||'09:00','time'),input('end','終了（共通）',c.slots?.[0].end||'15:00','time'))+
 '<div id="slots">'+map(c.slots||[{}],slot)+'</div>'+btn('addDate','＋ 候補日を追加','wide')+
 '<h2>招集メンバー</h2><div class="grades">'+map([1,2,3,4,5,6],n=>btn('grade:'+n,n+'年'))+'</div>'+small('学年で選択・解除した後、個別に調整できます。')+
 players(list,c.players||[])+(id?note('会場変更で全回答、日時変更で該当日の回答がリセットされます。'):'')))
}
function photoInput(x){
 attachments=[...(x.images||[])]
 return label('画像資料（5枚まで）','<input type="file" accept="image/*" multiple id="files">')+'<div id="previews"></div>'
}
function previews(){
 $('#previews').innerHTML=map(attachments,(i,k)=>btn('detach:'+k,'<img src="'+src(i)+'" alt="添付"><span class="danger">画像を削除</span>'))
}
const byKind=k=>d.templates.filter(t=>(t.kind||'notice')===k)
function match(m={}){
 return '<fieldset class="match" data-key="'+(m.id||'')+'">'+line(input('kick',m.stage?(m.team==='red'?'赤 ':'青 ')+m.stage:'開始',m.start??($('#edit [name=start]')?.value||'09:00'),'time',m.stage?'':'required'),input('opponent','対戦相手',m.opponent,'text','required list="opponents"'),m.score?'確定済':btn('drop','×'))+
 (!m.score&&byKind('opponent').length?select('opponentPick','対戦相手テンプレ',byKind('opponent'),'','一覧から選ぶ'):'')+'</fieldset>'
}
function eventEdit(cid,id){
 const c=get(d.calls,cid),e=get(d.events,id)||{}
 const slots=candidates(c),max=Math.max(...slots.map(s=>s.n))
 const s=slots.find(x=>x.date===e.chosen)||slots.find(x=>x.n===max)
 const opp=[...new Set(d.events.flatMap(x=>x.matches.map(m=>m.opponent)))]
 const options=map(slots,x=>`<label class="choice ${x.n===max&&max?'best':''}"><input type="radio" name="chosen" value="${x.date}" ${s.date===x.date?'checked':''}><span>${x.n===max&&max?'<small>第一候補</small>':''}${option(x,c)}</span></label>`)
 show(id?'試合設定':'イベント設定',form('event',id,
  '<h2>'+h(c.name)+'</h2>'+place(c.place)+'<input type="hidden" name="call" value="'+cid+'">'+
  (id?input('date','開催日',e.date,'date')+input('chosen','',e.chosen,'hidden'):options)+
  (e.invitees?'<h3>当日の出席者</h3>'+map(e.invitees,j=>checkBox('attended',j,person(j),e.players.includes(j))):'')+
  '<div id="automatic"></div>'+input('meet','集合時間',e.meet??before(s.start),'time',e.squads?'':'required')+
  pair(input('start','試合開始',e.start??s.start,'time',e.squads?'':'required'),input('end','試合終了',e.end??s.end,'time',e.squads?'':'required'))+
  area('comment','変更連絡・コメント',e.comment)+
  '<h2>試合</h2><datalist id="opponents">'+map(opp,v=>'<option value="'+h(v)+'"></option>')+'</datalist>'+
  '<div id="matches">'+map(e.matches||[],match)+'</div>'+btn('addMatch','＋ 試合を追加','wide')+small('対戦表が未定なら、後から追加できます。')+
  '<h2>ユニフォーム・試合注意</h2>'+select('uniformPick','ユニフォームを選んで追記',byKind('uniform'),'','選択または下に直接入力')+area('uniform','ユニフォーム・補足',e.uniform)+
  select('template','試合注意テンプレ',byKind('notice'),'','直接入力')+area('one','注意事項 1',e.one)+area('two','注意事項 2',e.two)+photoInput(e),id?'変更を保存':'イベントを確定')+
  (id?btn('cancel:'+id,'イベントを取り消す','wide danger'):''))
 previews()
 $('#automatic').innerHTML=roster(id?participants(e):c.players.filter(i=>c.answers[i]?.[s.date]==='○'))
}
function before(t){
 const n=Math.max(0,Number(t.slice(0,2))*60+Number(t.slice(3))-30)
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
}
const kindLabels={notice:'試合注意',opponent:'対戦相手',uniform:'ユニフォーム'}
function directory(type,id,kind='notice'){
 const loc=type==='place',data=loc?d.places:byKind(kind),x=get(data,id)||{}
 const fields=loc?input('name','場所名',x.name)+input('address','住所',x.address)+
 photoInput(x)+small('画像の削除は保存すると反映されます。')+
 (x.lat?checkBox('hideAerial','1','周辺の航空写真を非表示にする',!!x.hideAerial):'')+(id?venue({...x,images:[]}):''):
 input('kind','',kind,'hidden')+input('name',kind==='opponent'?'対戦相手名':kind==='uniform'?'ユニフォーム名':'タイトル',x.name)+
 (kind==='notice'?area('one','注意事項 1',x.one)+area('two','注意事項 2',x.two):kind==='uniform'?area('one','シャツ・パンツ・ソックスなど',x.one):'')
 const target=loc?'place':'template:'+kind
 show(loc?'場所の登録':kindLabels[kind]+'テンプレ',form(type,id,fields)+
 '<h2>登録済み</h2>'+map(data,x=>btn(target+':'+x.id,h(x.name)+' ›','wide'))+(id?btn(target,'＋ 新規登録','wide'):''),loc?'':'template')
 if(loc)previews()
}
function memberEdit(id){
 const m=get(d.members,id)||{}
 show('選手登録',form('member',id,input('name','ニックネーム',m.name)+select('birth','生年・区分',Array.from({length:18},(_,j)=>Number(today().slice(0,4))-j).flatMap(y=>[{id:y+'-01',name:y+'年 1〜3月'},{id:y+'-04',name:y+'年 4〜12月'}]),m.birth?m.birth.slice(0,4)+(m.birth.slice(5)<'04'?'-01':'-04'):'')+
 select('family','家族（兄弟は同じ家族を選択）',d.families.map(x=>({id:x.id,name:x.name})),m.family)+
 btn('family','家族グループの作成・名字の変更','wide')+select('status','在籍区分',['在籍','退団','卒団'].map(id=>({id,name:id})),m.status||'在籍','')))
}
const scoreName=i=>i==='own'?'相手オウンゴール':i==='against'?'対戦相手':person(i)
const scoreLine=s=>map(Object.entries(s).filter(([,n])=>n),([i,n])=>scoreName(i)+' '+n+'点　')||'0 − 0'
function scoreEdit(id,mid){
 const e=get(d.events,id),m=get(e.matches,mid)
 if(!m)return show('得点登録','<h2>'+h(e.name)+'</h2>'+map(e.matches,x=>btn('score:'+id+':'+x.id,(x.team?(x.team==='red'?'赤 ':'青 ')+x.stage:x.start)+'　'+h(x.opponent)+'　'+result(x),'wide')))
 const ids=[...participants(e),'own','against']
 show('得点登録',form('score',id,'<h2>'+h(e.name)+'</h2>'+input('match','',mid,'hidden')+
  '<div class="summary">ボンバーズ'+(m.team?(m.team==='red'?'レッド':'ブルー')+' '+m.stage:'')+'　<b id="sum"></b>　'+h(m.opponent)+'</div>'+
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
const helpText={
 '招集設定':'場所はホーム下部で登録します。候補日は複数、開始と終了は共通です。学年を押すと一括選択でき、個別に調整できます。保存後は対象家庭に回答欄が出ます。',
 'イベント設定':'○が最多の日を第一候補として表示します。日付を確定すると○の選手が参加者になり、招集回答が終了します。対戦相手は後で追加できます。',
 '試合設定':'集合時間やコメント、対戦表を変更できます。試合を追加して保存すると当日から得点を登録できます。取消はランキングからも除外します。',
 '選手登録':'家族と生まれた年の区分を選びます。4月に学年が切り替わります。兄弟は同じ家族にしてください。退団・卒団後も記録は残ります。',
 '未回答者メッセージ作成':'文面を編集してOKでコピーします。LINEに貼り付けて送信してください。',
 '家族のパスワード':'ユーザー名とパスワードをまとめてコピーできます。閉じると再表示できません。',
 '選手一覧':'行を押すと学年や家族を変更できます。体験版の名簿読込はこの端末内だけに適用されます。',
 '場所の登録':'下の登録済み会場を押して編集します。住所から地図を開けます。住所から位置を特定できた場合は周辺写真と予報も表示します。',
 '場所の詳細':'住所でGoogleマップを開きます。航空写真は代表地点付近です。集合場所は管理者の案内を確認してください。',
 'テンプレ':'試合注意・対戦相手・ユニフォームを登録すると、イベント設定と試合設定から選べます。',
 '対戦相手テンプレ':'チーム名を登録し、試合ごとに対戦相手テンプレから選びます。直接入力もできます。',
 'ユニフォームテンプレ':'名前と色・着用方法を登録し、イベント設定で選びます。利用者にはイベント詳細に表示されます。',
 '試合注意テンプレ':'タイトルと注意事項を2つまで登録します。試合設定で選ぶと文章がコピーされます。登録済みイベントには変更が反映されません。',
 '得点登録':'試合ごとに各選手と相手の得点を入力します。0対0でも確定してください。修正は再度確定し、変更履歴に残します。',
 '年度得点ランキング':'4月〜翌3月の確定済みの個人得点です。相手の得点とオウンゴールは含みません。',
 '追加招集':'確定日に追加参加できる選手を選びます。対象家庭が参加を選ぶと参加者に加わります。',
 '追加招集の回答':'参加または不参加を選びます。確定後の変更はLINEでお知らせください。',
 '家族グループ':'ログインに使う家族名を登録して兄弟を紐付けます。管理権限を付けると利用者と管理者を切り替えられます。'
}
function help(){
 const popup=document.createElement('dialog')
 popup.className='ask'
 const context=modal.open?modal.querySelector('h2').textContent:''
 const message=helpText[context]||(!d||mode==='choose'?(offline?'体験版は FAMILY1 で両画面、FAMILY2 で利用者画面を確認できます。':'家族名の末尾の FAMILY は省略できます。パスワードは大文字・小文字を区別します。'):admin?
 '招集 → 日別の回答数 → イベント設定 → 試合を追加 → 得点登録の順です。行を押すと下に詳細が開き、再度押すと閉じます。変更や追加招集は詳細の右下です。未回答は期限を過ぎると赤くなります。':
 '招集を押し、子どもごとに全日程で○参加・▲未定・×不参加を選んで保存します。「あと」は必要人数までの不足数です。イベントの行を押すと参加者・写真・結果を確認できます。欠席連絡はLINEでお願いします。')
 popup.innerHTML='<article><h2>HELP ・ '+h(context||'ホーム')+'</h2>'+note(message)+'<button type="button" class="red wide">閉じる</button></article>'
 document.body.append(popup)
 popup.querySelector('button').onclick=()=>popup.close()
 popup.onclose=()=>popup.remove()
 popup.showModal()
}
function privateNames(team,names){
 if(!Array.isArray(names)||names.length!==19||!names.every(x=>typeof x==='string'&&x.trim()&&x.length<=40))throw Error('名簿ファイルを確認してください')
 names.forEach((name,j)=>{
  const m=get(team.members,'p'+j)
  m.name=name
  if(j!==1)get(team.families,m.family).name=name+'FAMILY'
 })
}
function trial(){
 const team=seed(true)
 const saved=storage.get('names19')
 if(saved)try{privateNames(team,JSON.parse(saved))}catch{}
 return team
}
function rosterImport(){
 if(!demo&&admin){
  const setup=d.rosterLoaded?'':'<details class="import" open><summary>初期名簿をDBに登録</summary><p>19人・18家族、12月の大会結果、1月のサンプル招集を一度だけ登録します。</p><input type="file" id="import" accept=".json,application/json"><details><summary>名簿を貼り付ける</summary><p>初期名簿の順に1行1人で19人分を入力します。</p><textarea id="initialNames" rows="6" aria-label="初期名簿"></textarea><button type="button" data-action="importNames" class="wide">名簿を確認</button></details></details>'
  return setup+(d.me.id==='FAMILY1'?btn('keys','家族のログイン情報を発行','wide'):'')
 }
 return offline?'<details class="import"'+(!d&&!storage.get("names19")?" open":"")+'><summary>'+(storage.get("names19")?"名簿設定（読込済み）":"ひらがな名簿を読み込む")+'</summary><p>専用JSONを選択。このブラウザに名前だけ保存します。共有端末では使わないでください。</p><input type="file" id="import" accept=".json,application/json">'+btn('forget','この端末の名簿を解除','wide')+'</details>':''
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
  case 'help':return help()
  case 'forget':{
   storage.put('names19','')
   if(!d){db=null;render();return toast("名簿を解除しました")}
   privateNames(db,seed(true).members.map(m=>m.name))
   sample();modal.close();render();return toast('仮名に戻しました')
  }
  case 'login':return processForm($('#login'))
  case 'saveForm':return processForm(el.closest('form'))
  case 'quickAdmin':case 'quickFamily':
   if(!offline)return
   await enter('FAMILY1','A',true)
   return switchMode(a==='quickAdmin')
  case 'demo':return enter('FAMILY1','A',true)
  case 'admin':return switchMode(true)
  case 'user':return switchMode(false)
  case 'profile':return show(h(d.me.name),note((admin?'管理者':'利用者'))+btn('logout','ログアウト','wide'))
  case 'logout':
   Object.values(cache).forEach(x=>URL.revokeObjectURL(x));cache={}
   if(!demo)await api('logout')
   storage.put('demo','');storage.put('mode','');reset();d=null;admin=false;render();return
  case 'refresh':await read();chosen='';render();return toast('更新しました')
  case 'pick':case 'focus':return toggle(i,v,a==='focus')
  case 'venue':{
   const p=get(d.places,i)
   return show('場所の詳細','<h2>'+h(p.name)+'</h2>'+venue(p))
  }
  case 'close':return modal.close()
  case 'call':return callEdit(i)
  case 'member':return memberEdit(i)
  case 'importNames':{
   const names=$('#initialNames').value.split(/\r?\n/).map(n=>n.trim()).filter(Boolean)
   if(names.length!==19)throw Error('初期名簿は19人分が必要です')
   if(await ask(names.join('・')+' の19人と大会結果を共有DBに登録しますか？')){
    await save({action:'roster',names})
    await click('list')
   }
   return
  }
  case 'keys':return show('家族別パスワード',map(d.families.filter(x=>d.sharedTest||x.id!=='FAMILY1'),x=>btn('issue:'+x.id,familyLabel(x)+(x.id===d.me.id?'（自分）':''),'wide')))
  case 'issue':
   if(await ask((i===d.me.id?'この端末もログアウトします。発行後に必ずコピーしてください。':'')+get(d.families,i).name+' のパスワードを発行しますか？ 以前のパスワードとログインは無効になります。'))return save({action:'issue',id:i})
   return
  case 'family':return show('家族グループ',form('family','',input('name','家族名（ログインに使用）')+checkBox('manager','1','管理権限を付与する'),'家族を作成')+'<h2>名字の変更</h2>'+map(d.families,x=>btn('rename:'+x.id,h(x.name),'wide')))
  case 'rename':return show('名字の変更',form('rename',i,input('name','名字・表示名',get(d.families,i).name)))
  case 'place':return directory(a,i)
  case 'template':return i?directory(a,v,i):show('テンプレ',map(Object.entries(kindLabels),([key,title])=>btn('template:'+key,title+' ›','wide')))
  case 'list':return show('選手一覧',btn('member','＋ 選手登録','wide')+
   '<div class="players">'+map([...d.members].sort((a,b)=>grade(b.birth)-grade(a.birth)),m=>btn('member:'+m.id,
   '<strong>'+gradeText(m)+'</strong><span>'+person(m.id)+'<span class="parent">('+familyLabel(get(d.families,m.family))+')</span></span><small>'+(m.birth?'約'+age(m.birth)+'歳':'—')+(m.status==='在籍'?'':' ・ '+h(m.status))+'</small>','playerRow'))+'</div>'+rosterImport())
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
   const message=['【'+c.name+'】出欠確認',c.slots.map(s=>dt(s.date)).join('・'),'回答期限：'+dt(c.deadline),'未回答：'+names+' さん',rest(c.deadline)<0?'期限を過ぎたので、出欠をLINEでお知らせください。':'お手数ですが、ボンバーズアプリから出欠の回答をお願いします。'].join('\n')
   return show('未回答者メッセージ作成','<textarea id="copyText" aria-label="メッセージ" rows="9">'+h(message)+'</textarea>'+small('編集できます。OKでコピーします。送信はしません。')+btn('sendCopy','OK','wide red'))
  }
  case 'sendCopy':{
   const field=$('#copyText')
   try{await navigator.clipboard.writeText(field.value)}
   catch{field.focus();field.select();return toast('長押ししてコピーしてください')}
   modal.close();toast('コピーしました');return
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
  case 'reply':return show('追加招集の回答',note(e.name+'　'+dt(e.date)+' '+e.start+'〜'+e.end)+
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
 if(x.id==='import')return task(async()=>{
  const file=x.files[0];if(!file)return
  if(file.size>8192)throw Error('名簿ファイルを確認してください')
  const data=JSON.parse(await file.text())
  if(data.format!=='bbs19')throw Error('名簿ファイルを確認してください')
  if(!demo&&admin){
   if(await ask('名簿と大会結果を共有DBに保存しますか？ 各家庭の画面にも反映されます。')){
    await save({action:'roster',names:data.names})
    await click('list')
    toast('共有DBに登録しました')
   }
   return
  }
  if(!offline)return
  db??=trial()
  privateNames(db,data.names)
  storage.put('names19',JSON.stringify(data.names))
  if(d){sample();modal.close();render();await click("list")}else render()
  toast(storage.get('names19')?'この端末に名簿を保存しました':'今回のみ読み込みました')
 })
 if(x.name==='opponentPick'||x.name==='uniformPick'){
  const t=get(d.templates,x.value)
  if(!t)return
  if(x.name==='opponentPick')x.closest('.match').querySelector('[name=opponent]').value=t.name
  else {
   const field=f.elements.uniform
   field.value=[field.value,t.name,t.one,t.two].filter(Boolean).join('\n')
   x.value=''
  }
  return
 }
 if(x.name==='hideAerial'){for(const img of all('#edit .sky,#edit .credit'))img.hidden=x.checked;return}
 if(x.name==='template'){
  const t=get(d.templates,x.value)
  if(t){
   for(const key of ['one','two'])f.elements[key].value=[f.elements[key].value,t[key]].filter(Boolean).join('\n')
   x.value=''
  }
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
   if(!id.trim()||!pass)throw Error('家族名とパスワードを入力してください')
   return enter(id,pass,offline)
  }
  if(!f.reportValidity())return
  const fd=new FormData(f),fields=Object.fromEntries(fd)
  const {kind:action,id}=f.dataset,b={...fields,action,id}
  if(action==='call'||action==='invite')b.players=fd.getAll('players')
  if(action==='call'){
   b.need=Number(b.need)
   b.slots=fd.getAll('date').map((date,k)=>({date,start:b.start,end:b.end}))
  }
  if(action==='family'){b.manager=fd.has('manager');b.code=uid().toUpperCase()}
  if(action==='answer'){
   b.answers={}
   const c=get(d.calls,id)
   for(const i of c.players)b.answers[i]=Object.fromEntries(c.slots.map(s=>[s.date,fields[i+'_'+s.date]]))
  }
  if(action==='place')b.hideAerial=fd.has('hideAerial')
  if(action==='event'||action==='place')b.images=attachments
  if(action==='event'){
   if(!id)b.date=b.chosen
   if(get(d.events,id)?.invitees)b.attended=fd.getAll('attended')
   b.matches=all('.match').map((r,k)=>({id:r.dataset.key,start:fd.getAll('kick')[k],opponent:fd.getAll('opponent')[k]}))
   if(!id&&!await ask('選択日の○回答者で確定します。未回答者は追加招集できます。'))return
  }
  if(action==='score')b.score=Object.fromEntries(all('.counter input').map(x=>[x.name,+x.value]))
  await save(b)
}
async function boot(){
 if(offline){
  if(globalThis.location?.search.includes("roster=1")&&!storage.get("names19"))return render()
  const last=storage.get('demo')
  if(!/^FAMILY([1-9]|1[0-8])$/.test(last))return render()
  account=last;db=trial();sample()
 }else{
  try{await read()}catch{return render()}
 }
 mode=d.me.admin?storage.get('mode')||'choose':'family'
 if(mode==='admin')return switchMode(true)
 render()
}
task(boot)
