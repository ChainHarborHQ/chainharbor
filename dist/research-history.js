(()=>{
 const texts={
 ar:['سجل الأبحاث','آخر ٤٠ قراءة محفوظة في هذا المتصفح فقط. فتح قراءة قديمة لا يجلب سعرًا حيًا.','كل العملات','العملة المعروضة','تصدير السجل JSON','لا توجد قراءات محفوظة بعد. حلّل عقدًا لتبدأ.','وقت القراءة','العملة','السيولة','القيمة السوقية','علامات المخاطر','فتح القراءة','قراءة محفوظة — ليست تحديثًا حيًا','مجمّع السيولة مختلف أو غير معروف؛ لم نحسب نسبة تغيّر بين المجمّعات.'],
 en:['Research history','The last 40 snapshots stay in this browser only. Opening a snapshot does not request a live price.','All tokens','Displayed token','Export history JSON','No saved snapshots. Analyze a mint to begin.','Observed','Token','Liquidity','Market cap','Risk flags','Open snapshot','Saved snapshot — not a live update','Pool changed or is unknown; no cross-pool percentage was calculated.'],
 fr:['Historique','Les 40 dernières lectures restent dans ce navigateur. Une lecture archivée ne demande pas un prix en direct.','Tous les jetons','Jeton affiché','Exporter JSON','Aucune lecture enregistrée. Analysez un contrat.','Lecture','Jeton','Liquidité','Capitalisation','Alertes','Ouvrir','Lecture archivée — pas en direct','Pool différent ou inconnu : aucun pourcentage entre pools.'],
 nl:['Onderzoeksgeschiedenis','De laatste 40 metingen blijven in deze browser. Een opgeslagen meting vraagt geen live prijs op.','Alle tokens','Getoonde token','Exporteer JSON','Nog geen metingen. Analyseer een token.','Gemeten','Token','Liquiditeit','Marktwaarde','Risicosignalen','Open meting','Opgeslagen meting — niet live','Andere of onbekende pool; geen percentage tussen pools berekend.'],
 es:['Historial','Las últimas 40 lecturas se guardan en este navegador. Abrir una lectura no consulta un precio en vivo.','Todos los tokens','Token mostrado','Exportar JSON','Sin lecturas. Analiza un contrato.','Fecha','Token','Liquidez','Capitalización','Alertas','Abrir lectura','Lectura guardada — no en vivo','Pool distinto o desconocido; no se calcula un porcentaje entre pools.'],
 pt:['Histórico','As últimas 40 leituras ficam neste navegador. Abrir uma leitura não consulta o preço ao vivo.','Todos os tokens','Token exibido','Exportar JSON','Sem leituras. Analise um contrato.','Leitura','Token','Liquidez','Valor de mercado','Alertas','Abrir leitura','Leitura salva — não é atualização ao vivo','Pool diferente ou desconhecido; não calculamos percentuais entre pools.'],
 it:['Cronologia','Le ultime 40 letture restano nel browser. Aprire una lettura non richiede un prezzo in tempo reale.','Tutti i token','Token mostrato','Esporta JSON','Nessuna lettura. Analizza un contratto.','Lettura','Token','Liquidità','Capitalizzazione','Avvisi','Apri lettura','Lettura salvata — non in tempo reale','Pool diverso o sconosciuto; nessuna percentuale tra pool calcolata.'],
 'zh-CN':['研究记录','最近40条快照仅保存在此浏览器。打开快照不会请求实时价格。','所有代币','当前代币','导出JSON','尚无记录，请先分析合约。','记录时间','代币','流动性','市值','风险标记','打开快照','历史快照，非实时更新','流动池不同或未知，不计算跨池变化百分比。'],
 ja:['調査履歴','最新40件はこのブラウザーに保存されます。履歴を開いても現在価格は取得しません。','すべてのトークン','表示中のトークン','JSON書き出し','履歴はありません。コントラクトを分析してください。','取得時刻','トークン','流動性','時価総額','リスク項目','履歴を開く','保存済み履歴 — リアルタイムではありません','プールが異なるか不明のため、プール間の変化率は計算しません。'],
 ko:['연구 기록','최근 40개 기록은 이 브라우저에만 저장됩니다. 기록을 열어도 실시간 가격을 요청하지 않습니다.','모든 토큰','표시 중인 토큰','JSON 내보내기','기록이 없습니다. 먼저 토큰을 분석하세요.','관측 시각','토큰','유동성','시가총액','위험 항목','기록 열기','저장된 기록 — 실시간 아님','풀이 다르거나 불명확하므로 풀 간 변동률을 계산하지 않습니다.']
 };
 const t=texts[window.CH_LANG]||texts.en,model=window.CH_HISTORY_MODEL;
 window.CH_HISTORY_TEXT=t;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const panel=el('section');panel.className='panel history-panel';panel.id='research-history';
 panel.append(el('h2',t[0]),el('p',t[1]));
 const controls=el('div');controls.className='history-controls';
 const filter=el('select');filter.setAttribute('aria-label',t[0]);
 for(const [value,label] of [['all',t[2]],['current',t[3]]]){const o=el('option',label);o.value=value;filter.append(o);}
 const download=el('button',t[4]);download.className='secondary';download.type='button';controls.append(filter,download);panel.append(controls);
 const rowsBox=el('div');rowsBox.className='history-table';panel.append(rowsBox);document.getElementById('workspace').append(panel);
 let currentMint=null;
 function records(){try{return model.read(localStorage.getItem('chainharbor-reports-v1'));}catch{return [];}}
 const cash=v=>model.value(v)===null?'—':new Intl.NumberFormat(window.CH_LANG,{style:'currency',currency:'USD',maximumFractionDigits:2}).format(Number(v));
 function draw(){
  const all=records(),rows=all.filter(r=>filter.value!=='current'||r.mint===currentMint).reverse();download.disabled=!all.length;rowsBox.replaceChildren();
  if(!rows.length){rowsBox.append(el('p',t[5]));return;}
  const table=el('table'),head=el('thead'),header=el('tr');for(const label of [t[6],t[7],t[8],t[9],t[10],'']){const h=el('th',label);h.scope='col';header.append(h);}head.append(header);table.append(head);
  const body=el('tbody');for(const r of rows){const row=el('tr');
   for(const s of [new Date(r.observedAt).toLocaleString(window.CH_LANG),r.token?.symbol||r.token?.name||r.mint.slice(0,8)+'…',cash(r.market?.liquidityUSD),cash(r.market?.marketCapUSD),String(r.assessment.flags.length)])row.append(el('td',s));
   const cell=el('td'),button=el('button',t[11]);button.type='button';button.className='text-button';button.addEventListener('click',()=>window.dispatchEvent(new CustomEvent('chainharbor:open-snapshot',{detail:r})));cell.append(button);row.append(cell);body.append(row);
  }table.append(body);rowsBox.append(table);
 }
 window.addEventListener('chainharbor:history-update',draw);filter.addEventListener('change',draw);
 download.addEventListener('click',()=>{const r=records();if(!r.length)return;const u=URL.createObjectURL(new Blob([JSON.stringify({project:'ChainHarbor',exportedAt:new Date().toISOString(),mode:'browser-saved research snapshots',reports:r},null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download='chainharbor-history-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});
 window.addEventListener('chainharbor:report',e=>{currentMint=e.detail.mint;draw();});window.addEventListener('storage',e=>{if(e.key==='chainharbor-reports-v1')draw();});draw();
})();
