import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const elements={},listeners={}
globalThis.window={scrollTo(){}}
globalThis.document={
 querySelector(s){return elements[s]??={append(){},showModal(){this.open=true},close(){this.open=false},innerHTML:''}},
 querySelectorAll(){return []},addEventListener(k,f){listeners[k]=f},body:{append(){},classList:{add(){},remove(){}}}}
const code=readFileSync('Bombers-v13.html','utf8').split('<script type="module">')[1].split('</script>')[0]
const exercise=`
await enter('FAMILY1','A',true)
await click('admin')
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
await enter('FAMILY2','A',true)
assert(!root.innerHTML.includes('管理者へ'))
assert(root.innerHTML.includes('今後のイベント'))
console.log('HTML generation passed')
`
await new Function('assert','return (async()=>{'+code+exercise+'})()')(assert)
