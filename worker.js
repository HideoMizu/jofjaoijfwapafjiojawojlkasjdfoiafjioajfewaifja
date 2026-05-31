// Cloudflare Worker for Soccer Team Manager v11
// KV binding name: SOCCER_KV
const corsHeaders={
  "Access-Control-Allow-Origin":"*",
  "Access-Control-Allow-Methods":"GET,POST,OPTIONS",
  "Access-Control-Allow-Headers":"Content-Type",
  "Cache-Control":"no-store"
};
function json(obj,status=200){return new Response(JSON.stringify(obj),{status,headers:{...corsHeaders,"Content-Type":"application/json; charset=utf-8"}})}
function safeTeam(s){return String(s||"").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,60)}
export default {async fetch(request,env){
  if(request.method==="OPTIONS")return new Response(null,{headers:corsHeaders});
  const url=new URL(request.url);
  try{
    if(url.pathname==="/api/health")return json({ok:true,version:"v11"});
    if(url.pathname==="/api/data"&&request.method==="GET"){
      const team=safeTeam(url.searchParams.get("team")||""),key=url.searchParams.get("key")||url.searchParams.get("pw")||"";
      if(!team||!key)return json({error:"team and key required"},400);
      const data=await env.SOCCER_KV.get(`team:${team}`,"json");
      if(!data)return json({exists:false,data:null},404);
      const secret=(data.team&&(data.team.secret||data.team.password))||"";
      if(secret&&secret!==key)return json({error:"wrong key"},403);
      return json({exists:true,data});
    }
    if(url.pathname==="/api/data"&&request.method==="POST"){
      const body=await request.json();
      const team=safeTeam(body.team||""),key=body.key||body.password||"",data=body.data;
      if(!team||!key||!data)return json({error:"team,key,data required"},400);
      if(!data.team)return json({error:"data.team required"},400);
      const existing=await env.SOCCER_KV.get(`team:${team}`,"json");
      if(existing){
        const secret=(existing.team&&(existing.team.secret||existing.team.password))||"";
        if(secret&&secret!==key)return json({error:"wrong key"},403);
      }
      data.team.name=team;
      data.team.secret=data.team.secret||key;
      data.meta=data.meta||{};
      data.meta.version=data.meta.version||"v11";
      data.meta.savedAt=new Date().toISOString();
      await env.SOCCER_KV.put(`team:${team}`,JSON.stringify(data));
      return json({ok:true,savedAt:data.meta.savedAt});
    }
    return json({error:"not found"},404);
  }catch(e){return json({error:e.message||String(e)},500)}
}};
