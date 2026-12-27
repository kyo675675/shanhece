/* UI02-04: presentation adapter. No game state writes, save keys or rules. */
(() => {
  'use strict';
  const main = document.getElementById('hubTabs');
  const body = document.getElementById('hubBody');
  const bar = document.getElementById('hubSubTabs');
  const toggle = document.getElementById('navCollapse');
  const stage = document.querySelector('main.stage');
  const originalTabs = renderHubTabs, originalContent = renderHubContent;
  const scroll = new Map(), anchors = new Map();
  let renderedKey = '', serial = 0, censusSection='population';
  window.SHSelectCensus=function(key){censusSection=key;if(activeHub==='census')renderHubContent();};
  const descriptions = {
    edict:'五大施政綱領與執掌將領',census:'人口、醫療、在野與在籍將領',
    agri:'耕地、狩獵、家畜育種',workshop:'百工匠與工坊生產',
    trade:'村口行商、商隊、商約、倉庫、交易所',build:'施工人力、隊列與建築',
    academy:'科技分支與指派研究',military:'軍務、部隊、後勤與各國情報'
  };
  const short = {edict:'政令',census:'戶籍',agri:'農牧',workshop:'工坊',trade:'商貿',build:'營造',academy:'格物',military:'軍事'};
  // These are UI-only routing keys; the existing game continues to own selections.
  const pageKey = () => activeHub + ':' + ({
    trade:activeTradeSubTab,workshop:activeWorkshopFilter,build:cat32,
    academy:academyBranch,military:militaryTab
  }[activeHub] ?? 'overview');
  const counts = () => {
    if (!GameState) return {};
    const s = GameState;
    return {
      census: (s.gateCandidates?.length || 0),
      agri: (s.pendingHarvestQueue?.length || 0),
      military: Number(!!s.raidState?.active) + (s.roster || []).filter(p=>p.transport&&!p.assetsSettled&&p.state==='decision').length
    };
  };
  const pendingNames = {census:'在野將領候選',agri:'待確認輪作',military:'敵襲及待令部隊'};
  // Remove office ordinals only from rendered text; preserve lookup keys and original labels.
  const officeLabel = label => label.replace(/[一二三四五六七八]、(?=政令司|戶籍(?:冊|與醫療)|農牧司|工坊|商貿司|村莊建設|格物院|兵馬司)/g, '');
  function cleanOfficeText(){
    const walker=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){const n=walker.currentNode;const clean=officeLabel(n.nodeValue);if(clean!==n.nodeValue)n.nodeValue=clean;}
    if(activeHub==='census'){const depot=body.querySelector('details[data-group=depot32]');if(depot)depot.hidden=true;}
  }
  function decorateMain(){
    const pending = counts();
    main.querySelectorAll('.hub-tab').forEach((b,i) => {
      const hub = HUB_LIST[i];
      if (!hub) return;
      const count = pending[hub.id] || 0;
      const label = officeLabel(hub.label) + '：' + descriptions[hub.id] + (count ? '；'+pendingNames[hub.id]+' '+count+' 項' : '');
      b.title = label; b.setAttribute('aria-label',label);
      b.setAttribute('aria-current', activeHub===hub.id?'page':'false');
      b.dataset.navRoute = hub.id; // Reserved integration point for future configurable shortcuts.
      b.textContent = '';
      const full = document.createElement('span'); full.className = 'nav-full'; full.textContent = officeLabel(hub.label);
      const compact = document.createElement('span'); compact.className = 'nav-short'; compact.textContent = short[hub.id];
      b.append(full,compact);
      if(count){const badge=document.createElement('span');badge.className='nav-count';badge.textContent=String(count);b.append(badge);}
    });
  }
  renderHubTabs = function(...args){
    const focused=main.contains(document.activeElement)?document.activeElement?.dataset?.navRoute:null;
    const value=originalTabs.apply(this,args);decorateMain();
    if(focused) [...main.querySelectorAll('button')].find(b=>b.dataset.navRoute===focused)?.focus({preventScroll:true});
    return value;
  };
  const selectors = {
    trade:"button[onclick^=\"activeTradeSubTab=\"]",
    workshop:"button[onclick^=\"activeWorkshopFilter=\"]",
    military:"button[onclick^=\"selectMilitaryTab(\"]",
    academy:"button[onclick^=\"selectAcademyBranch(\"]",
    build:"button[onclick^=\"cat32=\"]"
  };
  function createButton(label, selected, callback){
    const b=document.createElement('button');b.type='button';b.className='sub-nav-button';
    b.textContent=label;b.title=label;b.setAttribute('aria-pressed',String(selected));
    if(selected)b.classList.add('active');b.addEventListener('click',callback);bar.append(b);return b;
  }
  function buildSecondary(){
    const oldLeft=bar.scrollLeft, priorFocus=document.activeElement?.dataset?.subRoute;
    bar.replaceChildren();
    const selector=selectors[activeHub];
    const sources=selector?[...body.querySelectorAll(selector)]:[];
    if(sources.length){
      sources.forEach((source,i)=>{
        const selected=activeHub==='military'?source.getAttribute('aria-selected')==='true':activeHub==='trade'?source.classList.contains('btn-crimson'):activeHub==='workshop'?source.classList.contains('btn-amber'):source.disabled;
        const b=createButton(source.textContent.trim(),selected,()=>{if(!source.disabled)source.click();});
        b.dataset.subRoute=activeHub+':'+i;
        // Preserve the original control and handler in its own DOM; use the proxy as the accessible entry.
        source.classList.add('nav-source-control');source.tabIndex=-1;
      });
      const mil=body.querySelector('.mil-nav');if(mil && !mil.querySelector('button:not(.nav-source-control)'))mil.classList.add('nav-source-row');
    }else if(activeHub==='census'){
      const entries=[['population','人口與醫療'],['wild','招募將領'],['roster','在籍將領'],['finance','戶計簿']];
      for(const node of body.children){
        const title=node.querySelector('.section-title > span, .section-title, summary')?.textContent||'';
        let key=node.matches('details[data-group=finance]')?'finance':node.matches('.panel-box')?(title.includes('在野將領')?'wild':title.includes('在籍將領')?'roster':title.includes('人口編制')?'population':null):null;
        if(key){node.hidden=key!==censusSection;if(key==='finance'&&!node.hidden){node.open=true;expandedAgri.add('finance');}}
      }
      for(const [key,label] of entries){const b=createButton(label,key===censusSection,()=>{censusSection=key;renderHubContent();body.scrollTop=0;});b.dataset.subRoute='census:'+key;}
    }else{
      const sections=[...body.children].filter(n=>n.matches('.panel-box,details.card-item')&&!n.hidden);
      // For offices without subpages, expose the real existing sections as scroll anchors.
      const labels={}[activeHub];
      const targets=sections.length?sections:[body];
      const selected=Math.min(anchors.get(activeHub)||0,targets.length-1);
      targets.forEach((target,i)=>{
        const title=target.querySelector('.section-title > span, .section-title, summary')?.textContent.trim();
        const label=labels?.[i]||title?.split('（')[0].split('・')[0].trim()||'功能總覽';
        const b=createButton(label,i===selected,()=>{
          anchors.set(activeHub,i);
          bar.querySelectorAll('button').forEach((x,j)=>{x.classList.toggle('active',i===j);x.setAttribute('aria-pressed',String(i===j));});
          if(target.matches('details'))target.open=true;
          else if(target.classList.contains('ui-panel-collapsed'))target.querySelector(':scope > .section-title .ui-panel-fold')?.click();
          body.scrollTop=target===body?0:body.scrollTop+target.getBoundingClientRect().top-body.getBoundingClientRect().top;
          scroll.set(pageKey(),body.scrollTop);
        });b.dataset.subRoute=activeHub+':'+i;
      });
    }
    bar.scrollLeft=oldLeft;
    if(priorFocus) [...bar.children].find(b=>b.dataset.subRoute===priorFocus)?.focus({preventScroll:true});
  }
  renderHubContent = function(...args){
    const next=pageKey(), changed=next!==renderedKey;
    if(renderedKey)scroll.set(renderedKey,body.scrollTop);
    const value=originalContent.apply(this,args);
    renderedKey=next;cleanOfficeText();buildSecondary();decorateMain();
    const token=++serial;
    if(changed){
      const saved=scroll.get(next)||0;
      body.scrollTop=saved;
      // Existing subpage handlers may reset scroll after rendering: restore after that handler returns.
      queueMicrotask(()=>{if(token===serial&&renderedKey===next)body.scrollTop=saved;});
    }
    return value;
  };
  body.addEventListener('scroll',()=>{if(renderedKey)scroll.set(renderedKey,body.scrollTop);},{passive:true});
  toggle.addEventListener('click',()=>{
    const collapsed=stage.classList.toggle('nav-collapsed');
    toggle.setAttribute('aria-expanded',String(!collapsed));toggle.title=collapsed?'展開官署導覽':'收合官署導覽';
    toggle.textContent=collapsed?'展開':'收合導覽';
    if(GameState)requestAnimationFrame(()=>drawVillageCanvas());
  });
  // Navigation buttons should receive native Enter/Space activation, not the game's time shortcuts.
  [main,bar,toggle].forEach(n=>n.addEventListener('keydown',e=>{
    if(['Enter','NumpadEnter','Space'].includes(e.code)&&e.target.closest('button'))e.stopPropagation();
  }));
})();
