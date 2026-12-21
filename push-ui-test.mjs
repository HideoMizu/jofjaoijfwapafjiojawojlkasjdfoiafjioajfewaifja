import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const data={},calls=[],modal={open:false,showModal(){this.open=true},close(){this.open=false},append(){}}
const reg={pushManager:{async subscribe(){return {toJSON(){return {}}}},async getSubscription(){return null}}}
const team={me:{id:'test',name:'test'},members:[],events:[],places:[],calls:[]}
Object.assign(globalThis,{document:{addEventListener(){},querySelector:s=>s==='dialog'?modal:{},body:{append(){},classList:{add(){},remove(){}}}},
 window:{PushManager:true,Notification:true,addEventListener(){}},location:{search:''},setInterval(){},setTimeout(){},
 localStorage:{getItem:k=>data[k],setItem:(k,v)=>data[k]=v},Notification:{permission:'default',requestPermission(){this.permission='granted';return this.permission}},
 fetch:async (url,o)=>{calls.push(JSON.parse(o.body).op);return Response.json({team,publicKey:'BAAA'})}})
Object.assign(navigator,{standalone:true,serviceWorker:{register(){},ready:Promise.resolve(reg),addEventListener(){}}})
const code=readFileSync('public/core.js','utf8').replaceAll('export ','')+'\n'+readFileSync('public/app.js','utf8').split('\n').slice(1).join('\n').replace('task(boot)','await boot()')
await new Function('assert','calls','return (async()=>{'+code+`
await Promise.resolve()
assert(modal.open&&modal.innerHTML.includes('あとで'))
await click('close')
pushOwner=''
pushStart()
assert(!modal.open)
await click('pushMenu')
await click('pushOn')
assert(modal.innerHTML.includes('テスト通知を送る'))
await click('pushOff')
assert.deepEqual(calls.slice(-3),['key','subscribe','off'])
console.log('Standalone prompt, defer, opt-in and off passed')
})()`)(assert,calls)
