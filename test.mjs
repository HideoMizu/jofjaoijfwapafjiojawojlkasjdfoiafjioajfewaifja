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
import {apply,seed,project,grade,fy,today,participants,ranking,total} from './public/core.js'
sql.exec(readFileSync('schema.sql','utf8'))
env.FAMILY2_KEY=crypto.randomUUID()
let weatherCalls=0
globalThis.fetch=async()=>{weatherCalls++;return Response.json({daily:{weather_code:[1],temperature_2m_max:[10],temperature_2m_min:[4]}})}
let rev=0,team,auth=''
async function api(path,b={},status=200){
 const origin='https://bbs.test'
 const response=await worker.fetch(new Request(origin+'/api/'+path,{method:path.startsWith('image/')?'GET':'POST',
 headers:{Origin:origin,Cookie:auth},body:path.startsWith('image/')?undefined:b instanceof Uint8Array?b:JSON.stringify({adminMode:true,rev,...b})}),env)
 if(response.headers.get('set-cookie'))auth=response.headers.get('set-cookie').split(';')[0]
 if(response.ok&&path.startsWith('image/'))return new Uint8Array(await response.arrayBuffer())
 const r=await response.json()
 assert.equal(response.status,status,path+' '+JSON.stringify(r.error))
 if(r.team){team=r.team;rev=r.rev}
 return r
}
await api('login',{family:'FAMILY1',pass:'A'},401)
await api('login',{family:'FAMILY1',pass:env.FAMILY1_KEY})
assert.equal(team.members.length,19)
const admin=auth
const img=new Uint8Array([255,216,255,2])
const {id:photo}=await api('upload',img)
await api('update',{action:'place',name:'多摩川',address:'東京',lat:35,lng:139,images:[photo]})
const place=team.places.at(-1).id
const slots=[0,1].map(n=>({date:today(n),start:'09:00',end:'14:00'}))
const call={action:'call',name:'親善試合',place,players:['p0','p1'],need:8,deadline:today(),slots}
await api('update',call)
const id=team.calls[0].id
await api('update',{action:'answer',id,answers:{p0:{[today()]:'○',[today(1)]:'×'},p1:{[today()]:'△',[today(1)]:'○'}}})
await api('update',{...call,id,rev:1},409)
await api('login',{family:'FAMILY2',pass:env.FAMILY2_KEY})
const family=auth
assert.equal(team.calls.length,0)
await api('image/'+photo,{},404)
await api('update',call,403)
await api('update',{action:'answer',id,answers:{p0:{}}},403)
auth=admin
const event={action:'event',call:id,chosen:today(),...slots[0],meet:'08:30',one:'靴',two:'水',comment:'',matches:[],images:[photo]}
await api('update',event)
await api('update',event,400)
const eid=team.events[0].id
assert.deepEqual(team.events[0].players,['p0'])
await api('update',{action:'invite',id:eid,players:['p2']})
auth=family
await api('read');await api('read')
assert.equal(weatherCalls,1)
assert.deepEqual(await api('image/'+photo),img)
await api('update',{action:'extraReply',id:eid,player:'p2',value:'参加'})
assert.deepEqual(participants(team.events[0]),['p0','p2'])
auth=admin
await api('update',{...event,id:eid,matches:[{start:'09:00',opponent:'A'},{start:'10:30',opponent:'B'}]})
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
await api('update',{action:'cancel',id:eid,comment:'中止'})
assert.equal(team.rank.length,0)
await api('logout')
await api('read',{},401)
assert.equal(fy('2027-03-31'),2026)
assert.equal(fy('2027-04-01'),2027)
assert.equal(grade('2016-03')-grade('2016-04'),1)
console.log('Worker, permissions, SQLite, weather mock, scores and fiscal year passed')
