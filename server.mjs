import http from 'node:http';
import fs from 'node:fs/promises';
import {sentinelRoute} from './sentinel.mjs';
const port=Number(process.env.PORT||18801),files=new Set(['index.html','mark.svg','chainharbor.css','chainharbor.js','history-model.js','research-history.js','workspace-tools.js','usage-client.js','intelligence.js','brand-story.js','irfaqo-mark.svg','chainharbor-source.zip','locales.js','i18n.js','methodology.html','privacy.html','launch.html']);
const types={html:'text/html; charset=utf-8',svg:'image/svg+xml',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',zip:'application/zip'};
http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1:'+port),request=new Request(url,{method:req.method,headers:req.headers});
  let r=await sentinelRoute(request,{SOLANA_RPC_URL:process.env.SOLANA_RPC_URL});
  if(!r){const name=url.pathname==='/'?'index.html':url.pathname.slice(1);if(!files.has(name)){res.writeHead(404);res.end('Not found');return;}r=new Response(await fs.readFile(new URL('./dist/'+name,import.meta.url)),{headers:{'Content-Type':types[name.split('.').at(-1)],'Cache-Control':'no-cache'}});}
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
 }catch{res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Research unavailable'}));}
}).listen(port,'127.0.0.1',()=>console.log('ChainHarbor local research http://127.0.0.1:'+port+'/'));
