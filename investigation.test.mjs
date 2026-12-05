import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {parseEvidence,permissionChecks,connectionGraph,tradeSummary,investigate} from './investigation.mjs';
import {researchQuote} from './sentinel.mjs';
import {saveSnapshot,snapshots} from './evidence-store.mjs';
const mint='So11111111111111111111111111111111111111112',other='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',sig='2'.repeat(88),program='TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
test('initialization requires successful transaction and real token program; roles remain separate',()=>{
 const tx={slot:10,blockTime:1700000000,meta:{err:null,innerInstructions:[{instructions:[{programId:program,parsed:{type:'initializeMint2',info:{mint,mintAuthority:other}}}]}]},transaction:{message:{accountKeys:[{pubkey:other,signer:true}],instructions:[]}}};
 const e=parseEvidence(tx,sig);assert.equal(e.created[0].mint,mint);assert.equal(e.feePayer,other);assert.deepEqual(e.signers,[other]);assert.equal(e.creator,undefined);
 tx.meta.err={custom:1};assert.equal(parseEvidence(tx,sig),null);tx.meta.err=null;tx.meta.innerInstructions[0].instructions[0].programId=other;assert.equal(parseEvidence(tx,sig).created.length,0);
});
test('extension coverage never reports safe when parser omits Token-2022 extensions',()=>{
 assert.equal(permissionChecks({},program).status,'extension_coverage_unconfirmed');assert.equal(permissionChecks({},program).checks[0].available,false);
 const d=permissionChecks({extensions:[{extension:'permanentDelegate',state:{delegate:other}}]},program);assert.equal(d.checks.at(-1).state.delegate,other);
 assert.equal(permissionChecks({},other).status,'unavailable');
});
test('common funding is an observed relation without identity claims',()=>{
 const third='4nudep46jxo3zfFX17dtVGDSrw2PGGHuVioxXLbypump';
 const g=connectionGraph([{signature:sig,transfers:[{from:third,to:mint,lamports:'1'},{from:third,to:other,lamports:'2'}]}],[mint,other]);
 assert.equal(g.commonFunders.length,1);assert.equal(g.commonFunders[0].address,third);assert.match(g.conclusion,/does not establish/);
});
test('trade sample deduplicates events, filters unrelated token and counts addresses, not people',()=>{
 const a={id:'a',attributes:{from_token_address:other,to_token_address:mint,tx_from_address:other,volume_in_usd:'10',block_timestamp:'2026-12-05T12:00:00Z'}};
 const b={id:'b',attributes:{from_token_address:mint,to_token_address:other,tx_from_address:other,volume_in_usd:'4'}};
 const d=tradeSummary([a,a,b,{id:'c',attributes:{from_token_address:other,to_token_address:other}}],mint);assert.equal(d.sampleSize,2);assert.equal(d.netFlowUSD,6);assert.equal(d.uniqueBuyerAddresses,1);
});
test('quotes use no wallet and reject unexpected transaction or wrong token',async()=>{
 const old=globalThis.fetch;let calls=0;
 globalThis.fetch=async url=>{calls++;assert.ok(!String(url).includes('taker='));return Response.json({inputMint:mint,outputMint:other,inAmount:'500000000',outAmount:'123',otherAmountThreshold:'120',transaction:null,priceImpact:.1});};
 try{const d=await researchQuote(other,'buy','500000000');assert.equal(d.status,'quoted');assert.equal(d.outputRaw,'123');assert.equal(d.priceImpactPercent,.1);assert.equal((await researchQuote(other,'buy','-1')).status,'invalid');assert.equal(calls,1);
 globalThis.fetch=async()=>Response.json({inputMint:mint,outputMint:other,inAmount:'500000000',outAmount:'123',transaction:'unexpected'});assert.equal((await researchQuote(other,'buy','500000000')).status,'unavailable');}finally{globalThis.fetch=old;}
});
test('persistent public snapshots deduplicate, isolate mint and cap retention; missing database fails closed',async()=>{
 const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync(new URL('./evidence.sql',import.meta.url),'utf8'));
 const env={DB:{prepare(sql){return {run:()=>db.prepare(sql).run(),bind(...args){return {run:()=>db.prepare(sql).run(...args),all:()=>({results:db.prepare(sql).all(...args)})};}};},batch:async statements=>statements.map(x=>x.run())}};
 const at=new Date().toISOString(),r={mint,observedAt:at,token:{address:mint},market:{priceUSD:'1'},assessment:{flags:[]}};
 assert.equal(await saveSnapshot(env,r),true);await saveSnapshot(env,r);assert.equal((await snapshots(env,mint)).rows.length,1);assert.equal((await snapshots(env,other)).rows.length,0);for(let i=1;i<=205;i++)await saveSnapshot(env,{...r,observedAt:new Date(Date.parse(at)+i*1000).toISOString()});assert.equal(db.prepare('SELECT count(*) AS n FROM chainharbor_snapshots').get().n,200);assert.equal((await snapshots(env,mint)).rows.length,100);
 assert.equal(await saveSnapshot({},r),false);assert.equal((await snapshots({},mint)).status,'unavailable');db.close();
});
test('investigation returns partial unavailable evidence without inventing creator on provider failure',async()=>{
 const old=globalThis.fetch;globalThis.fetch=async()=>new Response('unavailable',{status:503});
 try{const d=await investigate(mint,{},{});assert.equal(d.creation.transaction,null);assert.equal(d.creation.identity,'not_established');assert.equal(d.liquidity.lockedPercent,null);assert.equal(d.coverage.completeHistory,false);assert.equal(d.graph.edges.length,0);}finally{globalThis.fetch=old;}
});
