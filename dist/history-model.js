'use strict';
window.CH_HISTORY_MODEL=(()=>{
 const mintOK=v=>typeof v==='string'&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
 const valid=r=>Boolean(r&&mintOK(r.mint)&&typeof r.observedAt==='string'&&Number.isFinite(Date.parse(r.observedAt))&&Array.isArray(r.sources)&&r.sources.every(s=>s&&typeof s.name==='string'&&typeof s.url==='string'&&/^https:\/\//.test(s.url))&&Array.isArray(r.errors)&&r.errors.every(e=>typeof e==='string')&&Array.isArray(r.notes)&&r.assessment&&Array.isArray(r.assessment.flags)&&r.assessment.flags.every(f=>f&&typeof f.code==='string')&&Array.isArray(r.assessment.unknowns));
 const read=raw=>{try{const rows=JSON.parse(raw||'[]');return Array.isArray(rows)?rows.filter(valid).slice(-40):[];}catch{return [];}};
 const value=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))||Number(v)<0?null:Number(v);
 function compare(before,after,key){
  const a=value(before?.market?.[key]),b=value(after?.market?.[key]);
  const samePool=Boolean(before?.market?.pairAddress&&before.market.pairAddress===after?.market?.pairAddress);
  return {before:a,after:b,samePool,percent:samePool&&a!==null&&a>0&&b!==null?(b/a-1)*100:null};
 }
 function add(rows,r){if(!valid(r))return rows;return [...rows.filter(x=>!(x.mint===r.mint&&x.observedAt===r.observedAt)),r].slice(-40);}
 return {valid,read,value,compare,add};
})();
