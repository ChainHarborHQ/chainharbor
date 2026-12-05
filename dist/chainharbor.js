'use strict';
const L=window.CH_L,locale=window.CH_LANG||'ar';
const tr=(key,ar)=>L?.[key]||ar;
const $=id=>document.getElementById(id);
const API='/api/sentinel/';
let report=null,analysisGeneration=0;
const money=v=>v===null||v===undefined||!Number.isFinite(Number(v))?tr('unknown','غير متاح'):new Intl.NumberFormat(locale,{style:'currency',currency:'USD',maximumFractionDigits:Number(v)<.01?10:2}).format(Number(v));
const num=v=>v===null||v===undefined?tr('unknown','غير متاح'):new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(Number(v));
function node(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function append(id,children){$(id).replaceChildren(...children);}
async function request(path){const r=await fetch(API+path,{signal:AbortSignal.timeout(22000)});const d=await r.json();if(!r.ok)throw Error(d.error||'تعذر الوصول إلى البيانات');return d;}
async function browserMarketFallback(r){
 if(r.market)return r;
 const url='https://api.dexscreener.com/token-pairs/v1/solana/'+encodeURIComponent(r.mint);
 try{
  const response=await fetch(url,{signal:AbortSignal.timeout(6000)});if(!response.ok)return r;
  const rows=await response.json();if(!Array.isArray(rows))return r;
  const p=rows.filter(x=>x.chainId==='solana'&&x.baseToken?.address===r.mint).sort((a,b)=>(b.liquidity?.usd||0)-(a.liquidity?.usd||0))[0];if(!p)return r;
  const at=new Date().toISOString();r.token=p.baseToken;r.market={pairAddress:p.pairAddress,dex:p.dexId,url:p.url,priceUSD:p.priceUsd??null,marketCapUSD:p.marketCap??null,fdvUSD:p.fdv??null,liquidityUSD:p.liquidity?.usd??null,volume24hUSD:p.volume?.h24??null,priceChange:p.priceChange??{},transactions:p.txns??{},poolCreatedAt:p.pairCreatedAt?new Date(p.pairCreatedAt).toISOString():null};
  r.sources.push({name:'DEX Screener token pairs — direct browser fallback',url,observedAt:at});r.notes.push('Market snapshot retrieved directly by this browser because the server market read was unavailable.');
  r.errors=r.errors.filter(x=>!x.startsWith('Market provider unavailable'));r.assessment.unknowns=r.assessment.unknowns.filter(x=>x!=='Indexed market / executable route');
  if(Number.isFinite(p.liquidity?.usd)&&p.liquidity.usd<10000)r.assessment.flags.push({level:'high',code:'thin_liquidity',text:'Displayed pool liquidity is below $10,000.'});
  if(Number.isFinite(p.priceChange?.h1)&&p.priceChange.h1<=-50)r.assessment.flags.push({level:'high',code:'rapid_drop',text:'One-hour change is -50% or below; not proof of fraud.'});
  if(r.assessment.flags.length)r.assessment.status='risk_flags_detected';
 }catch{}
 return r;
}
const flags={thin_liquidity:'سيولة المجمّع المعروضة أقل من ١٠ آلاف دولار؛ الصفقة الكبيرة قد تحرك السعر بقوة.',mint_authority:'صلاحية إصدار توكنات إضافية ما زالت موجودة.',freeze_authority:'صلاحية تجميد حسابات التوكن ما زالت موجودة.',concentration:'أكبر ١٠ حسابات توكن تملك ٥٠٪ أو أكثر من المعروض. قد تشمل مجمّعات وبرامج.',rapid_drop:'تغيّر السعر خلال ساعة بلغ سالب ٥٠٪ أو أقل. ده وحده مش دليل احتيال.'};
const unknown={ 'Total unique holder count':'عدد الحاملين الفريدين','Creator identity and launch history':'هوية المنشئ وتاريخ إطلاقاته','Liquidity lock / withdrawal control':'قفل السيولة ومن يتحكم في سحبها','Linked or common-control wallets':'العلاقة أو التحكم المشترك بين المحافظ','Indexed market / executable route':'سوق مفهرس ومسار قابل للتنفيذ','Mint authorities and largest token accounts':'صلاحيات العقد وأكبر حسابات التوكن'};
function history(){try{return window.CH_HISTORY_MODEL.read(localStorage.getItem('chainharbor-reports-v1'));}catch{return [];}}
function compare(r,persist=true){
 const records=history(),old=records.filter(x=>x.mint===r.mint&&Date.parse(x.observedAt)<Date.parse(r.observedAt)).at(-1),rows=[];
 if(!old)rows.push(node('p',tr('first','دي أول قراءة محفوظة للعقد في المتصفح ده. أعد التحليل لاحقًا لمقارنة التغيّر.')));
 else {
  rows.push(node('p',tr('compare','مقارنة بقراءة')+' '+new Date(old.observedAt).toLocaleString(locale)));
  for(const [key,label] of [['liquidityUSD',L?.metrics?.[1]||'السيولة'],['marketCapUSD',L?.metrics?.[0]||'القيمة السوقية'],['priceUSD',locale==='ar'?'السعر':'Price / USD']]){
   const d=window.CH_HISTORY_MODEL.compare(old,r,key);
   rows.push(node('div',label+': '+money(d.before)+' → '+money(d.after)+(d.percent!==null?' ('+d.percent.toFixed(2)+'%)':''),'change'));
  }
  if(!window.CH_HISTORY_MODEL.compare(old,r,'priceUSD').samePool)rows.push(node('p',window.CH_HISTORY_TEXT?.[13]||(locale==='ar'?'المجمّع مختلف أو غير معروف؛ لم نحسب نسبة تغيّر بين المجمّعات.':'Pool changed or is unknown; no cross-pool percentage was calculated.'),'note'));
 }
 append('changes',rows);
 if(persist)try{localStorage.setItem('chainharbor-reports-v1',JSON.stringify(window.CH_HISTORY_MODEL.add(records,r)));}catch{$('changes').append(node('p',tr('savedError','حفظ القراءة محليًا غير متاح في هذا المتصفح.')));}
}
function render(r,persist=true){
 renderContractDetails(r);
 report=r;$('report').hidden=false;$('token-name').textContent=r.token?.name||r.token?.symbol||tr('report','تقرير العقد');$('token-address').textContent=r.mint;$('observed').textContent=(tr('observed','قراءة')+': ')+new Date(r.observedAt).toLocaleString(locale);
 append('metrics',[[(L?.metrics?.[0]||'القيمة السوقية'),money(r.market?.marketCapUSD)],[(L?.metrics?.[1]||'سيولة المجمّع'),money(r.market?.liquidityUSD)],[(L?.metrics?.[2]||'حجم تداول ٢٤ ساعة'),money(r.market?.volume24hUSD)],[(L?.metrics?.[3]||'تركيز أكبر ١٠ حسابات'),r.onchain?.top10TokenAccountsPct==null?tr('unknown','غير متاح'):num(r.onchain.top10TokenAccountsPct)+'%']].map(([label,value])=>{const box=node('div',undefined,'metric');box.append(node('span',label),node('strong',value));return box;}));
 append('flags',r.assessment.flags.length?r.assessment.flags.map(f=>node('p',(L?.flags?.[['thin_liquidity','mint_authority','freeze_authority','concentration','rapid_drop'].indexOf(f.code)]||flags[f.code]||f.text),'flag')):[node('p',tr('clear','الفحوص المتاحة لم ترصد العلامات المحددة. التقييم غير مكتمل، ولا يعني أن العملة آمنة.'))]);
 append('unknowns',r.assessment.unknowns.map(x=>node('li',(L?.unknowns?.[['Total unique holder count','Creator identity and launch history','Liquidity lock / withdrawal control','Linked or common-control wallets','Indexed market / executable route','Mint authorities and largest token accounts'].indexOf(x)]||unknown[x]||x))));
 append('accounts',(r.onchain?.largestTokenAccounts||[]).map((a,i)=>{const e=node('a',(i+1)+'. '+a.address,'account');e.href='https://solscan.io/account/'+a.address;e.target='_blank';e.rel='noopener noreferrer';return e;}));
 if(!r.onchain?.largestTokenAccounts?.length)$('accounts').append(node('p',tr('accountsUnknown','بيانات أكبر الحسابات غير متاحة من المصدر الآن.')));
 append('sources',r.sources.map(s=>{const row=node('div',undefined,'source'),a=node('a',s.url);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';row.append(node('strong',s.name),a,node('small',new Date(s.observedAt).toLocaleString(locale)));return row;}));
 append('errors',r.errors.map(e=>node('li',tr('partial','بيانات غير مكتملة')+': '+e)));
 $('method-notes').textContent=tr('poolTime','وقت إنشاء المجمّع')+': '+(r.market?.poolCreatedAt?new Date(r.market.poolCreatedAt).toLocaleString(locale):tr('unknown','غير متاح'))+(' · '+tr('poolNote','ليس وقت إطلاق العملة. النموذج الحالي قائم على قواعد، ولا يوجد نموذج ذكاء اصطناعي متصل.'));
 $('quote-result').textContent='';$('quote-button').disabled=!Number.isInteger(r.onchain?.decimals);if($('quote-button').disabled)$('quote-result').textContent=tr('quoteDisabled','فحص الكمية متوقف لعدم تأكيد عدد المنازل العشرية للتوكن.');
 compare(r,persist);
 window.dispatchEvent(new CustomEvent('chainharbor:report',{detail:r}));
}
function renderContractDetails(r){
 const ar=locale==='ar',u=tr('unknown','غير متاح'),d=r.details;
 let panel=$('contract-details');if(!panel){panel=node('section',undefined,'panel');panel.id='contract-details';$('metrics').after(panel);}
 panel.replaceChildren(node('h3',ar?'تفاصيل العقد والإنشاء والحاملين':'Contract, launch and holder details'));
 const time=v=>v?new Date(v).toLocaleString(locale):u;
 const rows=[
 ['عدد عناوين الحاملين (مفهرس)','Indexed holder addresses',num(r.holders)],
 ['منصة الإنشاء (تصنيف المصدر)','Launch platform (provider classification)',d?.launchPlatform?.name||u],
 ['منصة التداول الحالية','Current trading DEX',r.market?.dex||u],
 ['السعر بالدولار','Price / USD',money(r.market?.priceUSD)],
 ['التقييم المخفف بالكامل','Fully diluted valuation',money(r.market?.fdvUSD)],
 ['برنامج التوكن','Token program',r.onchain?.ownerProgram||u],
 ['المعروض الخام','Raw supply',r.onchain?.supplyRaw??u],
 ['المنازل العشرية','Decimals',r.onchain?.decimals??u],
 ['صلاحية الإصدار','Mint authority',r.onchain?(r.onchain.mintAuthority||(ar?'ملغاة':'Revoked')):u],
 ['صلاحية التجميد','Freeze authority',r.onchain?(r.onchain.freezeAuthority||(ar?'ملغاة':'Revoked')):u],
 ['عنوان المطوّر حسب المصدر','Provider-reported developer',r.creator?.address||u],
 ['حصة المطوّر حسب المصدر','Provider-reported developer holdings',r.creator?.holdingPct==null?u:r.creator.holdingPct+'%'],
 ['عنوان مجمّع التداول','Trading pool address',r.market?.pairAddress||u],
 ['وقت إنشاء المجمّع، وليس إطلاق التوكن','Pool creation time, not token launch',time(r.market?.poolCreatedAt)],
 ['اكتمال منحنى الشراء','Bonding curve progress',d?.launch?.progressPct==null?u:num(d.launch.progressPct)+'%'],
 ['حالة الاكتمال حسب المصدر','Graduation status per provider',d?.launch?.completed==null?u:d.launch.completed?(ar?'مكتمل':'Completed'):(ar?'لم يكتمل':'Not completed')],
 ['وقت الاكتمال','Graduation time',time(d?.launch?.completedAt)],
 ['مجمّع الانتقال','Graduation destination pool',d?.launch?.destinationPool||u],
 ['آخر تحديث لعدد الحاملين','Holder count updated',time(d?.holdersUpdatedAt)]
 ];
 for(const period of ['m5','h1','h6','h24']){const t=r.market?.transactions?.[period];rows.push(['شراء / بيع — '+period,'Buys / sells — '+period,t?num(t.buys)+' / '+num(t.sells):u]);}
 const dl=node('dl',undefined,'contract-grid');for(const [a,b,v] of rows)dl.append(node('dt',ar?a:b),node('dd',String(v)));panel.append(dl);
 panel.append(node('p',ar?'الحاملون عناوين حسب فهرسة المصدر، وليسوا عدد أشخاص. تصنيف المنصة وعنوان المطوّر بيانات مصدر خارجي، وليسا إثباتًا للهوية. نقص البيانات لا يعني صفرًا.':'Holders are provider-indexed addresses, not people. Platform classification and developer address are external metadata, not verified identity. Missing data does not mean zero.','note'));
 if(d?.description)panel.append(node('p',d.description));
 for(const url of d?.websites||[]){const a=node('a',ar?'رابط المشروع حسب المصدر':'Provider-listed project link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';panel.append(a);}
}
$('analyze-form').addEventListener('submit',async e=>{e.preventDefault();const mint=$('mint').value.trim();if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)){$('status').textContent=tr('invalid','اكتب عنوان عقد سولانا صحيحًا.');return;}const generation=++analysisGeneration,button=$('analyze-button');button.disabled=true;$('status').textContent=tr('loading','جاري قراءة مصادر السوق والبلوكتشين…');try{const r=await browserMarketFallback(await request('analyze?mint='+encodeURIComponent(mint)));if(generation!==analysisGeneration)return;render(r);$('status').textContent=r.errors.length?tr('ready','التقرير جاهز، وفيه بيانات غير متاحة موضحة أدناه.'):tr('ready','التقرير جاهز. راجع الأدلة وحدود الفحص قبل القرار.');}catch{$('status').textContent=tr('failed','تعذر جلب التقرير الآن. جرّب لاحقًا؛ لم نعرض بيانات افتراضية بدلًا من المصدر.');}finally{if(generation===analysisGeneration)button.disabled=false;}});
$('example').addEventListener('click',()=>{$('mint').value='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';$('analyze-form').requestSubmit();});
$('quote-form').addEventListener('submit',async e=>{e.preventDefault();if(!report)return;const targetReport=report;const amount=$('quantity').value.trim(),decimals=report.onchain?.decimals;if(!/^\d+(\.\d+)?$/.test(amount)||!Number.isInteger(decimals)||decimals<0||decimals>30){$('quote-result').textContent=tr('quoteAmount','اكتب كمية موجبة صالحة، مع توفر بيانات منازل التوكن.');return;}const [whole,fraction='']=amount.split('.');if(fraction.length>decimals){$('quote-result').textContent=tr('quoteAmount','الكمية تتجاوز المنازل العشرية المسموحة للتوكن.');return;}const raw=(whole+fraction.padEnd(decimals,'0')).replace(/^0+/,'');if(!raw||raw.length>30){$('quote-result').textContent=tr('quoteAmount','الكمية صفر أو كبيرة جدًا.');return;}$('quote-button').disabled=true;$('quote-result').textContent=tr('quoteWait','جاري طلب عرض بيع عام غير موقّع…');try{const q=await request('quote?mint='+encodeURIComponent(targetReport.mint)+'&amountRaw='+raw);if(report!==targetReport)return;$('quote-result').textContent=(L?.quoteLabels?.[0]||'عرض البيع')+': '+Number(q.outSOL).toFixed(8)+' SOL\n'+(L?.quoteLabels?.[1]||'الحد الأدنى عند سماح ١٪ انزلاق')+': '+Number(q.minimumOutSOL).toFixed(8)+' SOL\n'+(L?.quoteLabels?.[2]||'قبل رسوم الشبكة والأولوية')+' · '+new Date(q.observedAt).toLocaleTimeString(locale);targetReport.sellQuote=q;}catch{$('quote-result').textContent=tr('quoteNone','مفيش عرض بيع موثق متاح من المزوّد الآن. ده لا يثبت استحالة البيع؛ لن نختلق نتيجة.');}finally{$('quote-button').disabled=false;}});
$('download').addEventListener('click',()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='chainharbor-'+report.mint+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});

window.addEventListener('chainharbor:open-snapshot',e=>{
 const r=e.detail;if(!window.CH_HISTORY_MODEL.valid(r))return;
 ++analysisGeneration;$('analyze-button').disabled=false;$('mint').value=r.mint;render(r,false);
 $('status').textContent=window.CH_HISTORY_TEXT?.[12]||(locale==='ar'?'قراءة محفوظة — ليست تحديثًا حيًا':'Saved snapshot — not a live update');
 $('report').scrollIntoView({behavior:'smooth',block:'start'});
});
