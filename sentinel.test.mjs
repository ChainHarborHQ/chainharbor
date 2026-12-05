import test from 'node:test';
import assert from 'node:assert/strict';
import {sentinelRoute,assess} from './sentinel.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
const historyContext={window:{}};vm.runInNewContext(fs.readFileSync(new URL('./dist/history-model.js',import.meta.url),'utf8'),historyContext);
const historyModel=historyContext.window.CH_HISTORY_MODEL;
const snapshot=(at='2026-12-04T10:00:00Z')=>({mint:'So11111111111111111111111111111111111111112',observedAt:at,sources:[],errors:[],notes:[],assessment:{flags:[],unknowns:[]},market:{pairAddress:'pool-a',liquidityUSD:100}});
test('history tolerates corrupt storage and rejects unsafe saved source URLs',()=>{
 assert.equal(historyModel.read('{}').length,0);assert.equal(historyModel.read('bad json').length,0);
 const r=snapshot();r.sources=[{name:'bad',url:'javascript:alert(1)'}];assert.equal(historyModel.read(JSON.stringify([r])).length,0);
 assert.equal(historyModel.read(JSON.stringify([null,snapshot()])).length,1);
});
test('research comparison distinguishes unavailable data, zero liquidity and pool changes',()=>{
 const a=snapshot(),b=snapshot();b.market.liquidityUSD=0;
 assert.equal(historyModel.compare(a,b,'liquidityUSD').percent,-100);
 b.market.liquidityUSD=null;assert.equal(historyModel.compare(a,b,'liquidityUSD').after,null);assert.equal(historyModel.compare(a,b,'liquidityUSD').percent,null);
 b.market={pairAddress:'pool-b',liquidityUSD:200};assert.equal(historyModel.compare(a,b,'liquidityUSD').percent,null);
 b.market={liquidityUSD:200};assert.equal(historyModel.compare(a,b,'liquidityUSD').samePool,false);
});
test('history de-duplicates snapshots without losing separate observation times and caps at 40',()=>{
 const r=snapshot();let rows=historyModel.add([],r);rows=historyModel.add(rows,r);assert.equal(rows.length,1);
 for(let i=1;i<=45;i++)rows=historyModel.add(rows,snapshot(new Date(Date.parse(r.observedAt)+i*1000).toISOString()));
 assert.equal(rows.length,40);assert.notEqual(rows[0].observedAt,r.observedAt);
});
test('nine translated dictionaries and Arabic interface expose complete risk and research flows',()=>{
 const context={window:{}};vm.runInNewContext(fs.readFileSync(new URL('./dist/locales.js',import.meta.url),'utf8'),context);
 const all=context.window.CH_LOCALES;assert.equal(Object.keys(all).length,9);
 for(const lang of ['en','fr','nl','es','pt','it','zh-CN','ja','ko']){const l=all[lang];for(const k of ['mint','analyze','risk','exit','download','funding','creatorUnknown','translation'])assert.ok(l[k],lang+': '+k);assert.equal(l.flags.length,5);assert.equal(l.unknowns.length,6);assert.equal(l.tools.length,6);assert.equal(l.quoteLabels.length,3);}
 assert.match(fs.readFileSync(new URL('./dist/index.html',import.meta.url),'utf8'),/lang="ar" dir="rtl"/);
});
test('missing data is incomplete rather than safe',()=>{const r=assess(null,null);assert.equal(r.status,'incomplete_assessment');assert.ok(r.unknowns.length>=5);});
test('authorities, concentration, thin liquidity and rapid drop create explicit flags',()=>{const r=assess({liquidity:{usd:1200},priceChange:{h1:-70}},{mintAuthority:'a',freezeAuthority:'b',top10TokenAccountsPct:70});assert.equal(r.flags.length,5);});
test('read-only API rejects transactions and malformed mint',async()=>{assert.equal((await sentinelRoute(new Request('https://x/api/sentinel/analyze?mint=bad'))).status,400);assert.equal((await sentinelRoute(new Request('https://x/api/sentinel/quote',{method:'POST'}))).status,405);});
test('unrelated legacy routes remain untouched',async()=>assert.equal(await sentinelRoute(new Request('https://x/api/orders')),null));
test('no invented holder count, creator or token launch timestamp',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async(url,opt)=>{
  if(String(url).includes('dexscreener'))return Response.json([{chainId:'solana',baseToken:{address:'So11111111111111111111111111111111111111112'},liquidity:{usd:100000},pairCreatedAt:1700000000000}]);
  const {method}=JSON.parse(opt.body);return Response.json({result:method==='getAccountInfo'?{value:{owner:'TokenProgram',data:{parsed:{type:'mint',info:{supply:'1000',decimals:2,mintAuthority:null,freezeAuthority:null}}}}}:method==='getTokenSupply'?{value:{amount:'1000'}}:{value:[{address:'pool',amount:'600'}]}});
 };try{const r=await(await sentinelRoute(new Request('https://x/api/sentinel/analyze?mint=So11111111111111111111111111111111111111112'))).json();assert.equal(r.holders,null);assert.equal(r.creator.address,null);assert.equal(r.onchain.top10TokenAccountsPct,60);assert.equal(r.market.tokenCreatedAt,undefined);}finally{globalThis.fetch=old;}
});
