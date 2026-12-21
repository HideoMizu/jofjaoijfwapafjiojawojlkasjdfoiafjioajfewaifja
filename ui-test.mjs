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
assert(root.innerHTML.includes('アラート'))
assert(root.innerHTML.includes('確定済みイベント'))
assert(!root.innerHTML.includes('class="actions"'))
assert.equal(d.members.length,19)
assert.equal(d.families.length,18)
assert.equal(d.places.length,7)
assert.equal(d.events.length,1)
assert.equal(d.calls[1].players.length,14)
assert.equal(d.events[0].matches.length,10)
assert.equal(d.events[0].players.length,9)
assert.equal(d.calls[1].players.includes('p1'),false)
assert.deepEqual([1,2,3,4,5].map(n=>d.members.filter(m=>2026-fy(m.birth)-6===n).length),[1,13,1,3,1])
assert(content('e','cup').includes('優勝'))
assert(content('e','cup').includes('3位決定戦'))
assert.equal(d.events[0].matches.reduce((sum,m)=>sum+total(m.score),0),12)
assert.equal(d.rank.reduce((sum,[i,n])=>sum+n,0),11)
assert.deepEqual(d.rank[0],['p7',3])
assert(content('e','cup').includes('変更'))
assert(content('c','jan').includes('イベント設定'))
for(const a of ['call','member','list','template','template:notice','template:opponent','template:uniform','place','rank','event:jan','event:dec:cup','venue:second']){
 await click(a)
 assert(modal.innerHTML.includes('HELP'),a)
 modal.close()
}
assert(root.innerHTML.includes('data-action="terms"'))
await click('terms')
assert(modal.innerHTML.includes('情報漏えい'))
for(const a of ['family','rename:FAMILY1','member','place','event:jan','template:notice']){
 await click(a)
 assert(modal.innerHTML.includes('class="caution"'),a)
}
await click('list')
assert(modal.innerHTML.includes('(選手01Family)')&&modal.innerHTML.includes('gradeGroup'))
assert(modal.innerHTML.indexOf('member:p1"')<modal.innerHTML.indexOf('member:p0"'))
assert(!modal.innerHTML.includes('歳')&&!modal.innerHTML.includes('DBに登録'))
await click('call:jan')
assert.equal((modal.innerHTML.match(/name="start"/g)||[]).length,2)
assert(modal.innerHTML.includes('無制限'))
await click('place')
assert(!/緯度|経度|座標/.test(modal.innerHTML))
await click('copy:jan')
assert(modal.innerHTML.includes('回答期限')&&modal.innerHTML.includes('sendCopy'))
await click('event:jan')
assert(modal.innerHTML.includes('ユニフォームを選んで追記'))
assert(!modal.innerHTML.includes('name="two"'))
const one={value:'A'}
d.templates.push({id:'notice',one:'B',two:'C'})
for(let j=0;j<2;j++)listeners.change({target:{name:'template',value:'notice',form:{elements:{one}}}})
assert.equal(one.value,['A','B','C','B','C'].join(String.fromCharCode(10)))
d.templates.push({id:'kit',kind:'uniform',name:'赤',one:'黒パンツ'})
const uniform={value:'追記前'}
listeners.change({target:{name:'uniformPick',value:'kit',form:{elements:{uniform}}}})
assert.equal(uniform.value,'追記前'+String.fromCharCode(10)+'赤'+String.fromCharCode(10)+'黒パンツ')
modal.close()
await click('user')
assert(root.innerHTML.includes('(利用者画面)')&&root.innerHTML.includes('招集なし'))
assert(!root.innerHTML.includes('v14.')&&!root.innerHTML.includes('確定・取消済みの招集'))
const jan=get(d.calls,'jan')
assert(content('c','jan_p0').includes('20文字以内'))
jan.players.push('p1')
render()
assert(root.innerHTML.includes('pick:c:jan_p0')&&root.innerHTML.includes('pick:c:jan_p1'))
assert(!content('c','jan_p0').includes('選手02'))
assert.equal(finishTime('08:50'),'09:10')
const fake={...d.events[0],id:'test',date:today(1),finished:false,extra:['p1'],replies:{},matches:[],meet:'08:30',end:'15:00'}
assert(eventTable([fake]).includes('yes:test:p1')&&eventTable([fake]).includes('8:30–15:00'))
fake.replies.p1='参加'
assert(!eventTable([fake]).includes('yes:test:p1'))
jan.players.pop()
assert(!root.innerHTML.includes('ランキング'))
assert(!content('e','cup').includes('data-action="event:'))
const html=content('c','jan')
assert(html.includes("選手01") && !html.includes("未登録"))
assert(d.members.some(m=>m.id==="p1"))
assert.equal((html.match(/type="radio"/g)||[]).length,6)
assert(html.includes('あと8人'))
assert.equal((html.match(/09:00/g)||[]).length,2)
assert(html.includes('年選手01'))
await click('logout')
await press('quickAdmin')
assert(root.innerHTML.includes('アラート'))
await click('logout')
await press('quickFamily')
assert(!root.innerHTML.includes('ランキング'))
await click('logout')
credentials.family='FAMILY2'
await press('login')
assert(!root.innerHTML.includes('管理者へ'))
assert(root.innerHTML.includes('確定済みイベント'))
await click('logout')
credentials.family='FAMILY3'
await listeners.keydown({key:'Enter',target:{form:loginForm},preventDefault(){}})
assert(root.innerHTML.includes('利用する画面を選んでください'))
requireTerms(TERMS_VERSION)
assert(root.innerHTML.includes('同意して利用する')&&!root.innerHTML.includes('選手01'))
await press('logout')
assert(root.innerHTML.includes('data-action="login"'))
console.log('Login click and Enter handlers, both demo shortcuts and HTML generation passed')
`
await new Function('assert','listeners','return (async()=>{'+code+exercise+'})()')(assert,listeners)
