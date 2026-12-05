// Bounded public evidence queries. No wallet access, transaction construction or signing.
const TOKEN_PROGRAMS=new Set(['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA','TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb']);
const address=x=>typeof x==='string'&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x);
const signature=x=>typeof x==='string'&&/^[1-9A-HJ-NP-Za-km-z]{64,100}$/.test(x);
export function instructions(tx){return [...(tx?.transaction?.message?.instructions||[]),...(tx?.meta?.innerInstructions||[]).flatMap(x=>x.instructions||[])];}
export function parseEvidence(tx,sig){
 if(!tx||tx.meta?.err!==null||!signature(sig))return null;
 const keys=tx.transaction?.message?.accountKeys||[];
 const signers=keys.filter(x=>x?.signer&&address(x.pubkey)).map(x=>x.pubkey);
 const feePayer=address(keys[0]?.pubkey)?keys[0].pubkey:null;
 const created=[],transfers=[];
 for(const ix of instructions(tx)){
  const p=ix.parsed;
  if(TOKEN_PROGRAMS.has(ix.programId)&&['initializeMint','initializeMint2'].includes(p?.type)&&address(p.info?.mint))created.push({mint:p.info.mint,mintAuthority:p.info.mintAuthority??null,program:ix.programId});
  if(ix.programId==='11111111111111111111111111111111'&&['transfer','transferWithSeed'].includes(p?.type)&&address(p.info?.source)&&address(p.info?.destination)&&Number.isSafeInteger(p.info?.lamports)&&p.info.lamports>0)transfers.push({from:p.info.source,to:p.info.destination,lamports:String(p.info.lamports)});
 }
 return {signature:sig,slot:tx.slot??null,time:Number.isFinite(tx.blockTime)?new Date(tx.blockTime*1000).toISOString():null,feePayer,signers,created,transfers};
}
export function permissionChecks(parsed,owner){
 if(!parsed||!TOKEN_PROGRAMS.has(owner))return {status:'unavailable',checks:[],unknowns:['Mint parser or token program not confirmed']};
 const checks=['mintAuthority','freezeAuthority'].map(name=>({name,available:Object.hasOwn(parsed,name),value:parsed[name]??null}));
 const extensions=Array.isArray(parsed.extensions)?parsed.extensions:[];
 for(const e of extensions)if(typeof e.extension==='string')checks.push({name:e.extension,state:e.state??null});
 return {status:owner==='TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'?'legacy_token_program':extensions.length?'parsed_extensions':'extension_coverage_unconfirmed',checks,unknowns:owner.startsWith('Tokenz')&&!extensions.length?['RPC did not expose parsed Token-2022 extensions; absence is not confirmed']:[]};
}
export function connectionGraph(events,owners){
 const allowed=new Set(owners),edges=[];
 for(const e of new Map((events||[]).map(x=>[x.signature,x])).values())for(const t of e.transfers||[])if(allowed.has(t.to)||allowed.has(t.from))edges.push({...t,signature:e.signature,time:e.time});
 const funding=new Map();for(const e of edges)if(allowed.has(e.to)&&!allowed.has(e.from)){if(!funding.has(e.from))funding.set(e.from,new Set());funding.get(e.from).add(e.to);}
 return {nodes:[...new Set([...owners,...edges.flatMap(x=>[x.from,x.to])])],edges,commonFunders:[...funding].filter(([,v])=>v.size>1).map(([f,v])=>({address:f,recipients:[...v]})),conclusion:'Observed transfers only. Shared funding does not establish common ownership; exchanges and services can fund unrelated users.'};
}
export function tradeSummary(rows,mint){
 const trades=[...new Map((Array.isArray(rows)?rows:[]).filter(r=>r?.attributes&&(r.attributes.from_token_address===mint||r.attributes.to_token_address===mint)).map(r=>[r.id,r.attributes])).values()];
 const buyers=new Set(),sellers=new Set();let buyVolume=0,sellVolume=0;
 for(const t of trades){const side=t.to_token_address===mint?'buy':'sell';if(address(t.tx_from_address))(side==='buy'?buyers:sellers).add(t.tx_from_address);const volume=Number(t.volume_in_usd);if(Number.isFinite(volume)&&volume>=0){if(side==='buy')buyVolume+=volume;else sellVolume+=volume;}}
 return {sampleSize:trades.length,uniqueBuyerAddresses:buyers.size,uniqueSellerAddresses:sellers.size,buyVolumeUSD:buyVolume,sellVolumeUSD:sellVolume,netFlowUSD:buyVolume-sellVolume,oldestObserved:trades.map(x=>x.block_timestamp).filter(x=>Number.isFinite(Date.parse(x))).sort()[0]||null,newestObserved:trades.map(x=>x.block_timestamp).filter(x=>Number.isFinite(Date.parse(x))).sort().at(-1)||null,coverage:'Up to 300 provider-indexed pool trades; addresses are not people and sampled flow is not total market flow.'};
}
export async function investigate(mint,env={},report){
 const observedAt=new Date().toISOString(),errors=[],sources=[],events=[];let calls=0;
 const endpoints=[...new Set([env.SOLANA_RPC_URL||'https://solana-rpc.publicnode.com',env.SOLANA_RPC_FALLBACK_URL||'https://api.mainnet-beta.solana.com'])];
 async function rpc(method,params){
  for(const endpoint of endpoints){
   if(calls>=32)throw Error('Bounded investigation request budget reached');calls++;
   try{const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(6000)});if(!r.ok)continue;const d=await r.json();if(d.error||!Object.hasOwn(d,'result'))continue;sources.push({name:'Solana RPC: '+method,url:endpoint,observedAt});return d.result;}catch{}
  }throw Error(method+' unavailable');
 }
 async function history(wallet,limit=20){const rows=await rpc('getSignaturesForAddress',[wallet,{limit,commitment:'confirmed'}]);return Array.isArray(rows)?rows.filter(x=>signature(x.signature)&&x.err===null):[];}
 async function transaction(sig){try{const tx=await rpc('getTransaction',[sig,{encoding:'jsonParsed',maxSupportedTransactionVersion:0,commitment:'confirmed'}]);const event=parseEvidence(tx,sig);if(event)events.push(event);return event;}catch{return null;}}
 let permissions={status:'unavailable',checks:[],unknowns:['Mint account unavailable']},mintRows=[],initialization=null,creatorRows=[],owners=[],liquidity={status:'unavailable',lockedPercent:null,withdrawalController:null};
 const tokenURL='https://api.jup.ag/tokens/v2/search?query='+mint;
 async function publicJSON(url){if(!url)throw Error('Missing pool');const r=await fetch(url,{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('Provider unavailable');return r.json();}
 const base=await Promise.allSettled([
  rpc('getAccountInfo',[mint,{encoding:'jsonParsed',commitment:'confirmed'}]),
  history(mint,80),publicJSON(tokenURL)
 ]);
 const j=base[2].status==='fulfilled'&&Array.isArray(base[2].value)?base[2].value.find(x=>x.id===mint):null;
 if(base[0].status==='fulfilled'){const a=base[0].value?.value;permissions=permissionChecks(a?.data?.parsed?.type==='mint'?a.data.parsed.info:null,a?.owner);}else errors.push('Mint permission read unavailable');
 if(base[1].status==='fulfilled')mintRows=base[1].value;else errors.push('Mint transaction history unavailable');
 // Only inspect a bounded sample; never call the oldest sampled transaction the token creation.
 const mintSample=[...new Map([...mintRows.slice(-4),...mintRows.slice(0,2)].map(x=>[x.signature,x])).values()];
 const mintTx=await Promise.all(mintSample.map(x=>transaction(x.signature)));
 initialization=mintTx.find(e=>e?.created.some(x=>x.mint===mint))||null;
 const developer=address(report?.creator?.address)?report.creator.address:address(j?.dev)?j.dev:null;
 if(address(developer)){
  try{const rows=await history(developer,12);creatorRows=(await Promise.all(rows.slice(0,4).map(x=>transaction(x.signature)))).filter(Boolean);}catch{errors.push('Developer sample unavailable');}
 }
 const largest=report?.onchain?.largestTokenAccounts?.slice(0,4)||[];
 if(largest.length){try{const result=await rpc('getMultipleAccounts',[largest.map(x=>x.address),{encoding:'jsonParsed',commitment:'confirmed'}]);owners=(result?.value||[]).map((a,i)=>({tokenAccount:largest[i]?.address,owner:a?.data?.parsed?.type==='account'?a.data.parsed.info?.owner:null,amountRaw:largest[i]?.amountRaw})).filter(x=>address(x.owner));}catch{errors.push('Largest token account owner resolution unavailable');}}
 const walletOwners=[...new Set([...owners.map(x=>x.owner),...(address(developer)?[developer]:[])])].slice(0,4);
 // Recent SOL funding sample, not the first funding transaction or a complete wallet graph.
 for(const wallet of walletOwners){if(calls>25)break;try{const rows=await history(wallet,4);if(rows[0]&&!events.some(e=>e.signature===rows[0].signature))await transaction(rows[0].signature);}catch{errors.push('A wallet transfer sample was unavailable');}}
 const pool=report?.market?.pairAddress;
 if(address(pool)&&/raydium/i.test(report?.market?.dex||'')){
  const url='https://api-v3.raydium.io/pools/info/ids?ids='+pool;
  try{const r=await fetch(url,{signal:AbortSignal.timeout(6000)});if(r.ok){const d=await r.json();const p=Array.isArray(d.data)?d.data.find(x=>x.id===pool):null;if(p&&(p.mintA?.address===mint||p.mintB?.address===mint)){const v=p.burnPercent;liquidity={status:'provider_reported_pool_lock',pool,type:p.type??null,lockedPercent:Number.isFinite(v)&&v>=0&&v<=100?v:null,withdrawalController:null,source:url,note:'Pool-specific provider lock percentage; not independently decoded escrow or a token safety guarantee.'};sources.push({name:'Raydium pool details',url,observedAt});}}}catch{errors.push('Pool lock provider unavailable');}
 }
 const launches=creatorRows.flatMap(e=>e.created.filter(x=>x.mint!==mint).map(x=>({...x,signature:e.signature,time:e.time}))).filter((x,i,all)=>all.findIndex(y=>y.mint===x.mint)===i);
 const timeline=[...(initialization?.time?[{type:'mint_initialization',time:initialization.time,signature:initialization.signature,evidence:'onchain_transaction'}]:[]),...(report?.details?.launch?.completedAt?[{type:'graduation',time:report.details.launch.completedAt,evidence:'provider_reported'}]:[]),...(report?.market?.poolCreatedAt?[{type:'selected_pool_creation',time:report.market.poolCreatedAt,evidence:'provider_reported'}]:[])].sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
 const tradesURL=address(pool)?'https://api.geckoterminal.com/api/v2/networks/solana/pools/'+pool+'/trades':null;
 const extras=await Promise.allSettled([publicJSON(tradesURL)]);
 const providerComparison=j?{provider:'Jupiter Tokens V2',holders:Number.isSafeInteger(j.holderCount)?j.holderCount:null,organicScore:Number.isFinite(j.organicScore)?j.organicScore:null,isVerified:j.isVerified===true,suspiciousFlagPresent:Object.hasOwn(j.audit||{},'isSus'),providerDeveloper:address(j.dev)?j.dev:null,providerReportedMintCount:j.audit?.devMints??null,firstIndexedPool:j.firstPool||null,updatedAt:j.updatedAt||null,source:tokenURL,note:'Verification and organic score are provider assessments, not a safety guarantee. First indexed pool is not token creation.'}:null;
 if(j)sources.push({name:'Jupiter Tokens V2',url:tokenURL,observedAt});
 const activity=extras[0].status==='fulfilled'?tradeSummary(extras[0].value?.data,mint):null;if(activity)sources.push({name:'GeckoTerminal sampled pool trades',url:tradesURL,observedAt});
 return {version:'investigation-v1',mint,observedAt,permissions,providerComparison,activity,creation:{status:initialization?'initialization_observed':'not_found_in_sample',transaction:initialization,providerDeveloper:address(developer)?developer:null,identity:'not_established',note:'Initialization signers, fee payer and provider developer are different roles. Initialization alone does not identify a natural person or full launch history.'},creatorHistory:{sampledTransactions:creatorRows.length,otherMintsInitialized:launches,status:'bounded_recent_sample',note:'Empty sample is not evidence that there were no previous launches.'},holders:{resolvedAccounts:owners,coverage:'Up to four largest token accounts; pool/program addresses are not classified as people'},graph:connectionGraph(events,walletOwners),timeline,liquidity,events,sources:[...new Map(sources.map(x=>[x.name+x.url,x])).values()],coverage:{rpcRequests:calls,maximumRequests:32,mintSignatureSample:mintRows.length,decodedMintTransactions:mintTx.filter(Boolean).length,completeHistory:false,backgroundMonitoring:false},errors,notes:['No private identity inferred. No fraud label from price loss alone.','No first-funding claim: the graph uses recent sampled SOL transfers.','No transaction is signed, built or sent.']};
}
