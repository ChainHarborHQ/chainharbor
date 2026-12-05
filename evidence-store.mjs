export async function saveSnapshot(env,report){
 if(!env.DB)return false;
 const snapshot={mint:report.mint,observedAt:report.observedAt,token:report.token,market:report.market,holders:report.holders,creator:report.creator,launch:report.details?.launch??null,flags:report.assessment?.flags??[],sources:report.sources};
 try{await env.DB.batch([
  env.DB.prepare('INSERT OR IGNORE INTO chainharbor_snapshots(mint,observed_at,payload) VALUES(?,?,?)').bind(report.mint,report.observedAt,JSON.stringify(snapshot)),
  env.DB.prepare("DELETE FROM chainharbor_snapshots WHERE observed_at < strftime('%Y-%m-%dT%H:%M:%fZ','now','-30 days')"),
  env.DB.prepare('DELETE FROM chainharbor_snapshots WHERE mint=? AND id NOT IN (SELECT id FROM chainharbor_snapshots WHERE mint=? ORDER BY id DESC LIMIT 200)').bind(report.mint,report.mint),
  env.DB.prepare('DELETE FROM chainharbor_snapshots WHERE id NOT IN (SELECT id FROM chainharbor_snapshots ORDER BY id DESC LIMIT 10000)')
 ]);return true;}catch{return false;}
}
export async function snapshots(env,mint){
 if(!env.DB)return {status:'unavailable',rows:[]};
 try{const r=await env.DB.prepare('SELECT payload FROM chainharbor_snapshots WHERE mint=? ORDER BY observed_at DESC LIMIT 100').bind(mint).all();return {status:'available',rows:(r.results||[]).map(x=>{try{return JSON.parse(x.payload);}catch{return null;}}).filter(Boolean).reverse(),coverage:'Up to 100 public snapshots, collected on research requests, not every trade. Retention: 30 days, 200 per token and 10,000 globally.'};}catch{return {status:'unavailable',rows:[]};}
}
