import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {explainReport} from './assistant.mjs';
const mint='So11111111111111111111111111111111111111112';
const request=()=>new Request('https://x/api/sentinel/explain',{method:'POST',body:JSON.stringify({mint,lang:'en',question:'Explain liquidity risks'})});
const report={mint,observedAt:'2026-12-05T00:00:00Z',market:null,onchain:null,assessment:{flags:[],unknowns:['Creator identity']},sources:[]};
test('AI explanation fails closed unless explicitly enabled and quota storage exists',async()=>{
 let called=false;const analyze=async()=>{called=true;return report;};
 assert.equal((await explainReport(request(),{},analyze)).status,503);assert.equal(called,false);
 assert.equal((await explainReport(request(),{AI_ENABLED:'true',OPENAI_API_KEY:'fake'},analyze)).status,503);
});
test('atomic SQL quota permits exactly 50 requests for a UTC date',()=>{
 const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync(new URL('./ai-usage.sql',import.meta.url),'utf8'));
 const sql='INSERT INTO chainharbor_ai_daily(day,used) VALUES (?,1) ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<50 RETURNING used';
 for(let i=1;i<=50;i++)assert.equal(db.prepare(sql).get('2026-12-05').used,i);
 assert.equal(db.prepare(sql).get('2026-12-05'),undefined);assert.equal(db.prepare(sql).get('2026-12-06').used,1);db.close();
});
test('quota exhaustion never sends a model request',async()=>{
 let called=false;const env={AI_ENABLED:'true',OPENAI_API_KEY:'fake',DB:{prepare:()=>({bind:()=>({first:async()=>null})})}};
 assert.equal((await explainReport(request(),env,async()=>{called=true;return report;})).status,429);assert.equal(called,false);
});
test('explanation is capped, uses server-read evidence and disables provider storage',async()=>{
 const old=globalThis.fetch;let sent;
 globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.openai.com/v1/responses');sent=JSON.parse(options.body);return Response.json({output:[{content:[{type:'output_text',text:'Evidence is incomplete.'}]}]});};
 const env={AI_ENABLED:'true',OPENAI_API_KEY:'fake',DB:{prepare:()=>({bind:()=>({first:async()=>({used:1})})})}};
 try{const r=await explainReport(request(),env,async()=>report);assert.equal(r.status,200);assert.equal(sent.store,false);assert.equal(sent.max_output_tokens,500);assert.equal(JSON.parse(sent.input).report.mint,mint);assert.equal((await r.json()).text,'Evidence is incomplete.');}finally{globalThis.fetch=old;}
});
