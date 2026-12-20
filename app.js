import {initial,view,change,ended} from './worker.js'
const API='https://soccer-api.hideo-mizutani.workers.dev'
const $=s=>document.querySelector(s)
const app=$('#app')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const each=(a,f)=>a.map(f).join('')
const get=(a,i)=>a.find(x=>x.id===i)
const day=(n=0)=>new Date(Date.now()+32400000+n*86400000).toISOString().slice(0,10)
const date=s=>s.slice(5).replace('-','/')+' ('+'日月火水木金土'[new Date(s+'T00:00:00').getDay()]+')'
const yearOf=s=>s.slice(0,4)
const grade=m=>m.year?Number(yearOf(day()))-(day().slice(5)<'04-01'?1:0)-m.year+1:0
const title={games:'試合',members:'選手',families:'家族',accounts:'アカウント',places:'会場'}
const icons={
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 games:'M3 5h18v16H3ZM7 3v5m10-5v5M3 11h18M8 16h2m4 0h2',
 score:'M7 4h10v6a5 5 0 0 1-10 0ZM7 6H3q0 6 5 6m9-6h4q0 6-5 6m-4 3v5m-4 1h8',
 members:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21a7 7 0 0 1 14 0m0-17q6 4 0 8m1 3q4 1 4 6',
 pin:'M12 22Q4 14 4 10a8 8 0 0 1 16 0q0 4-8 12M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 sync:'M20 10a8 8 0 1 0-1 7m1-13v6h-6',
 pitch:'M3 3h18v18H3ZM3 12h18M9 3v3h6V3m-6 18v-3h6v3M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`
const btn=(act,label,cls='')=>`<button type="button" class="${cls}" data-do="${esc(act)}">${label}</button>`
const empty=s=>`<p class="empty">${s}</p>`
const field=(label,name,value='',type='text',attrs='')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`
const choose=(label,name,list,v,first='選択してください')=>`<label>${label}<select name="${name}"><option value="">${first}</option>${each(list,x=>`<option value="${x.id}" ${x.id===v?'selected':''}>${esc(x.name)}</option>`)}</select></label>`
const dialog=document.createElement('dialog')
const notice=document.createElement('output')
document.body.append(dialog,notice)
let timer
function toast(s){(dialog.open?dialog:document.body).append(notice);notice.textContent=s;clearTimeout(timer);timer=setTimeout(()=>notice.textContent='',4500)}
let token=sessionStorage.bbs12||'',d,rev,tab='home',section='members',filter='予定',year=yearOf(day()),detail='',demo,busy=false
const urls=new Map()
function clearPhotos(){urls.forEach(v=>URL.revokeObjectURL(v));urls.clear()}
function startDemo(){
  demo=initial({users:[{id:'a',name:'青木',role:'general'},{id:'b',name:'森',role:'general'}],
    members:['ヒナタ','ユウ','ソラ'].map((nickname,i)=>({id:i+1,nickname,userId:i===2?'b':'a',entranceYear:yearOf(day())-3+i})),
    games:['秋季リーグ 第3節','交流戦 vs 港FC','ジュニアカップ'].map((name,i)=>({name,id:i,date:day([-4,2,8][i]),startTime:'09:00',endTime:'12:00',
    place:i===2?'中央公園':'河川敷グラウンド',callMemberIds:i===2?[]:[1,2,3],notes:'北側入口に集合。飲み物を持参してください。',matches:i?[]:[{scorers:[1,1,3]}]}))})
  demo.accounts[0].family=demo.families[0].id
  demo.games[1].replies[demo.members[2].id]='参加'
  rev=1;token='demo';d=view(demo,demo.accounts[0]);render()
}
async function request(path,body){
  const r=await fetch(API+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,
    ...(body instanceof Blob||!body?{}:{'Content-Type':'application/json'})},body:body instanceof Blob?body:JSON.stringify(body)})
  if(!r.ok){
    const msg=(await r.json().catch(()=>({}))).error
    if(r.status===401)logout()
    if(r.status===409){dialog.close();await sync();render();throw Error('別の更新があったので再読込しました。もう一度操作してください')}
    throw Error(msg||'v12の接続先を確認してください')
  }
  return body?r.json():r.blob()
}
async function sync(b={action:'read'},path='/team'){
  let r
  if(demo){
    const next=structuredClone(demo),u=get(next.accounts,d.me.id)
    const issued=b.action==='read'?null:await change(next,u,b)
    demo=next;r={team:view(next,u),rev:rev+1,issued}
  }else{
    r=await request(path,{...b,rev})
    if(!r.team)throw Error('v12のWorkerが未設定です')
    sessionStorage.bbs12=token
  }
  d=r.team;rev=r.rev
  return r.issued
}
async function run(f){
  if(busy)return
  busy=true;document.body.classList.add('busy')
  try{await f()}catch(e){toast(e.message==='Failed to fetch'?'通信できません。接続先を確認してください':e.message)}
  finally{busy=false;document.body.classList.remove('busy')}
}
function logout(){
  clearPhotos();delete sessionStorage.bbs12
  token='';demo=d=null;tab='home';detail='';section='members';dialog.close();render()
}
function login(){
  return `<main class="login"><div class="hero"><small>BBS　/　MATCH DAY</small><h1>試合管理</h1>招集・参加回答・得点</div>
  <form id="login" class="card"><h2>ログイン</h2>${field('アカウントキー','token','','password','required autocomplete="current-password"')}
  <button class="primary full">ログイン</button><details><summary>運営の初回設定</summary><label class="check"><input type="checkbox" name="setup">初回のみDBを初期化（既存データは保持）</label></details></form>
  ${btn('demo','サンプルで試す →','full')}<p>デモの変更はこの画面を閉じると消えます。</p></main>`
}
const nameOf=i=>esc(get(d.members,i)?.name||'未登録')
const past=g=>ended(g)
const active=g=>!past(g)&&g.deadline>=day()
const mine=g=>g.called.filter(i=>get(d.members,i)?.family===d.me.family)
const pending=g=>active(g)&&mine(g).some(i=>!g.replies[i])
const sorted=()=>[...d.games].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
function tag(g){
  const label=!g.called.length?'試合候補':past(g)?'終了':pending(g)?'未回答':'試合'
  return `<span class="tag t${label}">${label}</span>`
}
function gameRow(g){
  const venue=get(d.places,g.place)
  return btn('open:'+g.id,`<span class="cal">${date(g.date).slice(0,5)}<small>${date(g.date).slice(6)}</small></span>
  <span class="grow">${tag(g)} <small>${esc(g.start)}–${esc(g.end)}</small><strong>${esc(g.name)}</strong>
  <small>${esc(venue?.name||'会場未定')}${g.images.length||venue?.images.length?' ・ 画像あり':''}</small></span><span>›</span>`,'row match')
}
function home(){
  const upcoming=sorted().filter(g=>!past(g)),todo=upcoming.filter(pending),next=upcoming.find(g=>g.called.length)
  return `<div class="hero"><small>NEXT MATCH　 /　 次の試合</small>
    ${next?`<h1>${esc(next.name)}</h1><b>${date(next.date)}　${esc(next.start)}–${esc(next.end)}</b>
    <p>${icon('pin')}${esc(get(d.places,next.place)?.name||'会場未定')}</p>${btn('open:'+next.id,pending(next)?'参加を回答する →':'試合の詳細 →','lime')}`:'<h2>確定した予定はありません</h2>'}</div>
    <div class="stats">${each([['未回答',todo],['試合',upcoming.filter(g=>g.called.length)],['試合候補',upcoming.filter(g=>!g.called.length)]],([k,a])=>btn('filter:'+k,`<b>${a.length}</b>${k}`))}</div>
    <div class="line"><h2>${todo.length?'未回答の試合':'今後の予定'}</h2>${d.me.admin?btn('edit:games','＋ 試合','primary'):''}</div>
    ${each(todo.length?todo:upcoming,gameRow)||empty('予定はまだありません')}${todo.length?btn('filter:予定','すべての予定を見る','full'):''}`
}
const tabs=(list,current,action)=>`<div class="tabs">${each(list,([k,v])=>btn(action+':'+k,v,current===k?'on':''))}</div>`
function games(){
  const a=sorted().filter(g=>filter==='過去'?past(g):!past(g)&&(filter==='予定'||(filter==='試合候補'?!g.called.length:filter==='未回答'?pending(g):g.called.length)))
  if(filter==='過去')a.reverse()
  let month=''
  return `<div class="line"><h2>試合一覧</h2>${d.me.admin?btn('edit:games','＋ 試合','primary'):''}</div>
  ${tabs(['予定','未回答','試合','試合候補','過去'].map(x=>[x,x]),filter,'filter')}
  ${each(a,g=>{const m=g.date.slice(0,7),h=m!==month?'<h3>'+esc(m.replace('-','年'))+'月</h3>':'';month=m;return h+gameRow(g)})||empty('該当する試合はありません')}`
}
const pics=ids=>`<div class="pics">${each(ids,i=>btn('zoom:'+i,`<img data-src="${i}" alt="画像を拡大">`))}</div>`
async function loadPics(){
  for(const el of document.querySelectorAll('img[data-src]')){
    const i=el.dataset.src
    try{
      if(!urls.has(i)&&!demo){
        const t=token,blob=await request('/photo/'+i)
        if(t!==token||!el.isConnected)continue
        urls.set(i,URL.createObjectURL(blob))
      }
      if(urls.has(i))el.src=urls.get(i)
    }catch{el.alt='再読込してください'}
  }
}
function gameDetail(g){
  const p=get(d.places,g.place),admin=d.me.admin
  return `<div class="line">${btn('back','‹ 戻る')}${admin?btn('edit:games:'+g.id,'編集・招集','primary'):''}</div>
  <div class="card">${tag(g)}<h2>${esc(g.name)}</h2><b>${yearOf(g.date)}年 ${date(g.date)}　${esc(g.start)}–${esc(g.end)}</b>
  <p class="note">${esc(g.notes)}</p>${pics(g.images)}</div>
  ${!g.called.length?empty('招集が確定するまで、全家族に候補として表示されます。'):`
  <div class="card"><h2>参加回答　${g.called.filter(i=>g.replies[i]==='参加').length} / ${g.called.length} 人参加</h2>
  <small>${active(g)?'回答期限 '+esc(g.deadline)+'（試合終了まで）':'回答締切済み'}</small>
  ${each(g.called,i=>`<div class="person"><div class="line"><b>${nameOf(i)}</b><small>${esc(g.replies[i]||'未回答')}</small></div>
  ${active(g)?tabs(['参加','保留','不参加'].map(x=>[x,x]),g.replies[i],'reply:'+i):''}</div>`)}</div>`}
  <div class="card"><h2>${icon('pin')}${esc(p?.name||'会場未定')}</h2><p>${esc(p?.address)}</p>
  ${p?.address?`<a target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.address)}">地図を開く ↗</a>`:''}${pics(p?.images||[])}</div>
  ${past(g)&&g.called.length?`<div class="line"><h2>得点履歴</h2>${admin?btn('goal:'+g.id,'＋ 得点','primary'):''}</div>${historyRows(d.scores.filter(s=>s.game===g.id))}`:''}
  ${admin?btn('remove:'+g.id,'試合を削除','danger'):''}`
}
function historyRows(rows){
  return each([...rows].reverse(),s=>`<div class="card"><div class="line"><b>${esc(s.name)}　${s.count}点</b>${s.voided?'取消済':d.me.admin?btn('void:'+s.id,'取消','danger'):''}</div>
  ${esc(s.title)}<small>登録　${esc(s.by)} ・ ${s.at?new Date(s.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}):'日時不明'}</small></div>`)||empty('得点はまだありません')
}
function scores(){
  const years=[...new Set([yearOf(day()),...d.games.map(g=>yearOf(g.date))])].sort().reverse()
  if(!years.includes(year))year=years[0]
  const list=d.games.filter(g=>yearOf(g.date)===year),rows=d.scores.filter(s=>get(list,s.game)),totals=new Map()
  rows.filter(s=>!s.voided).forEach(s=>totals.set(s.player,(totals.get(s.player)||0)+s.count))
  return `<div class="line"><h2>年間得点</h2><select aria-label="集計年" id="year">${each(years,y=>`<option value="${y}" ${y===year?'selected':''}>${y}年</option>`)}</select></div>
  <p>試合日基準 ・ 1〜12月 ・ ${d.me.admin?'チーム全体':'自分の家族'}</p>
  ${each([...totals].sort((a,b)=>b[1]-a[1]),([i,n],j)=>`<div class="row"><b class="rank">${j+1}</b><b class="grow">${nameOf(i)}</b><strong>${n} 点</strong></div>`)}
  ${d.me.admin?'<h3>得点を登録する試合</h3>'+ (each(list.filter(g=>past(g)&&g.called.length).sort((a,b)=>b.date.localeCompare(a.date)),g=>btn('goal:'+g.id,esc(g.date)+'　'+esc(g.name)+' ＋','row'))||empty('終了した試合がありません')):''}
  <h3>登録履歴</h3>${historyRows(rows)}`
}
function members(){
  const admin=d.me.admin
  return `${tabs((admin?['members','families','accounts','places']:['members','families','accounts']).map(k=>[k,title[k]]),section,'section')}
  <div class="line"><h2>${title[section]}　${d[section].length}</h2>${admin?btn('edit:'+section,'＋ 登録','primary'):''}</div>
  ${each(d[section],x=>btn(admin?'edit:'+section+':'+x.id:'none',`<span class="grow"><b>${esc(x.name)}</b>
  <small>${esc(section==='places'?x.address:section==='families'?d.members.filter(m=>m.family===x.id).map(m=>m.name).join('・'):
    (get(d.families,x.family)?.name||'所属なし')+'　'+(section==='accounts'?(x.admin?'管理者':'一般'):(grade(x)>0?grade(x)+'年':'学年未設定')))}</small></span>${admin?'›':''}`,'row'))||empty('まだ登録されていません')}
  ${admin?'<p>家族を作成し、選手とアカウントに同じ家族を指定します。会場もここで登録できます。</p>':''}`
}
function render(){
  if(!d){app.innerHTML=login();return}
  if(!d.me.admin && section==='places')section='members'
  const g=get(d.games,detail)
  if(!g)detail=''
  app.innerHTML=`<header><b>${icon('pitch')} BBS</b>${demo?btn('switch',d.me.admin?'デモ ▸ 家族へ':'デモ ▸ 運営へ','lime'):''}
  ${btn('user',esc(d.me.name),'username')}${btn('refresh',icon('sync')+'<span class="sr">再読込</span>')}</header>
  <main>${g?gameDetail(g):({home,games,score:scores,members})[tab]()}</main>
  <nav>${each([['home','ホーム'],['games','試合'],['score','得点'],['members','メンバー']],([k,v])=>btn('tab:'+k,icon(k)+v,tab===k?'selected':''))}</nav>`
  loadPics()
}
function modal(heading,body){
  dialog.innerHTML=`<div class="line"><h2>${heading}</h2>${btn('close','閉じる')}</div>${body}`
  dialog.showModal();dialog.scrollTop=0
}
let images=[]
function previews(){
  $('#previews').innerHTML=each(images,(i,j)=>btn('detach:'+j,`<img data-src="${i}" alt="添付画像"> × 外す`))
  loadPics()
}
async function compress(file){
  if(file.size>25000000)throw Error('25MB以下の画像を選んでください')
  const bmp=await createImageBitmap(file)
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
function editor(kind,i){
  const x=get(d[kind],i)||{}, edit=!!x.id
  let body=field(title[kind]+'名','name',x.name,'text','maxlength="100" required')
  if(['members','accounts'].includes(kind)){
    body+=choose('家族グループ','family',d.families,x.family,'所属なし')
    if(kind==='members')body+=field('小学校入学年（西暦）','year',x.year||yearOf(day()),'number','required min="1990" max="2100"')
    else body+=`<label class="check"><input type="checkbox" name="admin" ${x.admin?'checked':''}>管理者権限</label><p>新規登録・家族変更・権限変更時にキーを発行します。</p>`+
      (edit && i!==d.accounts[0].id?btn('issue:'+i,'ログインキーを再発行'):'')
  }
  if(kind==='places')body+=field('住所・地図検索用','address',x.address)
  if(kind==='games'){
    body+=field('試合日','date',x.date||day(),'date','required')+
    '<div class="pair">'+field('開始','start',x.start||'09:00','time','required')+field('終了','end',x.end||'12:00','time','required')+'</div>'+
    field('回答期限','deadline',x.deadline||x.date||day(),'date','required')+
    choose('会場（メンバー → 会場で登録）','place',d.places,x.place,'未定')+
    `<label>集合・対戦相手・持ち物など<textarea name="notes" rows="3" maxlength="3000">${esc(x.notes)}</textarea></label>
    <h3>招集する選手</h3><p>選択なしで全家族に試合候補を公開。選択して保存すると招集が確定します。外した選手の回答は消えます。</p>
    ${btn('all','全員選択・解除')}${each(d.members,m=>`<label class="check"><input type="checkbox" name="called" value="${m.id}" ${x.called?.includes(m.id)?'checked':''}>${esc(m.name)}　${grade(m)}年</label>`)}`
  }
  images=[...(x.images||[])]
  if(['places','games'].includes(kind))body+='<label>画像（最大5枚）<input type="file" multiple accept="image/*" id="files"></label><div class="pics" id="previews"></div>'
  modal(title[kind]+(edit?'の編集':'の登録'),`<form id="editor" data-kind="${kind}" data-id="${i||''}">${body}<button class="primary full">保存する</button></form>`)
  if($('#previews'))previews()
}
function issued(t){
  modal('ログインキー','<p>この画面でのみ表示されます。本人に個別に渡してください。</p><input readonly id="issued" value="'+esc(t)+'">'+btn('copy','コピー','primary full'))
}
async function save(b){
  const t=await sync(b)
  dialog.close();render()
  if(t && b.id===d.me.id && !demo)sessionStorage.bbs12=token=t
  if(t)issued(t)
  else toast('保存しました')
}
document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='year'){year=el.value;render()}
  if(el.name==='date'&&!el.form.dataset.id)el.form.elements.deadline.value=el.value
  if(el.id==='files')run(async()=>{
    const files=[...el.files];el.value=''
    if(files.length+images.length>5)throw Error('画像は5枚までです')
    for(const f of files){
      const blob=await compress(f)
      const i=demo?crypto.randomUUID():(await request('/photo',blob)).id
      images.push(i);urls.set(i,URL.createObjectURL(blob));previews()
    }
  })
})
document.addEventListener('submit',e=>{
  e.preventDefault()
  run(async()=>{
    const form=e.target,fd=new FormData(form),b=Object.fromEntries(fd)
    if(form.id==='login'){
      token=b.token.trim()
      await sync({action:'read'},b.setup?'/setup':'/team');render()
    }else if(form.id==='editor'){
      const {kind,id}=form.dataset
      if(kind==='games' && !confirm(fd.has('called')?'選択した選手の招集を確定しますか？':'全家族に試合候補として表示しますか？'))return
      await save({...b,action:'save',kind,id,images,called:fd.getAll('called'),admin:fd.has('admin')})
    }else if(form.id==='goal')await save({...b,action:'score',game:form.dataset.game})
  })
})
dialog.oncancel=e=>{if(busy)e.preventDefault()}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]')
  if(!el)return
  const [a,i,v]=el.dataset.do.split(':')
  run(async()=>{
    switch(a){
      case 'demo':return startDemo()
      case 'switch':d=view(demo,demo.accounts[d.me.admin?1:0]);detail='';section='members';break
      case 'user':return modal(esc(d.me.name),'<p>'+(d.me.admin?'管理者':'一般')+'</p>'+btn('logout','ログアウト','full'))
      case 'logout':return logout()
      case 'close':return dialog.close()
      case 'copy':$('#issued').select();await navigator.clipboard.writeText($('#issued').value);return toast('コピーしました')
      case 'refresh':await sync();clearUnused();toast('更新しました');break
      case 'tab':tab=i;detail='';filter='予定';break
      case 'filter':tab='games';filter=i;detail='';break
      case 'section':section=i;break
      case 'open':detail=i;break
      case 'back':detail='';break
      case 'edit':return editor(i,v)
      case 'all':{
        const boxes=[...dialog.querySelectorAll('[name=called]')],on=boxes.some(x=>!x.checked)
        boxes.forEach(x=>x.checked=on);return
      }
      case 'detach':images.splice(Number(i),1);return previews()
      case 'zoom':modal('画像','<img class="zoom" data-src="'+i+'" alt="会場・試合資料">');return loadPics()
      case 'reply':return save({action:'reply',player:i,answer:v,game:detail})
      case 'goal':{
        const g=get(d.games,i)
        return modal('得点を登録',`<form id="goal" data-game="${i}"><b>${esc(g.name)}</b>${choose('選手','player',g.called.map(j=>get(d.members,j)))}${field('追加する得点','count',1,'number','min="1" max="99" required')}<p>登録者　${esc(d.me.name)}</p><button class="primary full">得点を登録</button></form>`)
      }
      case 'issue':case 'remove':case 'void':
        if(confirm(({issue:'以前のキーを無効にして再発行しますか？',remove:'試合と回答を削除しますか？',void:'この得点を取り消しますか？'})[a]))await save({action:a,id:i})
        return
      default:return
    }
    render();window.scrollTo(0,0)
  })
})
function clearUnused(){if(!demo)clearPhotos()}
render()
if(token)run(async()=>{await sync();render()})
