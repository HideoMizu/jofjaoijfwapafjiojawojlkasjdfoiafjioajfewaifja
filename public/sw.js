const messages={
 call:'新しい招集があります',due:'招集の回答期限は明日です',confirmed:'イベントが確定しました',
 extra:'追加招集があります',time:'集合日時が変更されました',cancel:'イベントが中止されました',test:'テスト通知が届きました'
}
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('push',e=>{
 let p={}
 try{p=e.data.json()}catch{}
 const id=/^[a-zA-Z0-9-]{1,64}$/.test(p?.id||'')?p.id:''
 const key=id?(['call','due'].includes(p.kind)?'c':'e')+':'+id:''
 e.waitUntil(self.registration.showNotification('ボンバーズアプリ',{
  body:messages[p?.kind]||'お知らせがあります',icon:'/icon.png',tag:key||'test',data:key
 }))
})
self.addEventListener('notificationclick',e=>{
 e.notification.close()
 const key=e.notification.data
 e.waitUntil((async()=>{
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
  const win=windows.find(w=>new URL(w.url).pathname==='/')
  if(win){await win.focus();win.postMessage({openPush:key});return}
  await self.clients.openWindow(key?'/?open='+encodeURIComponent(key):'/')
 })())
})
