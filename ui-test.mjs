import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const elements={},listeners={}
globalThis.window={scrollTo(){}}
globalThis.document={
 querySelector(s){return elements[s]??={append(){},showModal(){this.open=true},close(){this.open=false},innerHTML:''}},
 querySelectorAll(){return []},addEventListener(k,f){listeners[k]=f},body:{append(){},classList:{add(){},remove(){}}}}
const code=readFileSync('Bombers-v13.html','utf8').split('<script type="module">')[1].split('</script>')[0]
const exercise=`
await Promise.resolve()
const press=async a=>{
 assert((root.innerHTML+modal.innerHTML).includes('data-action="'+a+'"'),a)
 await listeners.click({preventDefault(){},target:{closest:()=>({dataset:{action:a}})}})
}
const loginForm=$('#login')
loginForm.id='login'
let credentials={family:' family1 ',pass:'A'}
loginForm.elements={namedItem:n=>({value:credentials[n]})}
assert(root.innerHTML.includes('type="button" data-action="login"'))
await press('login')
assert(root.innerHTML.includes('利用する画面を選んでください'))
await press('admin')
assert(root.innerHTML.includes('イベント未設定'))
assert(root.innerHTML.includes('得点未設定'))
for(const a of ['call','member','list','template','place','rank','detail:c:c0','event:c0','event:c3:e3','detail:e:e3','score:e4','score:e4:'+d.events[1].matches[0].id]){
 await click(a)
 assert(modal.innerHTML.includes('閉じる'),a)
 modal.close()
}
await click('user')
assert(!root.innerHTML.includes('イベント未設定'))
await click('answer:c0')
assert.equal((modal.innerHTML.match(/type="radio"/g)||[]).length,12)
await click('logout')
await press('quickAdmin')
assert(root.innerHTML.includes('イベント未設定'))
await click('logout')
await press('quickFamily')
assert(!root.innerHTML.includes('イベント未設定'))
await click('logout')
credentials.family='FAMILY2'
await press('login')
assert(!root.innerHTML.includes('管理者へ'))
assert(root.innerHTML.includes('今後のイベント'))
await click('logout')
credentials.family='FAMILY3'
await listeners.keydown({key:'Enter',target:{form:loginForm},preventDefault(){}})
assert(root.innerHTML.includes('利用する画面を選んでください'))
console.log('Login click and Enter handlers, both demo shortcuts and HTML generation passed')
`
await new Function('assert','listeners','return (async()=>{'+code+exercise+'})()')(assert,listeners)
