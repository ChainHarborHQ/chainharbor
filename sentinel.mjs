// ChainHarbor read-only research API. No signing, custody, orders or fabricated scores.
import {explainReport} from './assistant.mjs';
import {recordPage,recordUsage} from './usage.mjs';
import {investigate} from './investigation.mjs';
import {saveSnapshot,snapshots} from './evidence-store.mjs';
const SOL='So11111111111111111111111111111111111111112';
const recentReads=new Map();
const validMint=s=>typeof s==='string'&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':'*'}});
async function getJSON(url,opt={}){const r=await fetch(url,{...opt,signal:AbortSignal.timeout(9000)});if(!r.ok)throw Error('Provider returned HTTP '+r.status);return r.json();}
async function rpc(method,params,env){
 for(const endpoint of new Set([env.SOLANA_RPC_URL||'https://solana-rpc.publicnode.com',env.SOLANA_RPC_FALLBACK_URL||'https://api.mainnet-beta.solana.com'])){
  try{const d=await getJSON(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});if(d.error||!Object.hasOwn(d,'result'))continue;return d.result&&typeof d.result==='object'?{...d.result,_sourceEndpoint:endpoint}:d.result;}catch{}
 }
 throw Error('Chain data unavailable from configured public endpoints');
}
export function assess(pair,chain){
 const facts=[],unknowns=['Total unique holder count','Creator identity and launch history','Liquidity lock / withdrawal control','Linked or common-control wallets'];
 const liq=pair?.liquidity?.usd;
 if(Number.isFinite(liq)&&liq<10000)facts.push({level:'high',code:'thin_liquidity',text:'Displayed pool liquidity is below $10,000. Larger trades can move price sharply.'});
 if(chain?.mintAuthority)facts.push({level:'high',code:'mint_authority',text:'A mint authority is still present. Additional issuance may be possible.'});
 if(chain?.freezeAuthority)facts.push({level:'high',code:'freeze_authority',text:'A freeze authority is still present. Token accounts may be frozen.'});
 if(chain?.top10TokenAccountsPct>=50)facts.push({level:'high',code:'concentration',text:'The ten largest token accounts hold at least 50% of supply. These may include pools and programs.'});
 if(!pair)unknowns.push('Indexed market / executable route');
 if(!chain)unknowns.push('Mint authorities and largest token accounts');
 if(pair&&Number.isFinite(pair.priceChange?.h1)&&pair.priceChange.h1<=-50)facts.push({level:'high',code:'rapid_drop',text:'Indexed one-hour price change is at or below -50%. This alone does not establish fraud.'});
 return {status:facts.length?'risk_flags_detected':'incomplete_assessment',flags:facts,unknowns,verdict:'Research evidence, not an assurance of safety or a prediction of returns.'};
}
export function tokenDetails(payload,mint){
 const a=payload?.data?.attributes;if(a?.address!==mint)return null;
 const h=a.holders,c=h?.count;
 const platforms={'pump-fun':'Pump.fun','letsbonk':'LetsBonk.fun','letsbonk-fun':'LetsBonk.fun','raydium-launchlab':'Raydium LaunchLab','moonshot':'Moonshot'};
 const id=(Array.isArray(a.gt_category_ids)?a.gt_category_ids:[]).find(x=>Object.hasOwn(platforms,x));
 const launch=a.launchpad_details;
 const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))?new Date(x).toISOString():null;
 return {holders:Number.isSafeInteger(c)&&c>=0?c:null,holdersUpdatedAt:date(h?.last_updated),holderDistribution:h?.distribution_percentage||null,
 launchPlatform:id?{name:platforms[id],status:'provider_classification'}:null,
 creator:validMint(a.developer_address)?{address:a.developer_address,status:'provider_reported',holdingPct:a.developer_holding_percentage??null}:null,
 launch:launch?{completed:typeof launch.completed==='boolean'?launch.completed:null,progressPct:Number.isFinite(launch.graduation_percentage)?launch.graduation_percentage:null,completedAt:date(launch.completed_at),destinationPool:validMint(launch.migrated_destination_pool_address)?launch.migrated_destination_pool_address:null}:null,
 description:typeof a.description==='string'?a.description.slice(0,2000):null,websites:(Array.isArray(a.websites)?a.websites:[]).filter(x=>typeof x==='string'&&/^https:\/\//.test(x)).slice(0,5)};
}
async function analyze(mint,env){
 const observedAt=new Date().toISOString(),marketURL='https://api.dexscreener.com/token-pairs/v1/solana/'+mint;
 const sources=[],errors=[];
 const infoURL='https://api.geckoterminal.com/api/v2/networks/solana/tokens/'+mint+'/info';
 const [market,mintResult,supplyResult,largestResult,metadataResult]=await Promise.allSettled([
  getJSON(marketURL),rpc('getAccountInfo',[mint,{encoding:'jsonParsed',commitment:'confirmed'}],env),
  rpc('getTokenSupply',[mint,{commitment:'confirmed'}],env),rpc('getTokenLargestAccounts',[mint,{commitment:'confirmed'}],env),getJSON(infoURL)
 ]);
 let pair=null,chain=null;
 const details=metadataResult.status==='fulfilled'?tokenDetails(metadataResult.value,mint):null;
 if(details)sources.push({name:'GeckoTerminal token metadata / indexed holders',url:infoURL,observedAt});else errors.push('Token metadata and indexed holders unavailable');
 if(market.status==='fulfilled'){
  const rows=Array.isArray(market.value)?market.value:[];
  pair=rows.filter(p=>p.chainId==='solana'&&p.baseToken?.address===mint).sort((a,b)=>(b.liquidity?.usd||0)-(a.liquidity?.usd||0))[0]||null;
  sources.push({name:'DEX Screener token pairs',url:marketURL,observedAt});
 }else errors.push('Market provider unavailable: '+String(market.reason?.message||'unknown provider failure'));
 const info=mintResult.status==='fulfilled'?mintResult.value?.value?.data?.parsed:null;
 if(info?.type==='mint'){
  const i=info.info;chain={mintAuthority:i.mintAuthority??null,freezeAuthority:i.freezeAuthority??null,decimals:i.decimals,supplyRaw:i.supply,top10TokenAccountsPct:null,largestTokenAccounts:[],ownerProgram:mintResult.value.value.owner};
  if(supplyResult.status==='fulfilled'&&largestResult.status==='fulfilled'){
   const supply=BigInt(supplyResult.value?.value?.amount||'0');const accounts=largestResult.value?.value||[];
   chain.largestTokenAccounts=accounts.slice(0,10).map(a=>({address:a.address,amountRaw:a.amount}));
   if(supply>0n)chain.top10TokenAccountsPct=Number(accounts.slice(0,10).reduce((sum,a)=>sum+BigInt(a.amount),0n)*10000n/supply)/100;
  }else errors.push('Largest-token-account data unavailable');
  for(const [result,method] of [[mintResult,'getAccountInfo'],[supplyResult,'getTokenSupply'],[largestResult,'getTokenLargestAccounts']])if(result.status==='fulfilled'&&result.value?._sourceEndpoint)sources.push({name:'Solana RPC: '+method,url:result.value._sourceEndpoint,observedAt});
 }else errors.push('Token mint not confirmed by available RPC response');
 return {version:'chainharbor-research-v1',mint,chain:'solana',observedAt,method:'Public data with explicit rule-based risk checks; no LLM verdict',token:pair?.baseToken||{address:mint},market:pair?{pairAddress:pair.pairAddress,dex:pair.dexId,url:pair.url,priceUSD:pair.priceUsd??null,marketCapUSD:pair.marketCap??null,fdvUSD:pair.fdv??null,liquidityUSD:pair.liquidity?.usd??null,volume24hUSD:pair.volume?.h24??null,priceChange:pair.priceChange??{},transactions:pair.txns??{},poolCreatedAt:pair.pairCreatedAt?new Date(pair.pairCreatedAt).toISOString():null}:null,onchain:chain,creator:details?.creator||{status:'not_verified',address:null},holders:details?.holders??null,details,assessment:(()=>{const a=assess(pair,chain);if(details?.holders!==null&&details?.holders!==undefined)a.unknowns=a.unknowns.filter(x=>x!=='Total unique holder count');return a;})(),sources,errors,notes:['Pool creation time is not token launch time.','Largest token accounts are not unique people or necessarily their owners.','Market figures describe the selected indexed pool; coverage can be incomplete.']};
}
async function quote(mint,amountRaw,decimals){
 if(!/^[1-9][0-9]{0,29}$/.test(amountRaw))return reply({error:'Enter a positive raw token amount (maximum 30 digits).'},400);
 const url='https://lite-api.jup.ag/swap/v1/quote?inputMint='+mint+'&outputMint='+SOL+'&amount='+amountRaw+'&slippageBps=100';
 try{
  const q=await getJSON(url);
  if(q.inputMint!==mint||q.outputMint!==SOL||String(q.inAmount)!==amountRaw||!/^\d+$/.test(String(q.outAmount))||!/^\d+$/.test(String(q.otherAmountThreshold)))throw Error('Quote could not be validated');
  return reply({status:'quoted',observedAt:new Date().toISOString(),inputMint:mint,inputAmountRaw:amountRaw,outSOL:Number(q.outAmount)/1e9,minimumOutSOL:Number(q.otherAmountThreshold)/1e9,priceImpactPct:q.priceImpactPct??null,source:url,slippageBps:100,assumedNetworkFeeSOL:null,warning:'Public unsigned quote only. Network and priority fees are not deducted. Route, liquidity and landing can change. No sale has been sent.'});
 }catch{return reply({status:'unavailable',observedAt:new Date().toISOString(),source:url,error:'No validated public sell quote is available. This is not a proof that selling is impossible.'},503);}
}
export async function sentinelRoute(request,env={}){
 const u=new URL(request.url);if(!u.pathname.startsWith('/api/sentinel/'))return null;
 if(u.pathname==='/api/sentinel/usage')return request.method==='POST'?recordPage(request,env):reply({error:'Use POST'},405);
 if(u.pathname==='/api/sentinel/explain'){
  if(request.method!=='POST')return reply({error:'Use POST for report explanations'},405);
  if(env.AI_ENABLED==='true')await recordUsage(env,'ai_request',request);
  return explainReport(request,env,analyze);
 }
 if(request.method!=='GET')return reply({error:'Read-only API'},405);
 if(u.pathname==='/api/sentinel/health')return reply({name:'ChainHarbor',mode:'read-only research beta',free:true,tokenLaunched:false,llmConnected:env.AI_ENABLED==='true'&&Boolean(env.OPENAI_API_KEY&&env.DB),aiDailyLimit:50});
 // Best-effort per-isolate abuse limit. No IPs are persisted or added to reports.
 const client=request.headers.get('CF-Connecting-IP')||'local',minute=Math.floor(Date.now()/60000),seen=recentReads.get(client);
 if(seen?.minute===minute&&seen.count>=20)return reply({error:'Research request limit reached. Try again in a minute.'},429);
 if(recentReads.size>2000)recentReads.clear();
 recentReads.set(client,{minute,count:seen?.minute===minute?seen.count+1:1});
 const mint=u.searchParams.get('mint');if(!validMint(mint))return reply({error:'A valid Solana token mint address is required.'},400);
 if(u.pathname==='/api/sentinel/history')return reply(await snapshots(env,mint));
 if(u.pathname==='/api/sentinel/paperquote')return reply(await researchQuote(mint,u.searchParams.get('direction'),u.searchParams.get('amountRaw')||''));
 if(u.pathname==='/api/sentinel/investigate'){
  const key=new Request(u.origin+'/api/sentinel/investigate?schema=2&mint='+mint),cache=globalThis.caches?.default;
  const hit=cache&&await cache.match(key);if(hit)return hit;
  const base=await analyze(mint,env),data=await investigate(mint,env,base);
  if(cache){const stored=Response.json(data,{headers:{'Cache-Control':'public, max-age=300'}});await cache.put(key,stored);}
  return reply(data);
 }
 if(u.pathname==='/api/sentinel/quote'){await recordUsage(env,'sell_quote',request);return quote(mint,u.searchParams.get('amountRaw')||'');}
 if(u.pathname!=='/api/sentinel/analyze')return reply({error:'Not found'},404);
 await recordUsage(env,u.searchParams.get('purpose')==='watch'?'watch_read':'analysis',request);
 // Cache only public research, keyed by mint, for 30 seconds; never include private user data.
 const key=new Request(u.origin+'/api/sentinel/analyze?mint='+mint),cache=globalThis.caches?.default;
 const hit=cache&&await cache.match(key);if(hit)return hit;
 const report=await analyze(mint,env);report.historySaved=await saveSnapshot(env,report);const result=reply(report);
 if(cache&&result.status===200){const stored=new Response(result.clone().body,{headers:{...Object.fromEntries(result.headers),'Cache-Control':'public, max-age=30'}});await cache.put(key,stored);}
 return result;
}
export async function researchQuote(mint,direction,amountRaw){
 if(!['buy','sell'].includes(direction)||!/^[1-9][0-9]{0,29}$/.test(amountRaw))return {status:'invalid',error:'Use buy/sell and a positive integer raw amount up to 30 digits.'};
 const input=direction==='buy'?SOL:mint,output=direction==='buy'?mint:SOL;
 if(input===output)return {status:'invalid',error:'Input and output assets must differ.'};
 // No taker address: Jupiter returns pricing only. Never build, sign or submit.
 const source='https://api.jup.ag/swap/v2/order?inputMint='+input+'&outputMint='+output+'&amount='+amountRaw;
 try{const q=await getJSON(source);
  if(q.inputMint!==input||q.outputMint!==output||String(q.inAmount)!==amountRaw||!/^\d+$/.test(String(q.outAmount))||BigInt(q.outAmount)<=0n||q.transaction!==null||q.taker)throw Error('Unvalidated quote');
  return {status:'quoted',mint,direction,inputMint:input,outputMint:output,inputRaw:amountRaw,outputRaw:String(q.outAmount),minimumOutputRaw:/^\d+$/.test(String(q.otherAmountThreshold))?String(q.otherAmountThreshold):null,priceImpactPercent:Number.isFinite(q.priceImpact)?q.priceImpact:null,feeBps:q.feeBps??null,routeLabels:(q.routePlan||[]).map(x=>x.swapInfo?.label).filter(x=>typeof x==='string'),observedAt:new Date().toISOString(),source,networkFeesIncluded:false,warning:'Unsigned indicative quote, not an executed trade. Includes provider route fees; actual landing, network fees and price changes are not simulated.'};
 }catch{return {status:'unavailable',observedAt:new Date().toISOString(),source,error:'No validated quote. Provider failure or absent route is not proof of a honeypot.'};}
}
