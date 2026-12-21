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
import {createECDH,hkdfSync,createDecipheriv,randomBytes} from 'node:crypto'
const clock=today()
Date.now=()=>Date.parse(clock+'T00:00:00Z')
const received=[]
const device=createECDH('prime256v1'),pub=device.generateKeys(),secret=randomBytes(16)
const subscription={endpoint:'https://web.push.apple.com/fake-device',keys:{auth:secret.toString('base64url'),p256dh:pub.toString('base64url')}}
const {publicKey}=await api('push',{op:'key'})
assert.equal(Buffer.from(publicKey,'base64url').length,65)
const oldFetch=fetch
globalThis.fetch=async (url,opts)=>{
 if(url!==subscription.endpoint)return oldFetch(url)
 const data=Buffer.from(opts.body)
 const server=data.subarray(21,86)
 const ikm=hkdfSync('sha256',device.computeSecret(server),secret,Buffer.concat([Buffer.from('WebPush: info\0'),pub,server]),32)
 const key=(name,n)=>hkdfSync('sha256',ikm,data.subarray(0,16),Buffer.from('Content-Encoding: '+name+'\0'),n)
 const dec=createDecipheriv('aes-128-gcm',key('aes128gcm',16),key('nonce',12))
 dec.setAuthTag(data.subarray(-16))
 const msg=Buffer.concat([dec.update(data.subarray(86,-16)),dec.final()])
 received.push(JSON.parse(msg.subarray(0,-1)))
 return new Response(null,{status:201})
}
await api('push',{op:'subscribe',subscription:{...subscription,endpoint:'https://example.org/'}},400)
await api('push',{op:'subscribe',subscription})
await api('push',{op:'test',subscription})
await api('update',{action:'place',name:'テスト',address:'東京',images:[]})
const day=today(2),place=team.places.at(-1).id
const call={action:'call',name:'テスト',deadline:today(1),need:1,players:['p0','p1'],place,slots:[{date:day,start:'09:00',end:'14:00'}]}
await api('update',call)
const id=team.calls.at(-1).id
await worker.scheduled({},env)
await worker.scheduled({},env)
await api('update',{action:'answer',id,answers:{p0:{[day]:'○'},p1:{[day]:'×'}}})
const event={action:'event',call:id,date:day,chosen:day,meet:'09:00',end:'14:00',comment:'',one:'',matches:[],images:[]}
await api('update',event)
const eid=team.events.at(-1).id
await api('update',{action:'invite',id:eid,players:['p1']})
await api('update',{...event,id:eid,meet:'08:30'})
await api('update',{...event,id:eid,meet:'08:30',comment:'連絡'})
await api('update',{action:'cancel',id:eid,comment:''})
await api('push',{op:'off'})
await api('update',call)
assert.deepEqual(received.map(m=>m.kind),['test','call','due','confirmed','extra','time','cancel'])
assert(received.every(m=>Object.keys(m).every(k=>['kind','id'].includes(k))))
console.log('Push test, six encrypted deliveries, duplicate suppression, opt-out passed')
