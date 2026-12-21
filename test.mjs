import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import worker from './worker.js'
const sql=new DatabaseSync(':memory:')
const env={FAMILY1_KEY:crypto.randomUUID(),DB:{
  prepare(query){
    const stmt=sql.prepare(query)
    let params=[]
    return {bind(...args){params=args;return this},all(){return {results:stmt.all(...params)}},first(){return stmt.get(...params)},run(){return {meta:stmt.run(...params)}}}
  },
  batch(stmts){return stmts.map(s=>s.run())}
}}
import {readFileSync} from 'node:fs'
import {TERMS_VERSION,apply,seed,project,grade,fy,today,participants,ranking,total} from './public/core.js'
sql.exec(readFileSync('schema.sql','utf8'))
env.FAMILY2_KEY=crypto.randomUUID()
let weatherCalls=0
globalThis.fetch=async url=>{if(url.includes('address-search'))return Response.json([{geometry:{coordinates:[139,35]}}]);weatherCalls++;return Response.json({daily:{weather_code:[1],temperature_2m_max:[10],temperature_2m_min:[4]}})}
let rev=0,team,auth=''
async function api(path,b={},status=200){
 const origin='https://bbs.test'
 const response=await worker.fetch(new Request(origin+'/api/'+path,{method:path.startsWith('image/')?'GET':'POST',
 headers:{Origin:origin,Cookie:auth},body:path.startsWith('image/')?undefined:b instanceof Uint8Array?b:JSON.stringify({adminMode:true,rev,...b})}),env)
 if(response.headers.get('set-cookie'))auth=response.headers.get('set-cookie').split(';')[0]
 if(response.ok&&path.startsWith('image/'))return new Uint8Array(await response.arrayBuffer())
 const r=await response.json()
 assert.equal(response.status,status,path+' '+JSON.stringify(r.error))
 if(r.termsRequired&&path==='login'&&!b.testGate)return api('accept',{version:r.termsRequired,agree:true})
 if(r.team){team=r.team;rev=r.rev}
 return r
}
await api('login',{family:'FAMILY1',pass:'A'},401)
const gate=await api('login',{family:'FAMILY1',pass:env.FAMILY1_KEY,testGate:true})
assert.deepEqual(gate,{termsRequired:TERMS_VERSION})
assert.deepEqual(await api('read'),gate)
await api('upload',new Uint8Array([255,216,255]),403)
await api('image/test',{},403)
await api('update',{},403)
await api('accept',{agree:true,version:'old'},400)
await api('accept',{agree:false,version:TERMS_VERSION},400)
await api('accept',{agree:true,version:TERMS_VERSION})
assert((await api('read')).team)
assert(!team.families[0].terms)
assert.equal(team.members.length,19)
const admin=auth
const img=new Uint8Array([255,216,255,2])
const {id:photo}=await api('upload',img)
await api('update',{action:'place',name:'多摩川',address:'東京',images:[photo]})
const place=team.places.at(-1).id
const slots=[0,1].map(n=>({date:today(n),start:'09:00',end:'14:00'}))
const call={action:'call',name:'親善試合',place,players:['p0','p1'],need:8,deadline:today(),slots}
await api('update',{...call,need:21},400)
await api('update',{...call,need:0})
const id=team.calls[0].id
const answer={action:'answer',id,answers:{p0:{[today()]:'○',[today(1)]:'×'}}}
await api('update',{...answer,comments:{p0:{[today()]:'あ'.repeat(21)}}},400)
await api('update',{action:'answer',id,comments:{p0:{[today()]:'あ'.repeat(20),[today(1)]:'後日確認'}},answers:{p0:{[today()]:'○',[today(1)]:'×'},p1:{[today()]:'△',[today(1)]:'○'}}})
await api('update',{action:'answer',id,answers:{p1:{[today()]:'×',[today(1)]:'○'}}})
assert.equal(team.calls[0].answers.p0[today()],'○')
assert.equal(team.calls[0].answers.p1[today()],'×')
await api('update',{...call,id,rev:1},409)
await api('update',{...call,id,slots:[slots[0],{...slots[1],start:'11:30'}]})
assert.equal(team.calls[0].answers.p0[today()],'○')
assert(!team.calls[0].answers.p0[today(1)])
assert.deepEqual(team.calls[0].comments.p0,{[today()]:'あ'.repeat(20)})
const checkTeam=structuredClone(team)
checkTeam.calls[0].players.push('p2')
assert.deepEqual(project(checkTeam,checkTeam.families[1],false).calls[0].comments,{})
await api('login',{family:'FAMILY2',pass:env.FAMILY2_KEY})
const family=auth
assert.equal(team.calls.length,0)
await api('image/'+photo,{},404)
await api('update',call,403)
await api('update',{action:'answer',id,answers:{p0:{}}},403)
auth=admin
for(const kind of ['notice','opponent','uniform'])await api('update',{action:'template',kind,name:'sample '+kind,one:'red'})
assert.deepEqual(team.templates.map(t=>t.kind),['notice','opponent','uniform'])
await api('update',{action:'template',kind:'missing',name:'bad'},400)
const event={action:'event',uniform:'赤・黒・赤',call:id,chosen:today(),...slots[0],meet:'08:30',one:'靴',two:'水',comment:'',matches:[],images:[photo]}
await api('update',event)
await api('update',event,400)
assert.equal(team.events[0].uniform,'赤・黒・赤')
const eid=team.events[0].id
assert.deepEqual(team.events[0].players,['p0'])
await api('update',{action:'invite',id:eid,players:['p2']})
auth=family
await api('read');await api('read')
assert.equal(weatherCalls,1)
assert.equal((await api('venue-weather',{place})).weather.hi,10)
assert.equal(weatherCalls,1)
assert.deepEqual(await api('image/'+photo),img)
await api('update',{action:'extraReply',id:eid,player:'p2',value:'参加'})
assert.deepEqual(participants(team.events[0]),['p0','p2'])
auth=admin
await api('update',{...event,id:eid,matches:[{start:'09:00',end:'08:59',opponent:'A'}]},400)
await api('update',{...event,id:eid,matches:[{start:'09:00',end:'09:45',opponent:'A'},{start:'10:30',end:'11:00',opponent:'B'}]})
assert.equal(team.events[0].squads,undefined)
assert(team.events[0].matches.every(m=>!m.team))
const m=team.events[0].matches[0]
const b={action:'score',id:eid,match:m.id,score:{p0:0,p2:0,own:0,against:0}}
await api('update',b)
assert.equal(total(team.events[0].matches[0].score),0)
assert(!team.events[0].matches[1].score)
await api('update',{...b,score:{p0:2,p2:1,own:1,against:3}})
assert.equal(total(team.events[0].matches[0].score),4)
assert.deepEqual(team.rank,[['p0',2],['p2',1]])
assert.equal(team.events[0].matches[0].history[1].before.p0,0)
auth=family
assert.equal((await api('changes',{termsVersion:TERMS_VERSION})).team,undefined)
const delta=await api('changes',{rev:0,adminMode:false})
assert(delta.team.events[0].matches[0].recorded.by)
assert(!delta.team.events[0].matches[0].history)
auth=admin
await api('read')
await api('update',{action:'place',id:place,name:'多摩川',address:'東京',images:[]})
assert.deepEqual(team.places.at(-1).images,[])
assert.equal(team.places.at(-1).lat,35)
assert.deepEqual(await api('image/'+photo),img)
await api('update',{action:'cancel',id:eid,comment:'中止'})
assert.equal(team.rank.length,0)
await api('logout')
await api('read',{},401)
assert.equal(fy('2027-03-31'),2026)
assert.equal(fy('2027-04-01'),2027)
assert.equal(grade('2016-03')-grade('2016-04'),1)
console.log('Worker, permissions, SQLite, weather mock, scores and fiscal year passed')

