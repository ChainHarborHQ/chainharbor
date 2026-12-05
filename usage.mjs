const events=new Set(['page_view','page_home','page_launch','page_privacy','page_methodology','analysis','watch_read','sell_quote','ai_request']);
const pages=new Set(['home','launch','privacy','methodology']);
export const isTesting=request=>/CodexBrowser|ChainHarbor deployment verification|^node$|python|curl/i.test(request.headers.get('user-agent')||'')||Boolean(request.headers.get('cf-brapi-devtools'));
export async function recordUsage(env,event,request){
 if(!env.DB||!events.has(event)||isTesting(request))return;
 try{await env.DB.prepare('INSERT INTO chainharbor_usage_daily(day,event,count) VALUES (?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1').bind(new Date().toISOString().slice(0,10),event).run();}catch{}
}
export async function recordPage(request,env){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(!env.DB)return reply({recorded:false},503);
 if(isTesting(request))return reply({recorded:false,reason:'known_testing_or_automation'});
 if(Number(request.headers.get('content-length')||0)>512)return reply({recorded:false},413);
 let body;try{const text=await request.text();if(text.length>512)return reply({recorded:false},413);body=JSON.parse(text);}catch{return reply({recorded:false},400);}
 if(!pages.has(body?.page)||typeof body.visitorId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(body.visitorId))return reply({recorded:false},400);
 const day=new Date().toISOString().slice(0,10);
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(day+':'+body.visitorId));
 const hash=[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
 try{
  await env.DB.batch([
   env.DB.prepare('INSERT INTO chainharbor_usage_visitors(day,visitor_hash) VALUES (?,?) ON CONFLICT(day,visitor_hash) DO NOTHING').bind(day,hash),
   env.DB.prepare('INSERT INTO chainharbor_usage_daily(day,event,count) VALUES (?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1').bind(day,'page_view'),
   env.DB.prepare('INSERT INTO chainharbor_usage_daily(day,event,count) VALUES (?,?,1) ON CONFLICT(day,event) DO UPDATE SET count=count+1').bind(day,'page_'+body.page),
   env.DB.prepare("DELETE FROM chainharbor_usage_visitors WHERE day < date('now','-30 days')"),
   env.DB.prepare("DELETE FROM chainharbor_usage_daily WHERE day < date('now','-90 days')")
  ]);
  return reply({recorded:true});
 }catch{return reply({recorded:false},503);}
}
