import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {recordPage,recordUsage} from './usage.mjs';
function database(){const db=new DatabaseSync(':memory:');db.exec(fs.readFileSync(new URL('./usage.sql',import.meta.url),'utf8'));const env={DB:{prepare(sql){return {sql,args:[],bind(...args){return {sql,args,run:async()=>db.prepare(sql).run(...args)};}}},batch:async statements=>{for(const s of statements)db.prepare(s.sql).run(...(s.args||[]));}}};return {db,env};}
const visitorId='12345678-1234-4234-8234-123456789012';
const request=(ua='Mozilla/5.0')=>new Request('https://x/api/sentinel/usage',{method:'POST',headers:{'user-agent':ua,'cf-connecting-ip':'192.0.2.1'},body:JSON.stringify({page:'home',visitorId})});
test('page views count reloads while daily browser hashes deduplicate without raw IDs or IP',async()=>{
 const {db,env}=database();try{
  assert.equal((await recordPage(request(),env)).status,200);await recordPage(request(),env);
  assert.equal(db.prepare("SELECT count FROM chainharbor_usage_daily WHERE event='page_view'").get().count,2);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM chainharbor_usage_visitors').get().n,1);
  const row=db.prepare('SELECT * FROM chainharbor_usage_visitors').get();assert.equal(row.visitor_hash.length,64);assert.ok(!JSON.stringify(row).includes(visitorId));assert.ok(!JSON.stringify(row).includes('192.0.2.1'));
 }finally{db.close();}
});
test('known tests do not inflate page or tool-use counts',async()=>{
 const {db,env}=database();try{await recordPage(request('CodexBrowser Mozilla/5.0'),env);await recordUsage(env,'analysis',request('ChainHarbor deployment verification'));assert.equal(db.prepare('SELECT COUNT(*) AS n FROM chainharbor_usage_daily').get().n,0);}finally{db.close();}
});
test('tool counters separate manual analyses from watch reads and fail harmlessly without storage',async()=>{
 const {db,env}=database();try{await recordUsage(env,'analysis',request());await recordUsage(env,'watch_read',request());assert.equal(db.prepare('SELECT COUNT(*) AS n FROM chainharbor_usage_daily').get().n,2);await recordUsage({},'analysis',request());}finally{db.close();}
});
