import test from 'node:test';
import assert from 'node:assert/strict';
import {tokenDetails} from './sentinel.mjs';
const mint='So11111111111111111111111111111111111111112';
test('metadata matches exact mint and preserves zero without inventing a launch platform',()=>{
 assert.equal(tokenDetails({data:{attributes:{address:'another'}}},mint),null);
 const d=tokenDetails({data:{attributes:{address:mint,holders:{count:0},gt_category_ids:[],websites:['javascript:alert(1)','https://example.com']}}},mint);
 assert.equal(d.holders,0);assert.equal(d.launchPlatform,null);assert.equal(d.creator,null);assert.deepEqual(d.websites,['https://example.com']);
});
test('provider launch, holders and creator remain labelled and do not guess from mint suffix',()=>{
 const d=tokenDetails({data:{attributes:{address:mint,holders:{count:123,last_updated:'2026-12-05T12:00:00Z'},gt_category_ids:['pump-fun'],developer_address:mint,launchpad_details:{graduation_percentage:100,completed:true,completed_at:'invalid'}}}},mint);
 assert.equal(d.holders,123);assert.equal(d.launchPlatform.name,'Pump.fun');assert.equal(d.creator.status,'provider_reported');assert.equal(d.launch.completedAt,null);assert.equal(d.launch.completed,true);
 assert.equal(tokenDetails({data:{attributes:{address:mint,holders:{count:-1}}}},mint).holders,null);
});
