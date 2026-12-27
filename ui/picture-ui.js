/* ART01-R2: original artwork + live data + accessible hotspots. UI only. */
(()=>{
const $=id=>document.getElementById(id),shell=document.createElement('div');shell.id='pictureShell';document.body.append(shell);
const pos=(el,x,y,w,h)=>Object.assign(el.style,{left:x/1536*100+'%',top:y/864*100+'%',width:w/1536*100+'%',height:h/864*100+'%'});
function patch(id,x,y,w,h,cls=''){const d=document.createElement('div');d.id=id;d.className='patch '+cls;pos(d,x,y,w,h);shell.append(d);return d;}
function hot(label,x,y,w,h,fn){const b=document.createElement('button');b.type='button';b.className='hot';b.title=label;b.setAttribute('aria-label',label);pos(b,x,y,w,h);b.addEventListener('click',fn);shell.append(b);return b;}
const panel=document.createElement('section');panel.className='picture-panel';panel.hidden=true;panel.innerHTML='<div class="picture-tools"><strong id="pictureTitle"></strong><span id="pictureRoutes"></span><button type="button" id="pictureBack">返回領地</button></div><div class="picture-extra" id="pictureExtra" hidden></div>';shell.append(panel);
const office=$('realmOffice'),extra=$('pictureExtra'),warehouse=document.querySelector('.warehouse-strip'),controls=document.querySelector('.command-controls'),metrics=document.querySelector('.beacon-metrics'),dev=$('devStrip');panel.append(office);extra.append(warehouse,controls,metrics,dev);
const oldSwitch=switchHub;let selected=null,mode='home';
function mark(b){selected?.classList.remove('chosen');selected=b;b?.classList.add('chosen');}
function home(){mode='home';panel.hidden=true;$('realmHome').click();mark(null);}
function showOffice(id,sub,census){
 mode='office';panel.hidden=false;extra.hidden=true;office.hidden=false;oldSwitch(id);
 if(sub){if(id==='military')selectMilitaryTab(sub);else if(id==='trade'){activeTradeSubTab=sub;renderHubContent();}}
 if(id==='census')SHSelectCensus(census||'population');
 $('pictureTitle').textContent=(HUB_LIST.find(h=>h.id===id)?.label||id).replace(/^[一二三四五六七八]、/,'');
}
function drawer(kind,cat){
 mode=kind;panel.hidden=false;office.hidden=true;extra.hidden=false;
 $('pictureTitle').textContent=kind==='warehouse'?'倉儲總覽':'系統與完整狀態';
 warehouse.hidden=kind!=='warehouse';controls.hidden=metrics.hidden=kind==='warehouse';dev.hidden=kind!=='system';
 if(kind==='system'&&devModeUnlocked)devRender();
 if(kind==='warehouse'){if(!warehouseExpanded)toggleWarehouseBar();if(cat)toggleWarehouseDrawer(cat);renderWarehouseGrid();}
}
const routes=[
 ['領地總覽',[]],
 ['人口與將領',[['人口與醫療','census',null,'population'],['招募將領','census',null,'wild'],['在籍將領','census',null,'roster']]],
 ['政令與財務',[['政令司','edict'],['戶計簿','census',null,'finance']]],
 ['農牧與工坊',[['農牧司','agri'],['工坊','workshop']]],
 ['營造與倉儲',[['村莊建設','build'],['村庫','warehouse'],['商貿司倉庫','trade','stash'],['軍營庫部','military','store']]],
 ['軍事',[['軍務總覽','military','overview'],['折衝府','military','army'],['兵部','military','dept'],['庫部','military','store'],['行軍司','military','missions']]],
 ['商業',[['村口交易','trade','gate'],['遠行商隊','trade','caravan'],['交易所','trade','exchange'],['商約','trade','contract'],['商報及情報','trade','reports']]],
 ['科技與國情',[['格物院','academy'],['各國情報','military','nation'],['山河輿圖','map']]],
 ['系統',[['遊戲系統','system']]]
];
const routeButtons=[];
function routeAction(entry){
 if(entry[1]==='warehouse'||entry[1]==='system')drawer(entry[1]);
 else if(entry[1]==='map')SHMap.open();
 else showOffice(entry[1],entry[2],entry[3]);
}
function group(index,which=0){
 const [title,entries]=routes[index];
 if(!entries.length){home();mark(routeButtons[index]);return;}
 mark(routeButtons[index]);$('pictureRoutes').replaceChildren();
 entries.forEach((entry,i)=>{const b=document.createElement('button');b.textContent=entry[0];b.className=i===which?'route-active':'';b.setAttribute('aria-pressed',String(i===which));b.onclick=()=>group(index,i);$('pictureRoutes').append(b);});
 routeAction(entries[which]||entries[0]);$('pictureTitle').textContent=title+'・'+(entries[which]||entries[0])[0];
}
function direct(id,sub,census){
 if(sub==null&&id==="military")sub="overview";if(sub==null&&id==="trade")sub="gate";if(census==null&&id==="census")census="population";
 for(let i=1;i<routes.length;i++){const entries=routes[i][1],j=entries.findIndex(r=>r[1]===id&&(sub==null||r[2]===sub)&&(census==null||r[3]===census));if(j>=0){group(i,j);return;}}
 $('pictureRoutes').replaceChildren();showOffice(id,sub,census);
}
function openWarehouse(cat){group(4,1);if(cat)toggleWarehouseDrawer(cat);}
switchHub=function(id){direct(id);};
$('pictureBack').onclick=()=>group(0);
routes.forEach(([name],i)=>{const b=hot(name,8,143+i*60,174,56,()=>group(i));b.classList.add('visible-route');b.textContent=name;routeButtons.push(b);});
[['領地概況',()=>group(0)],['建築管理',()=>direct('build')],['人口管理',()=>direct('census',null,'population')],['資源收支',()=>openWarehouse()]].forEach(([n,f],i)=>hot(n,214+i*150,90,145,47,f));
[['建造',()=>direct('build')],['招募',()=>direct('census',null,'population')],['訓練',()=>direct('military','army')],['戶計簿',()=>direct('census',null,'finance')],['貿易',()=>direct('trade','gate')],['政令',()=>direct('edict')]].forEach(([n,f],i)=>{const b=hot(n,211+i*98,657,82,91,f);b.classList.add('visible-shortcut');b.textContent=n;});
const mapButton=hot('山河輿圖',814,657,110,91,()=>SHMap.open());mapButton.classList.add('visible-shortcut');mapButton.textContent='山河輿圖';
hot('系統',1487,5,45,58,()=>group(8));const seal=document.createElement('div');seal.className='secret-seal';seal.setAttribute('aria-hidden','true');pos(seal,0,0,267,70);seal.addEventListener('click',()=>{const was=devModeUnlocked;handleBrandSealClick();if(!was&&devModeUnlocked)drawer('system');});shell.append(seal);hot('事件紀錄',24,787,135,44,openAllLogsModal);const turnButton=hot('完成回合',1276,784,248,48,()=>{if(!$('modalBackdrop').classList.contains('open'))advanceOneDay()});turnButton.className='turn-finish';turnButton.style.position='absolute';turnButton.style.cssText+=';background:#303d33;color:#f9e9c7;border:1px solid #b59b6e;font-size:clamp(13px,1.2vw,21px);opacity:1;z-index:12';
const cmdButton=hot('共同指揮',1080,784,185,48,batPanel);cmdButton.className='command-panel-btn';cmdButton.textContent='共同指揮';cmdButton.style.cssText+=';position:absolute;background:#473c2e;color:#f9e9c7;border:1px solid #b59b6e;z-index:12';
const resourceBar=document.createElement('div');resourceBar.id='fixResourceBar';pos(resourceBar,272,4,1207,61);shell.append(resourceBar);
const fields=[
 ['pPop','村內人口',()=>direct('census',null,'population')],['pIdle','閒置人口',()=>direct('census',null,'population')],
 ['pFood','口糧',()=>openWarehouse('food')],['pMoney','村落財庫',()=>direct('census',null,'finance')],
 ['pWood','木材',()=>openWarehouse(ITEMS.wood.cat)],['pStone','石材',()=>openWarehouse(ITEMS.stone.cat)],
 ['pWarehouse','三署總倉容',()=>openWarehouse()],['pRep','聲望',null],['pMorale','民心',moraleDetails32],['pDate','回合',null]
];
for(const [id,label,fn] of fields){const node=document.createElement(fn?'button':'div');node.className='fix-resource';node.innerHTML='<small>'+label+'</small><strong id="'+id+'"></strong>';if(fn){node.type='button';node.onclick=fn;}resourceBar.append(node);}
const warning=document.createElement('button');warning.id='fixRaidNotice';warning.type='button';warning.onclick=()=>direct('military','overview');pos(warning,211,66,635,23);shell.append(warning);
const supplyNotice=document.createElement("button");supplyNotice.id="fixSupplyNotice";supplyNotice.type="button";supplyNotice.onclick=moraleDetails32;pos(supplyNotice,850,66,318,23);shell.append(supplyNotice);
patch('pGeneral',1350,90,171,201);patch('pPortraitNote',1183,270,162,22,'portrait-note');patch('pFacts',1191,344,329,107);patch('pProjectCount',1344,471,90,25,'metric');patch('pProjects',1189,501,331,148);patch('pLog',178,788,891,41);patch('pSpeed',1381,790,143,34,'metric');
hot('查看將領名冊',1182,88,340,210,()=>direct('census',null,'roster'));hot('領地詳細狀態',1190,344,330,108,()=>drawer('system'));hot('工程管理',1189,500,330,150,()=>direct('build'));
function refreshEventTicker(s){
 const log=$('pLog'),value=(s.logs||[]).slice(0,2).map(l=>'第 '+l.day+' 回合｜'+l.text).join('　　　');
 if(log.dataset.text===value)return;log.dataset.text=value;log.title=value;
 const inner=document.createElement('span');inner.textContent=value;log.replaceChildren(inner);
 requestAnimationFrame(()=>{if(!inner.isConnected)return;const overflow=inner.scrollWidth-log.clientWidth+10;if(overflow>0){inner.style.setProperty('--ticker-shift',-overflow+'px');inner.style.setProperty('--ticker-duration',Math.max(7,overflow/35)+'s');inner.classList.add('ticker-moving');}});
}
function refresh(){if(!GameState)return;const s=GameState,g=s.generals?.[0],e=escapeHtml;const text=(id,v)=>$(id).textContent=v;const n=v=>Number(v||0).toLocaleString('zh-TW');text('pPop',n(away32(0))+' / '+n(capacity32(0)));$('pPop').title='全境 '+n(s.population.totalVillagers)+'人；村內人數／民房床位';text('pIdle',n(getIdleVillagers()));text('pFood',n(getAvailableFoodUnits()));text('pMoney',fmtCopper(s.copper));text('pWood',n(s.stock.wood));text('pStone',n(s.stock.stone));text('pRep',n(s.reputation));text('pMorale',n(s.morale));$('pMorale').title=moraleText32();const used=getWarehouseUsed()+getCaravanStashUsed()+campUsed34(),cap=getWarehouseCapacity()+postStorage()+capacity32(2)*200;text('pWarehouse',n(used)+' / '+n(cap)+' · '+(cap?Math.round(used*100/cap):0)+'%');$('pWarehouse').title='村庫 '+getWarehouseUsed()+'/'+getWarehouseCapacity()+'；商棧 '+getCaravanStashUsed()+'/'+postStorage()+'；軍營 '+campUsed34()+'/'+(capacity32(2)*200);const notice=$('fixRaidNotice');notice.textContent=raidStatus32();notice.classList.toggle('danger',!!s.raidState.active);const bad=s.moraleAudit?.changes?.filter(x=>x.requested<0)||[];supplyNotice.textContent=bad.length?'民心警示：'+[...new Set(bad.map(x=>x.reason.split('缺糧')[0].split('草料')[0]))].join('、'):'民心／補給明細';supplyNotice.title=moraleText32();supplyNotice.classList.toggle('danger',!!bad.length);const c=getCalendarInfo(s.day);text('pDate',`第${c.year}年 ${c.seasonName}・${c.dayInSeason}日`);text('pPortraitNote','示意立繪');text('pProjectCount',`（${s.buildQueue.length}項）`);$('pGeneral').innerHTML=g?`<strong style="color:#e6ca87;font-size:1.5cqw">${e(g.name)}</strong><div style="font-size:.95cqw">${e(getGeneralTaskLabel(g))}</div>`+Object.entries(attributes32).map(([k,label])=>{const v=g.stats?.[k]||0;return `<div class="statline" style="color:${colorM02(statRankM02(v))}"><span>${e(label)}</span><progress max="100" value="${v}"></progress><span>${v}${k===peakM02(g.stats)?'★':''}</span></div>`}).join(''):'尚無在籍將領';$('pFacts').innerHTML=[['人口',n(s.population.totalVillagers)],['民心',s.morale],['城防',getDefenseValues().peaceDef]].map(([k,v])=>`<div class="factsline"><span>${k}</span><strong>${e(v)}</strong></div>`).join('');$('pProjects').innerHTML=(s.buildQueue||[]).slice(0,3).map(j=>{const pct=Math.min(100,Math.max(0,Math.floor(Math.max(0,...(j.jobs||[]).map(x=>x.p))*100/j.days)))||0;return `<div class="projectline">${e((names32[j.k]||'工程')+' '+(j.name||''))}　${pct}%<progress max="100" value="${pct}"></progress></div>`}).join('')||'目前無施工工程';refreshEventTicker(s);$('pSpeed').hidden=true;cmdButton.textContent=m02Group()?'P'+m02Seat()+' 村莊 · 共同指揮':'共同指揮';turnButton.textContent=(batWorld().players.length>1?'P'+batWorld().actor+' · ':'')+'第 '+s.day+' 回合 · 完成回合';}
const oldRender=renderHubContent;renderHubContent=function(...a){const r=oldRender.apply(this,a);if(mode!=='office')office.hidden=true;refresh();return r;};const oldUpdate=updateAllUI;updateAllUI=function(...a){const r=oldUpdate.apply(this,a);if(mode!=='office')office.hidden=true;refresh();return r;};const oldSpeed=setGameSpeed;setGameSpeed=function(...a){const r=oldSpeed.apply(this,a);refresh();return r;};
shell.addEventListener('keydown',ev=>{if(ev.target.closest('button')&&['Enter','NumpadEnter','Space'].includes(ev.code))ev.stopPropagation();});
document.body.classList.add('picture-ready');group(0);
})();