sql.exec('DROP TABLE club; DROP TABLE sessions; DROP TABLE forecast; DROP TABLE photos;')
auth=''
env.FAMILY1_KEY='x'
await api('login',{family:'テスト0',pass:''},400)
await api('login',{family:'テスト0',pass:'X'},401)
await api('login',{family:'テスト0',pass:'x'})
assert.equal(team.me.name,'テスト0FAMILY')
await api('login',{family:'テスト0ＦＡＭＩＬＹ',pass:env.FAMILY1_KEY})
assert.equal(team.me.name,'テスト0FAMILY')
const lead=auth
const roster={action:'roster',names:Array.from({length:19},(_,i)=>'テスト'+i)}
await api('update',roster,400)
const fixture=seed(true)
fixture.members.forEach((m,j)=>{
 m.name=roster.names[j]
 if(j!==1)fixture.families.find(f=>f.id===m.family).name=m.name+'FAMILY'
})
fixture.families[0].terms={version:TERMS_VERSION,at:new Date().toISOString()}
fixture.rosterLoaded=true
sql.prepare('UPDATE club SET body=?').run(JSON.stringify(fixture))
await api('read')
assert.equal(team.events[0].matches.length,10)
assert.equal(team.members[1].family,'FAMILY1')
assert.equal(team.families[1].name,'テスト2FAMILY')
const issue={action:'issue',id:'FAMILY2'}
const {issued}=await api('update',issue)
assert(!JSON.stringify(team).includes('hash'))
auth=''
await api('login',{family:'FAMILY2',pass:issued},401)
await api('login',{family:'テスト2family',pass:issued})
await api('login',{family:'テスト2',pass:issued})
assert.equal(team.members.find(m=>m.id==='p2').name,'テスト2')
assert.equal(team.events[0].matches.length,10)
await api('update',issue,403)
await api('update',roster,403)
const second=auth
auth=lead
await api('read')
assert.equal(team.members[2].name,'テスト2')
await api('update',issue)
auth=second
await api('read',{},401)
await api('login',{family:'テスト2FAMILY',pass:issued},401)
console.log('Fresh schema, shared roster, cup, permissions and credential rotation passed')

