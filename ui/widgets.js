/* UI02-05: enhance existing rendered controls; session-only view state. */
(() => {
 'use strict';
 const hub=document.getElementById('hubBody'), drawer=document.getElementById('warehouseDrawer');
 const modal=document.getElementById('modalDialog'), pinbar=document.getElementById('uiPinnedSummary');
 const expanded=new Set(), tableState=new Map(), panelRefs=new Map();
 let pinned=null, currentView='';
 const viewKey=()=>activeHub+':'+({trade:activeTradeSubTab,workshop:activeWorkshopFilter,build:cat32,academy:academyBranch,military:militaryTab}[activeHub]??'overview');
 function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);return b;}
 function cleanText(el){const copy=el.cloneNode(true);copy.querySelectorAll('.ui-panel-actions,button').forEach(n=>n.remove());return copy.textContent.replace(/\s+/g,' ').trim();}
 function refreshPin(){
   const target=pinned&&panelRefs.get(pinned);
   pinbar.hidden=!target;pinbar.replaceChildren();
   if(!target)return;
   const title=target.querySelector(':scope > .section-title');const label=cleanText(title);
   const span=document.createElement('span');span.className='ui-pin-text';span.textContent='固定摘要｜'+label;span.title=label;
   pinbar.append(span,button('定位',()=>{const b=target.getBoundingClientRect();hub.scrollTop+=b.top-hub.getBoundingClientRect().top;}),button('取消固定',()=>{pinned=null;syncPanelButtons();refreshPin();}));
 }
 function syncPanelButtons(){for(const [id,p] of panelRefs){const b=p.querySelector('.ui-panel-pin');if(b){b.setAttribute('aria-pressed',String(id===pinned));b.textContent=id===pinned?'已固定':'固定摘要';}}}
 function enhancePanels(){
   currentView=viewKey();panelRefs.clear();
   // Only main office panels, never alert panels, dialogs or inner cards.
   const panels=[...hub.children].filter(n=>n.matches('.panel-box'));
   const seen=new Map();
   for(const p of panels){
     const title=p.querySelector(':scope > .section-title');if(!title)continue;
     if(p.style.borderColor || /緊急通報|警告|敵襲軍情/.test(title.textContent))continue;
     const name=cleanText(title).split(/[（(｜]/)[0].replace(/\d+/g,'#').trim();
     const ix=seen.get(name)||0;seen.set(name,ix+1);
     const id=currentView+'|'+name+'|'+ix;panelRefs.set(id,p);
     p.classList.toggle('ui-panel-collapsed',!expanded.has(id));
     let actions=title.querySelector('.ui-panel-actions');
     if(!actions){
       actions=document.createElement('span');actions.className='ui-panel-actions';
       const fold=button('收合',()=>{const closed=p.classList.toggle('ui-panel-collapsed');if(closed)expanded.delete(id);else expanded.add(id);fold.textContent=closed?'展開':'收合';fold.setAttribute('aria-expanded',String(!closed));});
       fold.className='ui-panel-fold';
       const pin=button('固定摘要',()=>{pinned=pinned===id?null:id;syncPanelButtons();refreshPin();});pin.className='ui-panel-pin';
       actions.append(fold,pin);title.append(actions);
     }
     const f=actions.querySelector('.ui-panel-fold');f.textContent=!expanded.has(id)?'展開':'收合';f.setAttribute('aria-expanded',String(expanded.has(id)));
   }
   syncPanelButtons();refreshPin();
 }
 function enhanceGrade(root){
   const palette=['#eeeeee','#65bd65','#629cff','#f05b5b'];
   root.querySelectorAll('span[style*="color:"]:not(.ui-grade)').forEach(s=>{
     // Match the exact original M02 colors and only the candidate/roster area.
     const raw=s.style.color.toLowerCase();const rank=palette.findIndex(hex=>{
       const n=parseInt(hex.slice(1),16);return raw===hex||raw===`rgb(${n>>16}, ${n>>8&255}, ${n&255})`;
     });
     if(rank<0)return;
     s.classList.add('ui-grade');s.dataset.grade=String(rank+1);
     const mark=document.createElement('span');mark.className='ui-grade-marker';mark.textContent=['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][rank];
     s.prepend(mark);s.title=['白階','綠階','藍階','紅階'][rank]+(s.textContent.includes('★')?'｜最高五維':'');
   });
 }
 function enhanceProgress(root){
   root.querySelectorAll('.progress-track').forEach(track=>{
     const fill=track.querySelector('.progress-fill');if(!fill)return;
     const match=fill.style.width.match(/^([\d.]+)%$/);if(!match)return;
     const pct=Math.max(0,Math.min(100,Math.round(Number(match[1]))));
     track.classList.add('ui-progress-labeled');track.setAttribute('role','progressbar');track.setAttribute('aria-label','進度');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');track.setAttribute('aria-valuenow',String(pct));
     let label=track.querySelector('.ui-progress-label');if(!label){label=document.createElement('span');label.className='ui-progress-label';label.setAttribute('aria-hidden','true');track.append(label);}
     if(label.textContent!==pct+'%')label.textContent=pct+'%';
   });
 }
 function enhanceControls(root){
   root.querySelectorAll('button:disabled:not([title])').forEach(b=>{b.title='目前無法操作；請查看原頁面的條件、庫存或名額說明。';b.dataset.uiDisabledHint='1';});
   root.querySelectorAll('button[data-ui-disabled-hint]:not(:disabled)').forEach(b=>{delete b.dataset.uiDisabledHint;b.removeAttribute('title');});
   root.querySelectorAll('button[onclick^="dismissGeneralToVillager("],button[onclick^="cancelBuildQueue("]').forEach(b=>{
     if(b.classList.contains('ui-danger'))return;
     b.classList.add('ui-danger');const mark=document.createElement('span');mark.className='ui-risk-mark';mark.textContent='⚠';b.prepend(mark);
   });
 }
 function enhanceLedger(){
   const table=drawer?.querySelector('table.warehouse-ledger');if(!table||table.dataset.uiLedger==='1')return;
   const tbody=table.tBodies[0], headers=[...table.querySelectorAll('thead th')];if(!tbody||headers.length!==3)return;
   table.dataset.uiLedger='1';
   const key=table.getAttribute('aria-label')||'warehouse';
   const state=tableState.get(key)||{q:'',col:-1,dir:1};tableState.set(key,state);
   const rows=[...tbody.rows], normal=rows.filter(r=>r.cells.length===3);
   const ui=document.createElement('div');ui.className='ui-ledger-tools';
   const label=document.createElement('label');label.htmlFor='uiWarehouseSearch';label.textContent='品項搜尋';
   const search=document.createElement('input');search.type='text';search.id='uiWarehouseSearch';search.placeholder='輸入品項名稱';search.value=state.q;
   const count=document.createElement('span');count.setAttribute('aria-live','polite');
   const originals=headers.map(x=>x.textContent.trim());
   const sortButtons=headers.map((th,i)=>{
     const b=button(originals[i],()=>{state.dir=state.col===i?-state.dir:1;state.col=i;apply();});th.replaceChildren(b);return b;
   });
   function apply(){
     const q=state.q.trim().toLocaleLowerCase();
     let list=normal.slice();if(state.col>=0)list.sort((a,b)=>{
       let x=a.cells[state.col].textContent.trim(),y=b.cells[state.col].textContent.trim();
       const diff=state.col===0?x.localeCompare(y,'zh-Hant'):Number(x.replace(/[^\d.-]/g,''))-Number(y.replace(/[^\d.-]/g,''));
       return state.dir*diff;
     });
     list.forEach(r=>{r.hidden=!r.cells[0].textContent.toLocaleLowerCase().includes(q);tbody.append(r);});
     headers.forEach((th,i)=>{th.setAttribute('aria-sort',state.col===i?(state.dir===1?'ascending':'descending'):'none');sortButtons[i].textContent=originals[i]+(state.col===i?(state.dir===1?' ▲':' ▼'):' ↕');});
     count.textContent='顯示 '+normal.filter(r=>!r.hidden).length+'／'+normal.length+' 項';
   }
   search.addEventListener('input',()=>{state.q=search.value;apply();});
   ui.append(label,search,button('重設',()=>{state.q='';state.col=-1;state.dir=1;search.value='';apply();}),count);table.before(ui);apply();
 }
 // Confirm only verified irreversible/partly refundable actions. Existing confirmation flows stay intact.
 document.addEventListener('click',e=>{
   const b=e.target.closest?.('button');if(!b||b.disabled)return;const code=b.getAttribute('onclick')||'';
   const message=code.startsWith('dismissGeneralToVillager(')?'確定將此將領轉為一般村民？原有將領身份及專長將不再保留。':code.startsWith('cancelBuildQueue(')?'確定取消工程？已動工部分將依原遊戲規則退還部分材料。':'';
   if(message&&!window.confirm(message)){e.preventDefault();e.stopImmediatePropagation();}
 },true);
 // Existing game clock shortcuts must not trigger when a button has keyboard focus.
 [hub,drawer,modal,pinbar,document.querySelector('header'),document.querySelector('footer')].filter(Boolean).forEach(root=>root.addEventListener('keydown',e=>{if(['Enter','NumpadEnter','Space'].includes(e.code)&&e.target.closest('button,summary'))e.stopPropagation();}));
 const original=renderHubContent;
 renderHubContent=function(...args){const value=original.apply(this,args);enhancePanels();enhanceGrade(hub);enhanceProgress(hub);enhanceControls(hub);return value;};
 const watch=(root,fn)=>{
   if(!root)return;let busy=false;
   const observer=new MutationObserver(()=>{if(busy)return;busy=true;observer.disconnect();try{fn(root);}finally{busy=false;observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','style']});}});
   observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','style']});fn(root);
 };
 watch(drawer,root=>{enhanceLedger();enhanceControls(root);});
 watch(modal,root=>{enhanceGrade(root);enhanceProgress(root);enhanceControls(root);});
})();
