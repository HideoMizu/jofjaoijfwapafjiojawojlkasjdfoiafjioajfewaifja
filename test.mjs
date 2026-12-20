import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import worker from './worker.js'
const sql=new DatabaseSync(':memory:')
const env={ADMIN_KEY:crypto.randomUUID(),DB:{
  prepare(query){
    const stmt=sql.prepare(query)
    let params=[]
    return {bind(...args){params=args;return this},first(){return stmt.get(...params)},run(){return {meta:stmt.run(...params)}}}
  },
  batch(stmts){return stmts.map(s=>s.run())}
}}
let rev=0,team
async function call(b,token=env.ADMIN_KEY,status=200,path='/team'){
  const req=new Request('https://example.test'+path,{method:b?'POST':'GET',headers:{Authorization:'Bearer '+token},
    body:!b?undefined:b instanceof Uint8Array?b:JSON.stringify({rev,...b})})
  const r=await worker.fetch(req,env)
  if(!b&&r.ok)return new Uint8Array(await r.arrayBuffer())
  const data=await r.json()
  assert.equal(r.status,status,JSON.stringify(data.error))
  if(data.team){team=data.team;rev=data.rev}
  return data
}
const save=(kind,values)=>call({action:'save',kind,...values})
const read={action:'read'}
await call(read,undefined,200,'/setup')
for(const name of ['A','B']){
  await save('families',{name})
  const family=team.families.at(-1).id
  await save('members',{family,name,year:2024})
}
const [a,b]=team.members
const {issued:token}=await save('accounts',{name:'家族',family:a.family})
assert(!JSON.stringify(team).includes('hash'))
const photo=new Uint8Array([255,216,255,1])
const {id}=await call(photo,undefined,200,'/photo')
await save('places',{name:'公園',images:[id],address:'東京'})
let game={name:'Cup',place:team.places[0].id,date:'2099-01-01',deadline:'2099-01-01',start:'09:00',end:'12:00',called:[],images:[id],notes:''}
await save('games',game)
game.id=team.games[0].id
await call(read,token)
assert.equal(team.games.length,1)
assert.equal(team.members.length,1)
assert.deepEqual(await call(null,token,200,'/photo/'+id),photo)
await save('games',{...game,called:[b.id]})
await call(read,token)
assert.equal(team.games.length,0)
await call(null,token,403,'/photo/'+id)
await save('games',{...game,called:[a.id,b.id]})
const reply={action:'reply',game:game.id,player:a.id,answer:'参加'}
await call({...reply,player:b.id},token,403)
await call(reply,token)
assert.equal(team.games[0].replies[a.id],'参加')
assert.deepEqual(team.games[0].called,[a.id])
await call({...reply,rev:rev-1},token,409)
const goal={action:'score',game:game.id,player:a.id,count:2}
await call(goal,token,403)
await call(goal,undefined,400)
await save('games',{...game,called:[a.id],date:'2020-01-01',deadline:'2020-01-01'})
await call(goal)
assert.equal(team.scores[0].by,'運営')
assert.equal(team.scores[0].count,2)
assert(team.scores[0].at)
await call({action:'void',id:team.scores[0].id})
assert(team.scores[0].voided)
await call({action:'issue',id:team.accounts[1].id})
await call(read,token,401)
await call(read,undefined,200,'/setup')
assert.equal(team.games.length,1)
console.log('Worker + SQLite checks passed')