auth=lead
env.FAMILY1_KEY=crypto.randomUUID()
await api('read',{},401)
await api('login',{family:'テスト0',pass:'x'},401)
await api('login',{family:'テスト0',pass:env.FAMILY1_KEY})
for(let n=1;n<=16;n++){
 const r=await worker.fetch(new Request('https://bbs.test/api/login',{method:'POST',headers:{Origin:'https://bbs.test','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify({family:'テスト0',pass:'wrong'})}),env)
 assert.equal(r.status,n<=15?401:429)
}
console.log('Short sign-in, rotation and throttling passed')

env.INITIAL_PASSWORD='a'
sql.exec("UPDATE club SET body=json_remove(body,'$.families[1].individual')")
for(const j of [0,...Array.from({length:17},(_,i)=>i+2)]){
 await api('login',{family:'テスト'+j,pass:'a'})
 assert.equal(team.me.id,'FAMILY'+(j||1))
 assert.equal(team.me.admin,j===0||j===3)
}
await api('login',{family:'テスト3',pass:'A'},401)
await api('login',{family:'テスト3',pass:'a'})
await api('read',{adminMode:false})
assert.equal(team.me.id,'FAMILY3')
assert(!team.families)
const previous=auth
await api('login',{family:'テスト0',pass:'a'})
const {issued:fresh}=await api('update',{action:'issue',id:'FAMILY3'})
auth=previous
await api('read',{},401)
await api('login',{family:'テスト3',pass:'a'},401)
await api('login',{family:'テスト3',pass:fresh})
sql.exec('UPDATE sessions SET expires='+(Date.now()+50000))
await api('read')
assert(sql.prepare('SELECT max(expires) AS n FROM sessions').get().n>Date.now()+29*86400000)
delete env.INITIAL_PASSWORD
await api('read',{},401)
await api('login',{family:'テスト3',pass:'a'},401)
console.log('18 test families, roles and disabling shared test access passed')
