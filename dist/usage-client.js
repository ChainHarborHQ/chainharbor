(()=>{
 if(navigator.globalPrivacyControl||/CodexBrowser/i.test(navigator.userAgent))return;
 const route=location.pathname.replace(/\.html$/,'').replace(/\/$/,'');
 const page=({'':'home','/index':'home','/launch':'launch','/privacy':'privacy','/methodology':'methodology'})[route];if(!page)return;
 const day=new Date().toISOString().slice(0,10);let visitorId;
 try{const item=JSON.parse(localStorage.getItem('chainharbor-daily-visit')||'null');visitorId=item?.day===day?item.id:crypto.randomUUID();localStorage.setItem('chainharbor-daily-visit',JSON.stringify({day,id:visitorId}));}catch{visitorId=crypto.randomUUID();}
 fetch('/api/sentinel/usage',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page,visitorId}),keepalive:true}).catch(()=>{});
})();
