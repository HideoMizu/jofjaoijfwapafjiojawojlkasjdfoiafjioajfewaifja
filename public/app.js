import {TERMS_VERSION,apply,seed,project,today,uid,get,grade,age,count,pending,participants,total,fy,ranking} from './core.js?v=141'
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
const caution=s=>'<small class="caution">'+s+'</small>'
const privacy=caution('フルネーム・自宅住所・連絡先・体調などは書かないでください。')
const naming=caution('名字やフルネームは使わず、本人を特定しにくい愛称か下の名前だけにしてください。')
const area=(n,s,v='')=>label(s,`<textarea name="${n}" rows="3" maxlength="1500">${h(v)}</textarea>`)+privacy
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
 erase:'M3 13 14 2l8 8-11 11H9l-6-6zM8 8l8 8M10 21h12',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2C6 7 6 17 12 22C18 17 18 7 12 2',
 refresh:'M20 10a8 8 0 1 0-1 7m1-13v6h-6'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`
const erase=icon('erase')+'<span class="sr">外す</span>'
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
 if(x.termsRequired){requireTerms(x.termsRequired);throw Error('保護者の方が規約をご確認ください')}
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
 modal.close();chosen=body.action==='answer'?'c:'+body.id+'_'+Object.keys(body.answers)[0]:'';render()
 if(issued){
  const family=body.action==='issue'?get(d.families,body.id):d.families.at(-1)
  const user=demo?family.id:family.name
  show('家族のパスワード',small('この画面でのみ表示します。該当のご家庭だけにお渡しください。')+
   '<textarea id="copyText" readonly rows="4" aria-label="ログイン情報">'+h('ユーザー名：'+user+'\nパスワード：'+issued)+'</textarea>'+btn('sendCopy','ユーザー名とパスワードをコピー','red wide'))
 }
 else toast('保存しました')
}
const termsText=()=>`<div class="rules">
<small>制定日 2026年12月21日</small>
<h3>1　利用目的</h3><p>ボンバーズアプリは、チームの招集・出欠確認、イベント運営、試合結果・得点の記録に使う無料の関係者専用アプリです。</p>
<h3>2　登録できる情報</h3><p>選手名と家族名には、本人を特定しにくい愛称か下の名前だけを使ってください。名字、フルネーム、自宅住所、連絡先、正確な生年月日、健康情報は登録しないでください。画像やコメントにも同じ制限が適用されます。顔や名札は隠してください。</p>
<h3>3　情報の取り扱い</h3><p>学年判定用の生年・区分、家族の紐付け、回答、会場・日時、画像、得点や記入者などを運営に必要な範囲で保存します。参加者名や予定は関係する家庭にも表示されます。招集回答のコメントは回答家庭と管理者が確認できます。天気の取得には会場の住所や位置・日程を外部サービスに送ります。</p>
<p>情報を組み合わせると、お子さんや行動予定が分かる場合があります。万一漏えいしても影響が小さくなるよう、登録は必要最小限にしてください。画面や予定を無断で転載・転送しないでください。</p>
<h3>4　アカウント管理</h3><p>ログイン情報は家庭内で管理し、共用端末ではログアウトしてください。端末の紛失や不正利用に気づいた場合は、すぐに管理者へ連絡してください。</p>
<h3>5　免責</h3><p>運営者は、情報の正確性、継続的な利用、完全な安全性を保証しません。情報漏えい、不正アクセス、データの消失、システム障害等による損害について、運営者の責めに帰すべき事由がない場合は責任を負いません。法令上の責任を免除するものではありません。</p>
<h3>6　変更・終了</h3><p>運営上の必要に応じてサービスを変更・終了することがあります。規約を改定した場合は再度同意をお願いします。</p>
<h3>7　保護者の同意</h3><p>保護者が内容を確認して同意してください。同意した規約の版と日時を家族アカウントごとに記録します。</p></div>`
const gate=()=>`<main class="consent"><h1>利用規約・免責事項</h1>${termsText()}${btn('accept','同意して利用する','wide red')}${btn('logout','同意せずログアウト','wide')}</main>`
function requireTerms(version){
 reset();d=null;admin=false;mode='terms'
 root.innerHTML=version===TERMS_VERSION?gate():btn('reload','最新版を読み込む','wide red')
}
function login(){
 return `<main class="login">${btn('help','HELP','help')}${logo}<h1>ボンバーズアプリ</h1><p>${offline?'体験版 ・ 変更は再読込でリセット':'チーム専用ログイン ・ 共有DB'}</p>
 <form id="login">${input('family','家族名',offline?'FAMILY1':'','text','placeholder="名前だけでOK" autocomplete="username" required')}${input('pass','パスワード',offline?'A':'','password','autocomplete="current-password" required')}
 ${btn('login','ログイン','red wide')}</form>
 ${offline?'<div class="pair">'+btn('quickAdmin','管理者で試す')+btn('quickFamily','利用者で試す')+'</div>':''}
 ${rosterImport()}
 ${offline?'<p>FAMILY1・FAMILY3 は管理者兼用<br>FAMILY2・4〜18 は利用者専用　パスワードは A</p>':''}</main>`
}
const plain=i=>h(get(d.members,i)?.name||'未登録')
const playerName=i=>{
 const m=get(d.members,i),g=m?.schoolGrade??grade(m?.birth)
 return (g>0?String(g).replace(/[0-9]/g,n=>String.fromCharCode(65296+Number(n)))+'年':'')+(m?.name||'未登録')
}
const person=i=>h(playerName(i))
const place=i=>h(get(d.places,i)?.name||'未設定')
const roster=a=>map(a,i=>'<span class="chip">'+person(i)+'</span>')||'なし'
const todo=c=>c.players.filter(i=>pending(c,i))
const openCalls=()=>d.calls.filter(c=>!c.event&&!c.cancelled)
const extras=e=>e.extra.filter(i=>!e.replies[i])
const missing=e=>!e.cancelled&&e.date<=today()?e.matches.filter(m=>!m.score):[]
const weather=(e,w=d.weather?.[e.id])=>{
 if(!w){
  if(e.date>today(15)){
   const from=new Date(Date.parse(e.date)-15*86400000).toISOString().slice(0,10)
   return dt(from).split('（')[0]+'から予報'
  }
  return e.date<today()?'':get(d.places,e.place)?.lat?'予報未取得':'位置未取得'
 }
 return (w.code<=1?'☀️':w.code<=3?'☁️':w.code<=48?'🌫️':w.code>=95?'⛈️':w.code>=71&&w.code<=77||w.code>=85?'❄️':'☔')+' '+w.hi+'° / '+w.lo+'°'
}
const result=m=>m.score?total(m.score)+' − '+m.score.against:'未登録'
function alerts(){
 const rows=[]
 for(const c of openCalls()){
  const ids=todo(c)
  if(ids.length)for(const child of admin?['']:ids)rows.push(btn('focus:c:'+c.id+(child?'_'+child:''),`<b>${due(c.deadline)}</b><span>${h(c.name)}</span><strong>${admin?ids.length+'名':person(child)} 未回答</strong>`,rest(c.deadline)<0?'alert late':'alert'))
  if(admin&&rest(c.deadline)<0)rows.push(btn('focus:c:'+c.id,'<b>イベント未設定</b><span>'+h(c.name)+'</span> ›','alert late'))
 }
 for(const e of d.events){
  if(!e.cancelled&&extras(e).length&&!finished(e))rows.push(btn('focus:e:'+e.id,'<b>追加招集</b><span>'+h(e.name)+'</span>'+(admin?extras(e).length+'名 未回答':extras(e).map(person).join('・')),'alert'))
  if(admin&&missing(e).length)rows.push(btn('focus:e:'+e.id,'<b>得点未設定</b><span>'+h(e.name)+'</span>'+missing(e).length+'試合 ›','alert'))
 }
 return rows.length?'<h2 class="alertTitle">アラート</h2><aside>'+rows.join('')+'</aside>':''
}
function familyLabel(f){
 if(!f)return '未登録'
 const name=/^FAMILY[0-9]+$/i.test(f.name)?d.members.find(m=>m.family===f.id)?.name||f.name:f.name
 return h(name.replace(/family$/i,'').trim()+'Family')
}
function header(){
 const profile=familyLabel(d.me)+(d.me.admin?'<span class="kids">('+(admin?'管理者':'利用者')+'画面)</span>':'')
 return `<header><div class="bar">${logo}${btn('profile',profile+' ▾','profile')}
 ${d.me.admin?btn(admin?'user':'admin',admin?'利用者画面へ':'管理者画面へ'):''}${btn('terms','規約')}${btn('help','HELP','help')}${btn('refresh',icon('refresh')+'<span class="sr">更新</span>')}</div>
 ${admin?`<div class="menu">${map([['call','新規招集'],['list','選手一覧'],['rank','ランク']],([a,s])=>btn(a,icon(a)+s))}</div>`:''}</header>`
}
const finished=e=>e.finished||e.date<today()
function drawer(k,id,summary,extra=''){
 const active=chosen===k+':'+id
 return `<div id="r${id}" class="drawer ${active?'opened':''}"><button type="button" aria-expanded="${active}" aria-controls="panel${id}" class="toggle ${k}" data-action="pick:${k}:${id}">${summary}<span class="chev">⌄</span></button>${extra}
 <div class="slide" ${active?'':'inert'}><div><div class="inside" id="panel${id}">${active?content(k,id):''}</div></div></div></div>`
}
function content(k,id){
 if(k==='e')return eventDetail(get(d.events,id))
 const [cid,child]=id.split('_'),c=get(d.calls,cid)
 return callDetail(child?{...c,players:[child]}:c)
}
function loadPast(){
 const past=$('#past')
 if(past&&!past.childElementCount)past.innerHTML=eventTable(d.events.filter(finished).sort((a,b)=>(b.date+b.meet).localeCompare(a.date+a.meet)))
}
document.addEventListener('toggle',ev=>{
 if(ev.target.matches?.('.history')&&ev.target.open)loadPast()
},true)
function toggle(k,id,force){
 if(k==='e'&&finished(get(d.events,id)))loadPast()
 const next=k+':'+id,old=chosen,row=$('#r'+id)
 if(!row)return
 const group=row.closest('details');if(group)group.open=true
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
function callTable(list,child=''){
 return box(map(list,c=>{
  const n=child?Number(pending(c,child)):todo(c).length
  const state=c.cancelled?'取消':c.event?'確定':rest(c.deadline)<0?'締切':admin?(c.players.length-n)+'/'+c.players.length+' 回答':n?'未回答':'回答済'
  return drawer('c',c.id+(child?'_'+child:''),'<b>'+h(c.name)+'</b><span>'+dt(c.deadline).split('（')[0]+' 締切</span><em>'+state+'</em>')
 }))
}
function familyCalls(list){
 const kids=d.members.filter(m=>m.family===d.me.id&&(m.status==='在籍'||list.some(c=>c.players.includes(m.id)))).sort((a,b)=>grade(b.birth)-grade(a.birth))
 if(!list.length)return empty(kids.map(m=>plain(m.id)).join('・')+'への招集なし')
 return map(kids,m=>{
  const calls=list.filter(c=>c.players.includes(m.id))
  return '<div class="kidTitle">'+person(m.id)+(calls.length?'':small('招集なし'))+'</div>'+(calls.length?callTable(calls,m.id):'')
 })
}
const shortTime=t=>t?.replace(/^0/,'')
function eventTable(list){
 return box(map(list,e=>{
  const live=!e.cancelled&&!finished(e)
  const requests=live&&!admin?map(extras(e),i=>'<div class="invited"><span>'+person(i)+small('追加招集中')+'</span>'+btn('yes:'+e.id+':'+i,'参加','red')+btn('no:'+e.id+':'+i,'不参加')+'</div>'):''
  return drawer('e',e.id,'<span>'+dt(e.date)+small(e.meet?shortTime(e.meet)+'–'+shortTime(e.end):'時刻未定')+'</span><b>'+h(e.name)+small(place(e.place))+'</b><em>'+(e.cancelled?'取消':live?weather(e):e.matches.length?e.matches.length+'試合':'結果待ち')+'</em>',requests)
 })||empty('イベントなし'))
}
let pushLink=offline?'':new URLSearchParams(location.search).get('open')||''
let pushOwner='',pushReady
const installed=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches
const supportsPush=()=>('serviceWorker' in navigator)&&'PushManager' in window&&'Notification' in window
const pushHint=()=>storage.get('push:'+d.me.id)
const setHint=v=>storage.put('push:'+d.me.id,v)
function pushMenu(auto=false){
 const iphone=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
 let body='<p>新規・追加招集、未回答の期限前日、イベントの確定・集合日時変更・中止をお知らせします。</p>'+
  small('名前や会場は通知に表示しません。この端末の通知先を配信のために保存します。ログアウトすると配信が止まります。')
 if(iphone&&!installed())body+='<p>Safariの共有から「ホーム画面に追加」を選び、ホーム画面のBアイコンから開いてください。</p>'
 else if(!supportsPush())body+='<p>この環境では通知を利用できません。iPhoneはiOS 16.4以降でホーム画面から開いてください。</p>'
 else if(Notification.permission==='denied')body+='<p>通知はオフです。端末の「設定」→「通知」→「ボンバーズアプリ」で通知を許可してから、もう一度設定してください。</p>'
 else if(pushHint()==='on'&&Notification.permission==='granted')body+=btn('pushTest','テスト通知を送る','wide red')+btn('pushOff','この端末の通知を停止','wide')
 else body+=btn('pushOn','通知を受け取る','wide red')+(auto?btn('close','あとで','wide'):'')
 show(auto?'招集を見逃さないために':'通知設定',body)
}
async function pushRegistration(){
 await navigator.serviceWorker.register('/sw.js',{scope:'/'})
 return navigator.serviceWorker.ready
}
async function enablePush(){
 const permission=await Notification.requestPermission()
 if(permission!=='granted'){setHint('later');return pushMenu()}
 const reg=await pushReady||await pushRegistration()
 const {publicKey}=await api('push',{op:'key'})
 const bytes=Uint8Array.from(atob(publicKey.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
 let sub=await reg.pushManager.getSubscription()
 if(sub&&String(new Uint8Array(sub.options.applicationServerKey))!==String(bytes)){await sub.unsubscribe();sub=null}
 sub??=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
 await api('push',{op:'subscribe',subscription:sub.toJSON()})
 setHint('on');pushMenu();toast('この端末の通知をオンにしました')
}
async function pushButton(a){
 if(a==='pushMenu')return pushMenu()
 if(a==='pushOn')return enablePush()
 if(a==='pushOff'){
  await api('push',{op:'off'});setHint('off')
  const sub=await (await pushRegistration()).pushManager.getSubscription()
  await sub?.unsubscribe()
  pushMenu();return toast('通知を停止しました')
 }
 const sub=await (await pushRegistration()).pushManager.getSubscription()
 if(!sub){setHint('later');return pushMenu()}
 await api('push',{op:'test',subscription:sub.toJSON()})
 toast('テスト通知を送信しました')
}
function pushStart(){
 if(demo||!d)return
 if(pushLink&&mode!=='choose'){
  const key=pushLink;pushLink=''
  if(location.search.includes('open='))history.replaceState(null,'','/')
  if(/^[ce]:[a-z0-9-]{1,64}$/i.test(key)){
   let [k,id]=key.split(':')
   const c=k==='c'&&get(d.calls,id)
   if(c&&!admin)id+='_'+(c.players.find(i=>pending(c,i))||c.players[0])
   if($('#r'+id)||k==='e'&&get(d.events,id))toggle(k,id,true)
   else toast('このお知らせの対象は現在表示できません')
  }
 }
 if(pushOwner===d.me.id)return
 pushOwner=d.me.id
 if(!supportsPush())return
 const owner=pushOwner
 pushReady=pushRegistration().catch(()=>{pushReady=null;return null})
 if(pushHint()==='on'&&Notification.permission==='granted'){
  pushReady.then(async reg=>{
   const sub=await reg?.pushManager.getSubscription()
   if(owner!==d?.me.id||pushHint()!=='on')return
   if(!sub)throw Error()
   await api('push',{op:'subscribe',subscription:sub.toJSON()})
  }).catch(()=>{if(owner===d?.me.id){setHint('');toast('通知設定から再登録してください')}})
 }else if(installed()&&!['later','off'].includes(pushHint())&&Notification.permission!=='denied'){
  setHint('later');pushMenu(true)
 }
}
if(!offline&&navigator.serviceWorker)navigator.serviceWorker.addEventListener('message',e=>{
 if(!e.data?.openPush)return
 pushLink=e.data.openPush
 if(!d||busy||modal.open){if(d)toast('入力後に更新するとお知らせを開けます');return}
 task(async()=>{await read();render()})
})

function render(){
 if(!d&&mode==='terms')return
 if(!d){root.innerHTML=login();return}
 if(!demo)queueMicrotask(pushStart)
 if(mode==='choose'){root.innerHTML=`<main class="login">${logo}<h1>${h(d.me.name)}</h1><p>利用する画面を選んでください</p>${btn('admin','管理者','wide red')}${btn('user','利用者','wide')}${btn('logout','ログアウト','wide')}${btn('terms','規約')}${btn('help','HELP')}</main>`;return}
 const list=openCalls().sort((a,b)=>a.deadline.localeCompare(b.deadline))
 const events=[...d.events].sort((a,b)=>(a.date+a.meet).localeCompare(b.date+b.meet))
 root.innerHTML=header()+'<main>'+alerts()+
  '<h2>招集<i>'+list.length+'</i></h2>'+ (admin?(list.length?callTable(list):empty('招集なし')):familyCalls(list))+
  '<h2>確定済みイベント</h2>'+eventTable(events.filter(e=>!finished(e)))+
  '<details class="history"><summary>過去のイベント　'+events.filter(finished).length+'件</summary><div id="past"></div></details>'+
  (admin?'<details class="manage"><summary>登録・管理</summary><div class="bottom">'+btn('member','選手')+btn('place','場所')+btn('template','テンプレ')+'</div></details>':'')+
  (demo?'<footer>体験版 ・ 入力は再読込でリセット</footer>':'')+'</main>'
}
function show(title,body,back=''){
 modal.innerHTML='<div class="modalhead">'+(back?btn(back,'‹ 戻る'):'')+'<h2>'+title+'</h2>'+btn('help','HELP','help')+btn('close','閉じる')+'</div><article>'+body+'</article>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
const form=(action,id,body,submit='保存する')=>`<form id="edit" data-kind="${action}" data-id="${id||''}">${body}<div class="submit">${btn('saveForm',submit,'red wide')}</div></form>`
const address=p=>`<a class="mapLink" aria-label="Google マップで開く" title="Google マップ" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}">${icon("globe")}</a>`
const src=i=>cache[i]||'/api/image/'+i
const pictures=ids=>map(ids,i=>`<img class="photo" src="${src(i)}" alt="添付資料" loading="lazy">`)
const note=s=>s?'<p class="note">'+h(s)+'</p>':''
const candidates=c=>c.slots.map(s=>({...s,n:count(c,s.date)}))
function option(s,c){
 const n=count(c,s.date)
 return `<b>${dt(s.date)} ${s.start}〜${s.end}</b> <strong class="${n>=c.need?'ok':'warn'}">${n}名 OK　${!c.need?'無制限':n>=c.need?'必要人数達成':'あと'+(c.need-n)+'名'}</strong>`
}
function venue(p){
 return (p.info?note(p.info):'')+address(p)+pictures(p.images)+(p.source?'<a target="_blank" rel="noopener" href="'+h(p.source)+'">大田区 ・ '+h(p.official)+' ↗</a>':'')
}
const foot=s=>'<div class="foot">'+s+'</div>'
function replyNote(c,i,date,can){
 const value=c.comments?.[i]?.[date]||''
 return can?`<input class="replyNote" name="note_${h(i)}_${date}" aria-label="${person(i)} ${date} コメント（20文字以内）" placeholder="コメント（任意・20文字以内）" value="${h(value)}">`:note(value)
}
function callDetail(c){
 const slots=candidates(c),max=Math.max(...slots.map(s=>s.n))
 const can=!c.cancelled&&!c.event&&c.deadline>=today()
 let body='<div class="sub">'+btn('venue:'+c.place,place(c.place)+' ›','link')+small((c.need?'必要 '+c.need+'人':'無制限')+' ・ '+dt(c.deadline)+'締切')+'</div>'
 const info=s=>'<span class="slotTime">'+dt(s.date)+small(s.start+'〜'+s.end)+'</span><strong class="'+(s.n>=c.need?'ok':'warn')+'">'+(!c.need?s.n+'人OK':s.n>=c.need?'OK':'あと'+(c.need-s.n)+'人')+'</strong>'
 if(admin){
  body+=map(slots,x=>'<details class="votes '+(x.n===max&&x.n?'best':'')+'"><summary>'+info(x)+(c.need?'<b>'+x.n+'人 ○</b>':'')+(x.n===max&&x.n?'第一候補':'')+' ⌄</summary>'+
   map(['○','△','×','未回答'],a=>'<div class="response"><b>'+(a==='△'?'▲':a)+'</b>'+(map(c.players.filter(i=>(c.answers[i]?.[x.date]||'未回答')===a),i=>'<span class="chip">'+person(i)+(c.comments?.[i]?.[x.date]?'　'+h(c.comments[i][x.date]):'')+'</span>')||'なし')+'</div>')+'</details>')
  if(!c.event&&!c.cancelled)body+=foot((todo(c).length?btn('copy:'+c.id,'未回答者メッセージ作成'):'')+btn('stop:'+c.id,'招集取り消し','danger')+btn('call:'+c.id,'招集情報変更')+btn('event:'+c.id,'イベント設定','red'))
 }else{
  const rows=map(c.players,i=>'<h3>'+person(i)+'</h3>'+map(slots,x=>'<div class="vote">'+info(x)+
   (can?'<div class="radios">'+map(['○','△','×'],a=>`<label><input type="radio" aria-label="${person(i)} ${x.date} ${a}" required name="${i}_${x.date}" value="${a}" ${c.answers[i]?.[x.date]===a?'checked':''}><span>${a==='△'?'▲':a}</span></label>`)+'</div>':h(c.answers[i]?.[x.date]||'未回答'))+'</div>'+replyNote(c,i,x.date,can)))
  body+=can?`<form data-kind="answer" data-id="${c.id}" data-child="${c.players[0]}">${rows}${privacy}${foot(btn('saveForm','回答を保存','red'))}</form>`:rows+small('受付終了 ・ 変更はLINEでご連絡ください')
 }
 return body
}
function attribution(m){
 const last=m.history?.at(-1)||m.recorded
 if(!last?.by)return ''
 const stamp=new Date(last.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})
 return '<small class="author">記入 '+h(last.by)+' ・ '+h(stamp)+'</small>'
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
      (goals.length?small(map(goals,([i,n])=>(i==='own'?'OG':person(i))+(n>1?'×'+n:'')+'　')+assist):'')+attribution(m)+'</div>'
   })+'</section>'
 })+map(e.matches.filter(m=>!m.team),m=>line(h(m.opponent),result(m))+attribution(m))
}
function eventDetail(e){
 const p=get(d.places,e.place),id=e.id
 let commands=''
 if(!e.cancelled){
  if(admin)commands=btn('event:'+e.call+':'+id,'変更')+(!finished(e)?btn('invite:'+id,'追加招集'):'')+(e.date<=today()&&e.matches.length?btn('score:'+id,'得点登録','red'):'')

 }
 const members=participants(e)
 const noteBlock=(title,value)=>value?'<div class="brief"><b>'+title+'</b>'+note(value)+'</div>':''
 const fixtures=map(e.matches,m=>'<div class="game"><time>'+h(m.start||'未定')+(m.end?'〜'+h(m.end):'')+'</time><b>'+h(m.opponent)+'</b>'+(m.score?'<strong>'+result(m)+'</strong>':finished(e)?small('未登録'):'')+(m.score&&total(m.score)?'<div>'+map(Object.entries(m.score).filter(([i,n])=>i!=='against'&&n),([i,n])=>scoreName(i)+(n>1?' ×'+n:'')+'　')+'</div>':'')+attribution(m)+'</div>')
 return '<div class="sheet"><div class="where">'+btn('venue:'+p.id,place(p.id)+' ›','link')+address(p)+'</div>'+
  '<div class="timing">'+map([['集合',e.meet],['解散',e.end],['参加',members.length+'人']],([k,v])=>'<div>'+small(k)+'<b>'+h(v||'未定')+'</b></div>')+'</div>'+
  noteBlock('連絡',e.comment)+
  (e.squads?'<div class="cups">'+cupResults(e)+'</div>':fixtures?'<div class="games">'+fixtures+'</div>':small(finished(e)?'結果待ち':'対戦表は後日掲載'))+
  '<div class="who"><h3>'+(e.squads?'結果から確認できた参加者':'参加メンバー')+'</h3>'+roster(members)+'</div>'+
  (admin&&!finished(e)&&!e.cancelled&&extras(e).length?'<div><h3>追加招集中</h3>'+roster(extras(e))+'</div>':'')+
  (e.uniform||notices(e)?'<div class="kit">'+noteBlock('ユニフォーム',e.uniform)+noteBlock('注意事項',notices(e))+'</div>':'')+
  pictures(e.images)+(commands?foot(commands):'')+'</div>'
}
const active=()=>d.members.filter(m=>m.status==='在籍')
const gradeText=m=>m.birth?grade(m.birth)+'年':'学年未設定'
const players=(list,ids)=>'<div class="players">'+map(list,m=>checkBox('players',m.id,person(m.id),ids.includes(m.id)))+'</div>'
function slot(s={}){
 return '<fieldset>'+line(input('date','候補日',s.date||'','date'),btn('drop',erase,'erase'))+pair(input('start','集合',s.start||'09:00','time'),input('end','解散',s.end||'15:00','time'))+'</fieldset>'
}
function updateCount(){
 const n=all('#edit [name=players]:checked').length,need=Number($('#edit [name=need]')?.value)
 const badge=$('#count')
 if(!badge)return
 badge.className=n<need?'danger':'ok'
 badge.textContent=n+'人 ・ '+(!need?'無制限':'必要'+need+'人（'+(n<need?'あと'+(need-n)+'人':n===need?'過不足なし':'＋'+(n-need)+'人')+'）')
}
function callEdit(id){
 const c=get(d.calls,id)||{},list=d.members.filter(m=>m.status==='在籍'||c.players?.includes(m.id))
 if(!d.places.length)return show('招集設定',btn('place','最初に場所を登録してください','wide'))
 show('招集設定',form('call',id,input('name','招集名',c.name)+select('place','場所',d.places,c.place)+
 pair(input('deadline','回答期限',c.deadline||today(),'date'),select('need','必要人数',[...Array.from({length:20},(_,j)=>({id:j+1,name:(j+1)+'人'})),{id:0,name:'無制限'}],c.need>20?0:c.need??8,''))+
 '<div id="slots">'+map(c.slots||[{}],slot)+'</div>'+btn('addDate','＋ 候補日を追加','wide')+
 '<h2 class="countTitle">招集メンバー<span id="count" aria-live="polite"></span></h2><div class="grades">'+map([1,2,3,4,5,6],n=>btn('grade:'+n,n+'年'))+'</div>'+small('学年で選択・解除した後、個別に調整できます。')+
 players(list,c.players||[])+(id?note('会場変更で全回答、日時変更で該当日の回答がリセットされます。'):'')))
 updateCount()
}
function photoInput(x){
 attachments=[...(x.images||[])]
 return label('画像資料（5枚まで）','<input type="file" accept="image/*" multiple id="files">')+caution('顔や名札、名簿、連絡先が写っていないか確認してください。会場案内や対戦表は個人情報を隠してから添付してください。')+'<div id="previews"></div>'
}
function previews(){
 $('#previews').innerHTML=map(attachments,(i,k)=>btn('detach:'+k,'<img src="'+src(i)+'" alt="添付">'+erase))
}
const byKind=k=>d.templates.filter(t=>(t.kind||'notice')===k)
function finishTime(t){
 if(!t)return ''
 const [hh,mm]=t.split(':').map(Number),end=hh*60+mm+20
 if(end>=1440)return ''
 return [Math.floor(end/60),end%60].map(n=>String(n).padStart(2,'0')).join(':')
}
function match(m={}){
 const kick=m.start??($('#edit [name=meet]')?.value||'')
 const opponents=[...new Set([...byKind('opponent').map(x=>x.name),...d.events.flatMap(e=>e.matches.map(x=>x.opponent))])].map(name=>({name,id:name}))

 const req=m.id&&!m.end?'':'required'
 return '<fieldset class="match" data-key="'+(m.id||'')+'">'+(m.stage?small((m.team==='red'?'赤 ':'青 ')+m.stage):'')+
 line(m.score?input('opponent','対戦相手',m.opponent,'text','readonly'):select('opponentPick','対戦相手',opponents,m.opponent,'選択または直接入力'),m.score?'確定済':btn('drop',erase,'erase'))+
 (m.score?'':input('opponent','相手名を編集',m.opponent,'text','required placeholder="直接入力もできます"'))+
 pair(input('kick','開始',kick,'time',m.stage?'':'required'),input('finish','終了',m.id?m.end||'':finishTime(kick),'time',req))+'</fieldset>'
}
function eventEdit(cid,id){
 const c=get(d.calls,cid),e=get(d.events,id)||{}
 const slots=candidates(c),max=Math.max(...slots.map(s=>s.n))
 const s=slots.find(x=>x.date===e.chosen)||slots.find(x=>x.n===max)
 const options=map(slots,x=>`<label class="choice ${x.n===max&&max?'best':''}"><input type="radio" name="chosen" value="${x.date}" ${s.date===x.date?'checked':''}><span>${x.n===max&&max?'<small>第一候補</small>':''}${option(x,c)}</span></label>`)
 show(id?'試合設定':'イベント設定',form('event',id,
  '<h2>'+h(c.name)+'</h2>'+place(c.place)+'<input type="hidden" name="call" value="'+cid+'">'+
  (id?input('date','開催日',e.date,'date')+input('chosen','',e.chosen,'hidden'):options)+
  (e.invitees?'<h3>当日の出席者</h3>'+map(e.invitees,j=>checkBox('attended',j,person(j),e.players.includes(j))):'')+
  '<div id="automatic"></div>'+pair(input('meet','集合',e.meet??s.start,'time',e.squads?'':'required'),input('end','解散',e.end??s.end,'time',e.squads?'':'required'))+
  area('comment','変更連絡・コメント',e.comment)+
  '<h2>試合</h2>'+
  '<div id="matches">'+map(e.matches||[],match)+'</div>'+btn('addMatch','＋ 試合を追加','wide')+small('対戦表が未定なら、後から追加できます。')+
  '<h2>ユニフォーム・試合注意</h2>'+select('uniformPick','ユニフォームを選んで追記',byKind('uniform'),'','選択または下に直接入力')+area('uniform','ユニフォーム・補足',e.uniform)+
  select('template','試合注意テンプレを選んで追記',byKind('notice'),'','直接入力')+noticeField(e)+photoInput(e),id?'変更を保存':'イベントを確定')+
  (id?btn('cancel:'+id,'イベントを取り消す','wide danger'):''))
 previews()
 $('#automatic').innerHTML=roster(id?participants(e):c.players.filter(i=>c.answers[i]?.[s.date]==='○'))
}
const notices=t=>[t.one,t.two].filter(Boolean).join('\n')
const noticeField=t=>label('注意事項','<textarea name="one" rows="5" maxlength="10000">'+h(notices(t))+'</textarea>')+privacy
const kindLabels={notice:'試合注意',opponent:'対戦相手',uniform:'ユニフォーム'}
function directory(type,id,kind='notice'){
 const loc=type==='place',data=loc?d.places:byKind(kind),x=get(data,id)||{}
 const fields=loc?input('name','場所名',x.name)+input('address','住所',x.address)+
 photoInput(x)+small('画像の削除は保存すると反映されます。')+
 (id?venue({...x,images:[]}):''):
 input('kind','',kind,'hidden')+input('name',kind==='opponent'?'対戦相手名':kind==='uniform'?'ユニフォーム名':'タイトル',x.name)+
 (kind==='notice'?noticeField(x):kind==='uniform'?area('one','シャツ・パンツ・ソックスなど',x.one):'')
 const target=loc?'place':'template:'+kind
 show(loc?'場所の登録':kindLabels[kind]+'テンプレ',form(type,id,fields)+
 '<h2>登録済み</h2>'+map(data,x=>btn(target+':'+x.id,h(x.name)+' ›','wide'))+(id?btn(target,'＋ 新規登録','wide'):''),loc?'':'template')
 if(loc)previews()
}
function memberEdit(id){
 const m=get(d.members,id)||{}
 show('選手登録',form('member',id,input('name','ニックネーム',m.name)+naming+select('birth','生年・区分',Array.from({length:18},(_,j)=>Number(today().slice(0,4))-j).flatMap(y=>[{id:y+'-01',name:y+'年 1〜3月'},{id:y+'-04',name:y+'年 4〜12月'}]),m.birth?m.birth.slice(0,4)+(m.birth.slice(5)<'04'?'-01':'-04'):'')+
 select('family','家族（兄弟は同じ家族を選択）',d.families.map(x=>({id:x.id,name:x.name})),m.family)+
 btn('family','家族グループの作成・家族名の変更','wide')+select('status','在籍区分',['在籍','退団','卒団'].map(id=>({id,name:id})),m.status||'在籍','')))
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
 '招集設定':'場所はホーム下部で登録します。候補日ごとに集合・解散時間を設定します。必要人数は1〜20人または無制限です。学年を押すと一括選択でき、個別に調整できます。保存後は対象家庭に回答欄が出ます。',
 'イベント設定':'○が最多の日を第一候補として表示します。日付を確定すると○の選手が参加者になり、招集回答が終了します。対戦相手は後で追加できます。',
 '試合設定':'集合・解散と各試合の開始・終了を設定します。注意テンプレは選ぶたびに追記されます。試合を追加して保存すると当日から得点を登録できます。取消はランキングからも除外します。',
 '選手登録':'家族と生まれた年の区分を選びます。4月に学年が切り替わります。兄弟は同じ家族にしてください。退団・卒団後も記録は残ります。',
 '未回答者メッセージ作成':'文面を編集してOKでコピーします。LINEに貼り付けて送信してください。',
 '家族のパスワード':'ユーザー名とパスワードをまとめてコピーできます。閉じると再表示できません。',
 '選手一覧':'行を押すと学年や家族を変更できます。体験版の名簿読込はこの端末内だけに適用されます。',
 '場所の登録':'下の登録済み会場を押して編集します。地球アイコンから地図を開けます。住所から位置を特定できた場合は開催15日前から予報も表示します。',
 '場所の詳細':'地球アイコンでGoogleマップを開きます。集合場所は管理者の案内を確認してください。',
 'テンプレ':'試合注意・対戦相手・ユニフォームを登録すると、イベント設定と試合設定から選べます。',
 '対戦相手テンプレ':'チーム名を登録し、試合ごとに対戦相手テンプレから選びます。直接入力もできます。',
 'ユニフォームテンプレ':'名前と色・着用方法を登録し、イベント設定で選びます。利用者にはイベント詳細に表示されます。',
 '試合注意テンプレ':'タイトルと注意事項を登録します。試合設定で選ぶたびに末尾に追記します。登録済みイベントには変更が反映されません。',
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
 '子どもの招集を押し、全日程で○参加・▲未定・×不参加を選んで保存します。「あと」は必要人数までの不足数です。追加招集は一覧の「参加」「不参加」で回答します。イベントの行で参加者や結果、場所名で会場写真、地球マークで地図を開けます。欠席連絡はLINEでお願いします。')
 popup.innerHTML='<article><h2>HELP ・ '+h(context||'ホーム')+'</h2>'+note(message)+(!context&&d?small('天気予報は開催15日前から。提供 Open-Meteo（CC BY 4.0）'):'')+'<button type="button" class="red wide">閉じる</button></article>'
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
  return (d.me.id==='FAMILY1'?btn('keys','家族のログイン情報を発行','wide'):'')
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
  case 'reload':return location.reload()
  case 'terms':return show('利用規約・免責事項',termsText())
  case 'accept':{
   const r=await api('accept',{version:TERMS_VERSION,agree:true})
   d=r.team;rev=r.rev;mode=d.me.admin?'choose':'family'
   reset();render();return
  }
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
  case 'pushMenu':case 'pushOn':case 'pushOff':case 'pushTest':return pushButton(a)
  case 'profile':return show(h(d.me.name),note((admin?'管理者':'利用者'))+(demo?'':btn('pushMenu','通知設定','wide'))+btn('logout','ログアウト','wide'))
  case 'logout':
   Object.values(cache).forEach(x=>URL.revokeObjectURL(x));cache={}
   if(!demo){await api('logout');pushOwner='';pushLink='';if(d&&pushHint()==='on')setHint('')}
   storage.put('demo','');storage.put('mode','');reset();d=null;admin=false;mode=null;render();return
  case 'refresh':await read();chosen='';render();return toast('更新しました')
  case 'pick':case 'focus':return toggle(i,v,a==='focus')
  case 'venueWeather':{
   const w=demo?{code:1,hi:14,lo:5}:(await api('venue-weather',{place:i})).weather
   el.textContent=w?'今日の天気　'+weather({date:today()},w):'再取得する'
   if(!w)toast('天気を取得できませんでした')
   return
  }
  case 'venue':{
   const p=get(d.places,i)
   return show('場所の詳細','<h2>'+h(p.name)+'</h2>'+venue(p)+(p.lat?btn('venueWeather:'+i,'今日の天気を確認','wide'):''))
  }
  case 'close':return modal.close()
  case 'call':return callEdit(i)
  case 'member':return memberEdit(i)
  case 'keys':return show('家族別パスワード',map(d.families.filter(x=>d.sharedTest||x.id!=='FAMILY1'),x=>btn('issue:'+x.id,familyLabel(x)+(x.id===d.me.id?'（自分）':''),'wide')))
  case 'issue':
   if(await ask((i===d.me.id?'この端末もログアウトします。発行後に必ずコピーしてください。':'')+get(d.families,i).name+' のパスワードを発行しますか？ 以前のパスワードとログインは無効になります。'))return save({action:'issue',id:i})
   return
  case 'family':return show('家族グループ',form('family','',input('name','家族名（ログインに使用）')+naming+checkBox('manager','1','管理権限を付与する'),'家族を作成')+'<h2>家族名の変更</h2>'+map(d.families,x=>btn('rename:'+x.id,h(x.name),'wide')))
  case 'rename':return show('家族名の変更',form('rename',i,input('name','家族名（ログインに使用）',get(d.families,i).name)+naming))
  case 'place':return directory(a,i)
  case 'template':return i?directory(a,v,i):show('テンプレ',map(Object.entries(kindLabels),([key,title])=>btn('template:'+key,title+' ›','wide')))
  case 'list':{
   const groups=[...new Set(d.members.map(m=>grade(m.birth)))].sort((a,b)=>b-a)
   return show('選手一覧',btn('member','＋ 選手登録','wide')+map(groups,g=>{
    const group=d.members.filter(m=>grade(m.birth)===g)
    return '<section class="gradeGroup"><h3>'+gradeText(group[0])+'<small>'+group.length+'人</small></h3><div>'+map(group,m=>btn('member:'+m.id,plain(m.id)+'<span class="parent">('+familyLabel(get(d.families,m.family))+')</span>'+(m.status==='在籍'?'':small(h(m.status))),'memberTile'))+'</div></section>'
   })+rosterImport())
  }
  case 'rank':return show('年度得点ランキング','<h2>'+fy(today())+'年度</h2>'+small('4月から翌年3月まで ・ 自軍選手のみ')+
   (map(d.rank,([i,n],j)=>box(line((d.rank.findIndex(x=>x[1]===n)+1)+'位　'+person(i),'<b>'+n+' 点</b>')))||empty('得点記録なし')))
  case 'grade':{
   const boxes=all('[name=players]').filter(x=>grade(get(d.members,x.value).birth)===+i)
   if(!boxes.length)return toast('この学年の在籍選手はいません')
   const on=boxes.some(x=>!x.checked)
   boxes.forEach(x=>x.checked=on);updateCount();return
  }
  case 'copy':{
   const names=todo(c).map(playerName).join('、')
   const message=['【'+c.name+'】出欠確認',c.slots.map(s=>dt(s.date)+' '+s.start+'〜'+s.end).join('、'),'回答期限：'+dt(c.deadline),'未回答：'+names+' さん',rest(c.deadline)<0?'期限を過ぎたので、出欠をLINEでお知らせください。':'お手数ですが、ボンバーズアプリから出欠の回答をお願いします。'].join('\n')
   return show('未回答者メッセージ作成','<textarea id="copyText" aria-label="メッセージ" rows="9">'+h(message)+'</textarea>'+privacy+small('編集できます。OKでコピーします。送信はしません。')+btn('sendCopy','OK','wide red'))
  }
  case 'sendCopy':{
   const field=$('#copyText')
   try{await navigator.clipboard.writeText(field.value)}
   catch{field.focus();field.select();return toast('長押ししてコピーしてください')}
   modal.close();toast('コピーしました');return
  }
  case 'addDate':return $('#slots').insertAdjacentHTML('beforeend',slot({start:all('#slots [name=start]').at(-1)?.value,end:all('#slots [name=end]').at(-1)?.value}))
  case 'addMatch':return $('#matches').insertAdjacentHTML('beforeend',match())
  case 'drop':return el.closest('fieldset').remove()
  case 'event':return eventEdit(i,v)
  case 'detach':attachments.splice(+i,1);return previews()
  case 'invite':{
   const list=active().filter(m=>![...e.players,...e.extra].includes(m.id))
   return show('追加招集',list.length?form('invite',i,note(e.name+'　'+dt(e.date))+players(list,[]),'追加招集を送る'):empty('追加できる在籍選手はいません'))
  }
  case 'yes':case 'no':
   if(await ask(playerName(v)+'の回答を「'+(a==='yes'?'参加':'不参加')+'」で確定しますか？変更はLINEでご連絡ください'))return save({action:'extraReply',id:i,player:v,value:a==='yes'?'参加':'不参加'})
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
document.addEventListener('input',e=>{
 if(e.target.name?.startsWith('note_'))e.target.setCustomValidity([...e.target.value].length>20?'コメントは20文字以内で入力してください':'')
 if(e.target.closest('.counter'))sum()
 if(e.target.name==='kick')e.target.closest('.match').querySelector('[name=finish]').value=finishTime(e.target.value)
})
document.addEventListener('change',e=>{
 const x=e.target,f=x.form
 if(x.id==='import')return task(async()=>{
  const file=x.files[0];if(!file)return
  if(file.size>8192)throw Error('名簿ファイルを確認してください')
  const data=JSON.parse(await file.text())
  if(data.format!=='bbs19')throw Error('名簿ファイルを確認してください')
  if(!offline)return
  db??=trial()
  privateNames(db,data.names)
  storage.put('names19',JSON.stringify(data.names))
  if(d){sample();modal.close();render();await click("list")}else render()
  toast(storage.get('names19')?'この端末に名簿を保存しました':'今回のみ読み込みました')
 })
 if(x.name==='players'||x.name==='need')updateCount()
 if(x.name==='kick')x.closest('.match').querySelector('[name=finish]').value=finishTime(x.value)
 if(x.name==='opponentPick'){
  const input=x.closest('.match').querySelector('[name=opponent]')
  input.value=x.value
  if(!x.value)input.focus()
  return
 }
 if(x.name==='uniformPick'){
  const t=get(d.templates,x.value)
  if(!t)return
  const field=f.elements.uniform
  field.value=[field.value,t.name,t.one,t.two].filter(Boolean).join('\n')
  x.value=''
  return
 }
 if(x.name==='template'){
  const t=get(d.templates,x.value)
  if(t){
   f.elements.one.value=[f.elements.one.value,notices(t)].filter(Boolean).join('\n')
   x.value=''
  }
 }
 if(x.name==='chosen'){
  const c=get(d.calls,f.elements.call.value),s=c.slots.find(s=>s.date===x.value)
  f.elements.meet.value=s.start;f.elements.end.value=s.end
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
   b.slots=fd.getAll('date').map((date,k)=>({date,start:fd.getAll('start')[k],end:fd.getAll('end')[k]}))
  }
  if(action==='family'){b.manager=fd.has('manager');b.code=uid().toUpperCase()}
  if(action==='answer'){
   b.answers={}
   const c=get(d.calls,id)
   const i=f.dataset.child
   b.answers[i]=Object.fromEntries(c.slots.map(s=>[s.date,fields[i+'_'+s.date]]))
   b.comments={[i]:Object.fromEntries(c.slots.map(s=>[s.date,fields['note_'+i+'_'+s.date]]))}
  }
  if(action==='event'||action==='place')b.images=attachments
  if(action==='event'){
   if(!id)b.date=b.chosen
   if(get(d.events,id)?.invitees)b.attended=fd.getAll('attended')
   b.matches=all('.match').map((r,k)=>({id:r.dataset.key,start:fd.getAll('kick')[k],end:fd.getAll('finish')[k],opponent:fd.getAll('opponent')[k]}))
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
// Keep a family's open page current without discarding a partially filled answer.
let checking=false
async function syncInvites(){
 if(checking||demo||!d||mode!=='family'||admin||busy||document.hidden||modal.open)return
 checking=true
 const current=d,from=rev
 try{
  const res=await fetch('/api/changes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rev:from,termsVersion:TERMS_VERSION}),signal:AbortSignal.timeout(4500)})
  const x=await res.json()
  if(current!==d||rev!==from||busy||admin||modal.open)return
  if(res.status===401){d=null;chosen='';render();return}
  if(x.termsRequired)return requireTerms(x.termsRequired)
  if(!res.ok||!x.team||document.activeElement?.classList.contains('replyNote'))return
  const changed=d.calls.find(c=>chosen.startsWith('c:'+c.id+'_'))
  const next=changed&&get(x.team.calls,changed.id)
  const keep=next&&next.place===changed.place&&JSON.stringify(next.slots)===JSON.stringify(changed.slots)
  const draft=keep?all('.opened input[type=radio]:checked').filter(el=>!el.defaultChecked).map(el=>[el.name,el.value]):[]
  const notes=new Map(keep?all('.opened .replyNote').filter(el=>el.value!==el.defaultValue).map(el=>[el.name,el.value]):[])
  const historyOpen=$('.history')?.open
  d=x.team;rev=x.rev;d.weather=current.weather
  if(chosen&&!$('#r'+chosen.slice(2)))chosen=''
  render()
  if(historyOpen){$('.history').open=true;loadPast()}
  for(const el of all('.opened .replyNote'))if(notes.has(el.name)){el.value=notes.get(el.name);el.dispatchEvent(new Event('input',{bubbles:true}))}
  for(const el of all('.opened input[type=radio]'))if(draft.some(([n,v])=>el.name===n&&el.value===v))el.checked=true
 }catch{}finally{checking=false}
}
if(!offline){
 setInterval(syncInvites,5000)
 document.addEventListener('visibilitychange',syncInvites)
 window.addEventListener('pageshow',syncInvites)
}
task(boot)
