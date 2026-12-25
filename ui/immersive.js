/* ART01-R: UI-only routing and read-only overview. */
(()=>{
 const home=document.getElementById('realmHome'),overview=document.getElementById('realmOverview'),office=document.getElementById('realmOffice');
 let isHome=true;
 const oldSwitch=switchHub,oldRender=renderHubTabs;
 function view(){overview.hidden=!isHome;office.hidden=isHome;home.classList.toggle('active',isHome);home.setAttribute('aria-current',isHome?'page':'false');if(isHome)document.querySelectorAll('#hubTabs .hub-tab').forEach(b=>{b.classList.remove('active');b.setAttribute('aria-current','false');});}
 switchHub=function(...args){isHome=false;view();return oldSwitch.apply(this,args);};
 renderHubTabs=function(...args){const result=oldRender.apply(this,args);view();return result;};
 home.addEventListener('click',()=>{isHome=true;view();});
 document.querySelectorAll('[data-office]').forEach(b=>b.addEventListener('click',()=>switchHub(b.dataset.office)));
 document.querySelector('[data-home]').addEventListener('click',()=>home.click());
 const e=escapeHtml;
 function refresh(){if(!GameState)return;const s=GameState,g=s.generals?.[0];
 document.getElementById('realmGeneral').innerHTML=g?`<div class="realm-general-name">${e(g.name)}</div><div>${e(getGeneralTaskLabel(g))}</div>`+Object.entries(g.stats||{}).map(([k,v])=>`<div class="realm-stat" style="color:${['#FFFFFF','#9EFF45','#45BFFF','#FF6262'][statRankM02(v)]}"><span>${e(({martial:'武略',scholar:'博學',agri:'農政',craft:'考工',trade:'商賈'})[k]||k)}</span><progress max="100" value="${Number(v)||0}"></progress><span>${Number(v)||0}${k===peakM02(g.stats)?'★':''}</span></div>`).join(''):'尚無在籍將領';
 const facts=[['全境人口',s.population.totalVillagers],['民心',s.morale],['聲望',s.reputation],['財庫',fmtCopper(s.copper)],['糧食（稻）',s.stock.rice||0],['木材',s.stock.wood||0],['石材',s.stock.stone||0]];
 document.getElementById('realmFacts').innerHTML=facts.map(([k,v])=>`<div class="realm-fact"><span>${e(k)}</span><strong>${e(String(v))}</strong></div>`).join('');
 document.getElementById('realmProjects').innerHTML=(s.buildQueue||[]).map(j=>{const pct=Math.min(100,Math.max(0,Math.floor(Math.max(0,...(j.jobs||[]).map(x=>x.p))*100/j.days)))||0;return `<div class="realm-project">${e(j.name||'工程')} · ${pct}%<progress max="100" value="${pct}"></progress></div>`;}).join('')||'目前無施工工程';
 }
 // Replace only the visible scene renderer; preserve its original mini-status output without drawing geometry.
 drawVillageCanvas=function(){if(!GameState)return;const s=GameState;const counts=['rice','hemp','herb'].map(k=>s.fields.filter(f=>f.crop===k).length);document.getElementById('leftMiniStatus').innerHTML=`<div class="mini-stat-cell">稻${counts[0]} / 麻${counts[1]} / 藥${counts[2]} / 其他${s.fields.length-counts.reduce((a,b)=>a+b,0)} 畝</div><div class="mini-stat-cell">閒置勞力：${getIdleVillagers()} 人</div><div class="mini-stat-cell">已建工坊：${s.workshops.length} 座</div>`;refresh();};
 const oldContent=renderHubContent;renderHubContent=function(...args){const result=oldContent.apply(this,args);refresh();view();return result;};
 [home,...document.querySelectorAll('[data-office],[data-home]')].forEach(b=>b.addEventListener('keydown',ev=>{if(['Enter','NumpadEnter','Space'].includes(ev.code))ev.stopPropagation();}));
 view();
})();
