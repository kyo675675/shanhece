/* 山河策 · 九州輿圖。座標用原圖百分比，時間與路徑由世界核心提供。 */
(()=>{
'use strict';
const {min,max,round,ceil,floor}=Math;
const clip=(n,lo,hi)=>max(lo,min(hi,n));
const colors=['#e9cb78','#38b8a1','#bc8062','#de6650','#aa7796','#7aabde','#d38c45','#bd9042','#82ac61','#8e88d2','#c96585','#7897a7','#87be99'];
const pt=t=>[9*t.x,5*t.y];
const E=Core.escape;
const tab=(what,label,active=false)=>`<button type="button" data-do="${what}" class="${active?'am-on':''}">${label}</button>`;
// 村道只參與畫面插值，沿用出發時已結算的路程與糧餉。
function travel(g,places,ids,ratio) {
  const towns=ids.map(id=>places[id]);
  const legs=ids.slice(1).map((id,i)=>towns[i].player||towns[i+1].player?1:Core.dist(g,ids[i],id));
  let remain=ratio*legs.reduce((n,a)=>n+a,0);
  for(let i=0;i<legs.length;i++) {
    if(remain<=legs[i]){
      const a=towns[i],b=towns[i+1],f=remain/legs[i];
      return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f};
    }
    remain-=legs[i];
  }
  return towns[towns.length-1];
}
function tracks(g,v,places) {
  const out=[];
  function push(a,b,r,name,kind,detail,path){
    if(!places[a]||!places[b]) return;
    const ids=path||Core.path(a,b);
    if(!ids.length) return;
    out.push({ids,id:b,name,kind,detail,...travel(g,places,ids,clip(r,0,1))});
  }
  for(const p of g.players){
    const prefix=p===v?'':p.name+' · ',home=Core.sitePoint(p.site).id;
    for(const [n,t] of Trade.routes(g,p).entries()){
      const c=p.trade.teams[n];
      const path=c.city?[Economy.anchor(g,c.city)]:Core.path(t.from,t.to);
      if(!c.city){
        const returning=c.manual?c.homeward:c.i===c.legs.length-1;
        const first=c.manual?(c.outbound??t.from===p.home):c.i===0;
        if(returning)path.push(home);
        else if(first)path.unshift(home);
      }
      push(path[0],path[path.length-1],t.progress,prefix+t.name,'商',c.city?'停靠 '+Economy.name(g,c.city):'到站還有 '+c.left+' 日',path);
    }
    for(const m of Core.armies(p)){
    if(!Core.mission(m.target)&&!Core.bandit(m.target)){
      const path=[home,...Core.path(p.home,m.start),...Core.path(m.start,m.target).slice(1)];
      if(m.route){
       out.push({ids:path,id:m.target,name:prefix+(m.back?'班師':m.stop?.arrived?m.stop.spent>=2?'行營':'停駐':'出征'),kind:'軍',detail:m.count+' 兵 · '+(m.stop?.arrived?'餘 '+(m.stop.hours-m.stop.spent)+' 時辰後'+(m.stop.turn?'返村':'續行'):m.left+' 日'),x:m.x,y:m.y,trail:m.route});continue
      }
      if(m.back) path.reverse();
      push(path[0],path[path.length-1],1-m.left/m.days,prefix+(m.back?'班師':'出征'),'軍',m.count+' 兵 · '+m.left+' 日',path);
    } else if(m) push(home,home,0,prefix+Core.targetName(g,m.target),'軍',m.count+' 兵 · '+m.left+' 日',[home]);
    }
  }
  for(const c of Object.values(g.state.posts||{})){
    const own=Object.values(c.stores[v.id]?.stock||{}).reduce((n,q)=>n+q,0);
    if(own||c.hp&&c.owner===1)out.push({ids:[v.home],id:v.home,name:'野外行營',kind:'營',detail:'寄存 '+own+' 件 · '+(c.owner===1?(c.hp?'木柵 '+c.hp:'無木柵'):'已失守'),x:c.x,y:c.y})
  }
   const visible=new Set();
   for(const w of g.wars) {
    const from=Fronts.roadEnd(w),to=Fronts.roadStart(w);
    if(w.owner!==1&&Fronts.concealed(g,w))continue;
    if(g.towns[to].owner===1||g.towns[from].owner===1||Core.sight(g,v,from).rank>=3||w.owner===1){
      visible.add(String(w.id));
      const status=w.lock?'接戰':w.blockedBy?'退路受阻':w.exit?.hold||w.pausedReturn?'留守':w.back?'撤返':w.reinforce?'增援':'出征';
      const detail=w.owner===1?status+' · '+w.men+' 兵 · '+(w.carts||0)+' 車'+(w.exit?.trail?' · 山徑':'')+(w.duration?' · 餘 '+ceil(Fronts.remaining(w))+' 時辰':''):status;
      if(w.track)out.push({ids:[from,to],id:to,name:Data.realms[w.owner]+status,kind:w.owner===1?'援':'敵',detail,x:w.x,y:w.y,...(w.owner===1?{trail:w.track}:{})});
      else push(from,to,w.duration?w.progress/w.duration:1-(w.arrival-g.day)/Core.dist(g,from,to),Data.realms[w.owner]+status,w.owner===1?'援':'敵',detail,[from,to])
    }
  }
  for(const [id,r] of Object.entries(g.state.contacts||{})){
    const age=g.day*12+(g.state.hour||0)-r.clock;
    if(visible.has(id)||age>36||age<0)continue;
    push(r.from,r.to,r.fraction,Data.realms[r.owner]+'最後目擊','敵',age+' 時辰前 · '+(age>12?'情報過時':r.sources.length>1?r.sources.length+' 軍互證':'單一軍報')+' · 當時約 '+r.men+' 人',[r.from,r.to])
    if(Number.isFinite(r.x))Object.assign(out.at(-1),{x:r.x,y:r.y})
  }
  if(v.spy){
    const home=Core.sitePoint(v.site).id;
    push(home,v.spy.target,1-v.spy.left/(max(1,ceil(Core.dist(g,v.home,v.spy.target)/5)+floor(v.spy.rank/2))),'斥候','探',v.spy.left+' 日後回報',[home,...Core.path(v.home,v.spy.target)]);
  }
  return out;
}
function mount(el,g,v,ui) {
  const towns=g.towns,all=Object.values(towns);
  const villages=g.players.map(player=>({...Core.sitePoint(player.site),player,name:player.name}));
  const places={...towns,...Object.fromEntries(villages.map(p=>[p.id,p]))};
  const home=Core.sitePoint(v.site),teams=tracks(g,v,places);
  function siteScale(q){
    const t=towns[q.anchor],span=Math.hypot((t.x-q.x)/100,(t.y-q.y)/180);
    return clip(42/(span*max(el.clientWidth,el.clientHeight*1.8)),2.7,10)
  }
  const state=ui.atlas??={};
  if(state.seat!==v.id||state.home!==home.id){
    Object.assign(state,{seat:v.id,home:home.id,x:home.x,y:home.y,scale:siteScale(home),id:home.id,mode:'realm',rank:3,card:true});
  }
  if(!places[state.id])state.id=home.id;
  const target=g.mode==='short'?g.goal:all.filter(t=>t.owner>1).sort((a,b)=>Core.dist(g,v.home,a.id)-Core.dist(g,v.home,b.id))[0]?.id||g.goal;
  const captured=all.filter(t=>t.owner===1).length;
  const short=g.mode==='short';
  const points=ids=>ids.map(id=>pt(places[id]).join(',')).join(' ');
  const tradeLabels=t=>t.goods.slice(0,2).map(k=>Data.items[k].name).join(' · ');
  const tie=t=>{
    if(t.owner===1)return '本國';
    if(!t.owner)return '中立';
    const r=Fronts.rel(g,1,t.owner);
    return r.war?'交戰':r.truce>=g.day?'停戰至 '+r.truce+' 日':r.alliance>=g.day?'共同防禦':r.pact>=g.day?'互不侵犯':r.trade>=g.day?'通商協定':'正常往來'
  };
  const options=all.slice().sort((a,b)=>a.owner-b.owner||Core.dist(g,v.home,a.id)-Core.dist(g,v.home,b.id)).map(t=>`<option value="${t.id}" ${t.id===state.id?'selected':''}>${E(t.name)} · ${Data.realms[t.owner]}</option>`).join('');
  el.innerHTML=`<section class="am" aria-label="九州輿圖">
    <div class="am-viewport">
      <div class="am-world">
        <div class="am-tiles" aria-hidden="true"><img src="art/asia-0.webp" alt="" draggable="false"><img src="art/asia-1.webp" alt="" draggable="false"><img src="art/asia-2.webp" alt="" draggable="false"><img src="art/asia-3.webp" alt="" draggable="false"><img src="art/asia-4.webp" alt="" draggable="false"><img src="art/asia-5.webp" alt="" draggable="false"><img src="art/asia-6.webp" alt="" draggable="false"><img src="art/asia-7.webp" alt="" draggable="false"><img src="art/asia-8.webp" alt="" draggable="false"><img src="art/asia-9.webp" alt="" draggable="false"><img src="art/asia-10.webp" alt="" draggable="false"><img src="art/asia-11.webp" alt="" draggable="false"><img src="art/asia-12.webp" alt="" draggable="false"><img src="art/asia-13.webp" alt="" draggable="false"><img src="art/asia-14.webp" alt="" draggable="false"><img src="art/asia-15.webp" alt="" draggable="false"></div>
        <svg class="am-roads" viewBox="0 0 900 500" preserveAspectRatio="none">
          <defs>${colors.map((c,i)=>`<radialGradient id="am-g${i}"><stop stop-color="${c}" stop-opacity=".56"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs>
          <g class="am-mist">${all.map(t=>`<circle cx="${t.x*9}" cy="${t.y*5}" r="${t.seat?47:33}" fill="url(#am-g${t.owner})"/>`).join('')}</g>
          <path d="${Core.edges.map(([a,b])=>'M'+pt(towns[a])+'L'+pt(towns[b])).join('')}" class="am-net"/>
          <polyline class="am-selected"/>
          ${(g.league?.plans||[]).map(p=>`<polyline class="am-plan" fill="none" style="stroke:#ffaf47;stroke-width:2;stroke-dasharray:6 3" points="${points(Core.path(p.from,p.target))}"/>`).join('')}
          ${villages.map(q=>`<polyline points="${points([q.id,q.anchor])}" class="am-lane"/>`).join('')}
          ${teams.map(t=>`<polyline points="${t.trail?t.trail.map(a=>pt(a).join(',')).join(' '):points(t.ids)}" class="am-transit" data-kind="${t.kind}" style="stroke:${t.kind==='敵'?'#ff5945':t.kind==='商'?'#ffe187':'#8dfbd6'}"/>`).join('')}
        </svg>
        <div class="am-pins"></div>
        ${teams.map((t,i)=>`<button class="am-party" data-do="team:${i}" data-kind="${t.kind}" title="${E(t.name+' · '+t.detail)}" style="left:${t.x}%;top:${t.y}%;margin-left:${(i%3)*9}px">${t.kind}</button>`).join('')}
      </div>
    </div>
    <div class="am-top">
      <div class="am-title"><span>九州輿圖</span><small>中原王朝　${captured} / 62 城</small></div>
      <div class="am-flex">${tab('home','本村')+tab('sites','村址')+tab('target',(short?'目標 ':'前線 ')+E(towns[target].name))}</div>
      <input type="search" placeholder="輸入村名、城名或編號" aria-label="篩選地點" data-find-place>
      <select aria-label="尋找城池"  data-field="city"><optgroup label="村莊">${villages.map(q=>`<option value="${q.id}">${E(q.name)} · ${q.ref}</option>`).join('')}</optgroup><optgroup label="城鎮">${options}</optgroup></select>
      <div class="am-flex am-modes">${tab('mode:realm','勢力')+tab('mode:market','商貨')+tab('mode:intel','軍情')+tab('mode:resource','資源')+tab('mode:ties','外交')+tab('legend','圖例')}</div>
      <div class="map-legend" hidden>金色虛線為聯合作戰計畫，實際隊伍依位置顯示。金色為商隊，青色為己方，紅色為敵軍。資源層只顯示已探明產區。</div>
    </div>
    <aside class="am-info"></aside>
    <div class="am-foot">
      <div class="am-controls">${tab('minus','−')+tab('fit','全圖')+tab('plus','＋')+tab('exit',ui.atlasOrigin?'返回原頁':'回村莊')}</div>
      <div class="am-tip">${ui.plot?'點沿途空地加入集結點 · Esc 取消':'拖曳移動　滾輪縮放　點選城池查閱'}</div>
    </div>
    ${teams.length?`<div class="am-list"><input type="search" aria-label="搜尋行軍及商隊" placeholder="搜尋隊伍或目的地" oninput="UI.filter(this,'button')">${teams.map((t,i)=>tab('team:'+i,`<b>${t.kind}</b> ${E(t.name)} · ${E(t.detail)}`)).join('')}</div>`:''}
  </section>`;
  const root=el.querySelector('.am'),world=root.querySelector('.am-world'),pane=root.querySelector('.am-info'),viewport=root.querySelector('.am-viewport'),pins=root.querySelector('.am-pins');
  let W,H,A,B,X,Y,drag=null,ignore=false;
  function info(){
    pane.hidden=!state.card;
    if(!state.card) return;
    const place=places[state.id];
    if(place.player){
      const p=place.player,mine=p===v,reason=mine?Core.moveBlocked(g,v):'';
      pane.innerHTML=`<header><div><small>${mine?'本村':'盟村'}　·　${place.ref}</small>
       <h3>${E(p.name)}</h3></div>${tab('close','×')}</header>
       <div class="am-inside">
        ${League.mapCard(g,v,state.id,p)}<div class="am-path">村址　${place.ref}　·　鄰近 ${E(towns[p.home].name)}</div>
        <div class="am-stats"><div>人口<b>${p.pop} 人</b></div><div>駐軍<b>${Core.count(p.troops)} 人</b></div><div>民心<b>${p.morale}</b></div></div>
        <div class="am-flex">${tab('city:'+p.home,'前往鄰城')+tab(mine?'exit':'coop',mine?'回村莊':'盟村援助',true)}</div>
        ${mine?`<div class="am-flex">${tab('sites','選址遷村')}</div><small>${reason||'遷村保留人口、建築與物資。每座本國城鎮只接一村。'}</small>`:''}
       </div>`;
      if(reason)pane.querySelector('[data-do=sites]').disabled=true;
      return
    }
    const id=state.id,t=towns[id],s=Core.sight(g,v,id),friendly=t.owner===1,hostile=t.owner>1;
    const rank=state.rank,days=Core.dist(g,v.home,id);
    const incoming=g.wars.filter(w=>(w.back?Fronts.roadEnd(w):w.to)===id&&!w.exit?.hold&&!w.pausedReturn&&(w.owner===1||(!Fronts.concealed(g,w))&&(friendly||Core.sight(g,v,Fronts.roadEnd(w)).rank>=3)));
    const cargo=ks=>ks.map(k=>E(Data.items[k].name)).join('、');
    const fame=Object.keys(g.economy?.fame||{}).filter(k=>g.economy.fame[k].owner===id);
    const link=v.trade.links[id];
    const militia=s.rank>=3?s.men+' 人':s.rank===2?'約 '+max(5,round(s.men/5)*5)+' 人':'未探明';
    const reinforcements=min(5,t.levies,t.cap+10-t.men);
    const homesHere=g.players.filter(p=>p.home===id).map(p=>E(p.name)).join('、');
    pane.innerHTML=`<header><div><small><i style="background:${colors[t.owner]}"></i>${Data.realms[t.owner]}${t.seat?' · 國都':''}${short&&id===target?' · 戰役目標':''}</small>
      <h3>${E(t.name)}</h3></div>${tab('close','×')}</header>
      <div class="am-inside">
      ${League.mapCard(g,v,id)}<div class="am-path">${homesHere?'鄰近 '+homesHere+' · ':''}${days?'驛路 '+days+' 日':'本村接入驛路的鄰城'}${days?' · 經 '+(Core.path(v.home,id).length-1)+' 段':''}</div>
      <details><summary>途經驛站與通行狀態</summary><p>${Core.path(v.home,id).map(k=>E(towns[k].name)+(Fronts.sieged(g,k)?'（圍城）':Fronts.closed(g,1,towns[k].owner)?'（禁運）':'')).join(' → ')}</p><small>${tie(t)} · ${Fronts.open(g,id,v.home)?'商路可通行':'商路受阻'} · 行軍日數及糧餉依出征編制核算</small></details>
      ${t.district&&(friendly||s.rank>=4)?'<small>'+Estate.names[t.district.main]+' · '+Estate.names[t.district.sub]+'　'+t.district.parts.map(b=>E(b.name)+(friendly?' '+b.pop+' 人':'')).join('、')+'</small>':''}
      ${hostile?'<small>'+(Fronts.legal(g,t)?'已奉詔，可出征':'未獲交戰授權')+' · '+(Fronts.open(g,id,v.home)?'可通商':'封關')+'</small>':''}
      ${incoming.map(w=>`<p class="am-alert">第 ${w.arrival} 日，${Data.realms[w.owner]}將抵此地</p>`).join('')}
      ${t.owner?`<div class="am-stats"><div>守軍<b>${militia}</b></div><div>城防<b>${s.rank>=4?s.fort+' 級':'未探明'}</b></div></div>`:''}
      ${s.rank>=4?`<small>門耐久 ${s.gate}${s.rank>=5?' · 軍糧 '+s.grain+' 份':''}</small>`:''}
      ${s.latest>s.day?`<small>第 ${s.latest} 日新報 · 約 ${max(5,round(s.brief/5)*5)} 人</small>`:''}
      ${hostile?`<div class="am-report">${s.rank?'第 '+s.day+' 日軍報 · 掌握 '+s.rank+' 階':'尚無軍報'}${v.spy?' · '+E(towns[v.spy.target].name)+'探查中':''}</div>
      <div class="am-flex"><select data-field="rank" aria-label="探查等級">${[1,2,3,4,5].map(n=>`<option value="${n}" ${n===rank?'selected':''}>${n} 階 · ${40*n} 文</option>`).join('')}</select>${tab('spy','派斥候')}</div>
      <div class="am-report">預計 ${max(1,ceil(days/5)+floor(rank/2))} 日後回報 · 名額 ${v.spy?0:1} / 1 · 三階查兵、四階查城防、五階查糧 · ${v.spy?`已派出，尚餘 ${v.spy.left} 日`:v.gold<40*rank?`缺 ${40*rank-v.gold} 文`:"可派一隊"}</div>`:''}
      <div class="am-wares"><div><b>盛產</b>${cargo(t.goods)}</div><div><b>緊缺</b>${cargo(g.markets[id].high)}</div></div>
      ${fame.length?`<small>天下名產 · ${cargo(fame)}</small>`:''}
      ${link?`<small>商隊到訪 ${link.visits} 次 · 持股 ${link.capital} 份</small>`:''}
      <div class="am-flex am-go">${tab('trade','查行情')+(hostile?tab('army','整軍征討',true):friendly?tab('support','增援 '+max(0,reinforcements)+' 人',true):'')}</div>
      ${friendly?'<small>撥款 500 文，動員當地後備軍</small>'+tab('nation','城務與調軍'):''}
    </div>`;
    const spy=pane.querySelector('[data-do="spy"]');
    if(spy)spy.disabled=!!v.spy||v.gold<40*rank;
    const support=pane.querySelector('[data-do="support"]');
    if(support)support.disabled=reinforcements<=0||v.gold<500;
  }

  function labels() {
    const boxes=[],ids=[state.id,home.id,v.home,target,...villages.map(q=>q.id)],priority=t=>ids.includes(t.id)?ids.indexOf(t.id):t.seat?10:20;
    const entries=Object.values(places);
    const mark=entries.map(t=>({id:t.id,x:t.x*A/100,y:t.y*B/100,r:t.player?16:10}));
    pins.innerHTML=entries.sort((a,b)=>priority(a)-priority(b)).map(t=>{
      const id=t.id,x=t.x*A/100,y=t.y*B/100,sel=id===state.id;
      const here=!!t.player,goal=target===id,s=Core.sight(g,v,id);
      const signal=League.openCalls(g).some(r=>here?r.k!=='troops'&&r.by===t.player.id:r.k==='troops'&&r.target===id)?'求援':g.league?.plans.some(p=>p.from===id)?'集結':g.league?.plans.some(p=>p.target===id)?'會攻':g.league?.notes.some(x=>x.target===id)?'軍報':'';
      const prefix=signal?signal:here?(t.player===v?'本村':'盟村'):goal?(short?'目標':'前線'):'';
      const sub=here?'':state.mode==='ties'?tie(t):state.mode==='resource'?(t.district&&(t.owner===1||s.rank>=4)?Estate.names[t.district.main]+' · '+Estate.names[t.district.sub]:'未探明'):state.mode==='market'?tradeLabels(t):state.mode==='intel'&&t.owner?(s.rank>=3?'守 '+s.men+' 人':s.rank?'情報 '+s.rank+' 階':'未探明'):'';
      const title=here?(signal?signal+' · ':'')+t.name+' · '+t.ref:prefix?prefix+' · '+t.name:t.name;
      const w=max(title.length*13+14,sub.length*11+15),h=sub?43:25;
      let tag='';
      const positions=here?[[19,-h/2],[-w-19,-h/2],[-w/2,18],[-w/2,-h-18],[17,9],[-w-17,9],[17,-h-9],[-w-17,-h-9]]:[[-w/2,15],[-w/2,-h-15],[15,-h/2],[-w-15,-h/2],[13,10],[-w-13,10],[13,-h-10],[-w-13,-h-10]];
      for (const [dx,dy] of positions) {
        const l=x+dx-3,r=l+w+6,b=y+dy+h+3,top=y+dy-3;
        if(boxes.some(q=>q.l<r&&q.r>l&&q.b>top&&q.top<b)||mark.some(m=>m.id!==id&&m.x>=l-m.r&&m.x<=r+m.r&&m.y>=top-m.r&&m.y<=b+m.r))continue;
        boxes.push({l,r,b,top});
        tag=`<span class="am-label" style="left:${dx+11}px;top:${dy+11}px;width:${w}px">${E(title)}${sub?'<small>'+E(sub)+'</small>':''}</span>`;break;
      }
      const description=here?prefix+' · '+title:Data.realms[t.owner]+' · '+t.name;
      return `<button type="button" class="am-marker ${sel?'am-focus':''} ${goal?'am-goal':''} ${here?'am-home':''} ${t.seat?'am-seat':''}" data-do="city:${id}" style="${signal?'outline:2px solid #ffd47a;outline-offset:3px;':''}left:${t.x}%;top:${t.y}%;--nation:${here?'#145346':colors[t.owner]}" title="${E(description)}" aria-label="${E(here?description:t.name)}"><i>${here?'村':''}</i>${tag||'<span class="am-hover">'+E(t.name)+'</span>'}</button>`;
    }).join('');
    if(state.scale>=4)for(const t of all){
     if(!t.district||t.owner!==1&&Core.sight(g,v,t.id).rank<4)continue;
     for(const b of t.district.parts.slice(1))if(b.hours){
      pins.insertAdjacentHTML('beforeend',`<button class="am-branch" data-do="city:${t.id}" style="left:${b.x}%;top:${b.y}%" title="${E(b.name)} · ${b.hours} 時辰" aria-label="${E(b.name)}"></button>`)
     }
    }
    const dest=places[state.id],route=[home.id,...Core.path(v.home,dest.anchor||dest.id)];
    if(dest.player)route.push(dest.id);
    root.querySelector('.am-selected').setAttribute('points',dest.id===home.id?'':points(route));
    root.querySelector('.am-mist').style.opacity=state.mode==='realm'?1:.38;
    for(const button of root.querySelectorAll('.am-modes button'))button.classList.toggle('am-on',button.dataset.do==='mode:'+state.mode);
    for(const node of root.querySelectorAll('.am-party,.am-transit,.am-plan')){
      const trade=node.dataset.kind==='商';
      node.style.display=state.mode==='market'&&!trade||state.mode==='intel'&&trade||['ties','resource'].includes(state.mode)?'none':''
    }
    root.querySelector('[data-field="city"]').value=state.id;
  }
  function translate(x,y){
    X=clip(x,W-A,0);Y=clip(y,H-B,0);
    state.x=(W/2-X)*100/A;state.y=(H/2-Y)*100/B;
    world.style.transform='translate3d('+X+'px,'+Y+'px,0)';
  }
  function layout(){
    W=viewport.clientWidth;H=viewport.clientHeight;
    if(!W||!H)return;
    A=max(W,H*1.8)*state.scale;B=A/1.8;
    world.style.width=A+'px';world.style.height=B+'px';
    translate(W/2-state.x*A/100,H/2-state.y*B/100);
    labels();
  }
  function zoom(r,x=W/2,y=H/2){
    const ux=(x-X)/A,uy=(y-Y)/B;
    state.scale=clip(state.scale*r,1,12);
    layout();translate(x-ux*A,y-uy*B);
  }
  function focus(id,t=places[id]){
    if(!places[id]) return;
    state.id=id;state.card=true;ui.city=places[id].anchor||id;
    const near=places[id].player?places[id]:villages.find(q=>q.anchor===id);
    state.scale=max(state.scale,near?siteScale(near):2.25);
    state.x=t.x;state.y=t.y;
    info();layout();
  if(state.search&&finder){finder.value=state.search;finder.dispatchEvent(new Event('input'))}
    translate(W/2-(W>800?38:0)-t.x*A/100,H*(W<700?.32:.5)-t.y*B/100);
  }
  function click(e){
    if(ignore){ignore=false;return;}
    const btn=e.target.closest('[data-do]');
    if(!btn&&ui.plot&&viewport.contains(e.target)){
      const b=viewport.getBoundingClientRect(),x=round(10000*(e.clientX-b.left-X)/A),y=round(10000*(e.clientY-b.top-Y)/B);
      if(x<0||y<0||x>10000||y>10000){UI.toast('請選擇輿圖範圍內的集結點');return}
      const id=ui.plot;delete ui.plot;
      const old=ui.via?.id===id?ui.via.points.split('-'):[];
      ui.via={...(ui.via?.id===id?ui.via:{}),id,points:old.concat(x+'_'+y).join('-')};ui.target=id;
      if(ui.atlasOrigin?.panel==='army')UI.mapBack();else UI.page('army','march');return
    }
    if(!btn)return;
    if(e.detail&&btn.matches('.am-marker,.am-party')){
      const hits=[...new Set(document.elementsFromPoint(e.clientX,e.clientY).map(n=>n.closest('.am-marker,.am-party')).filter(n=>n&&root.contains(n)))];
      if(hits.length>1){
        pane.hidden=false;
        pane.innerHTML='<h3>選擇位置或隊伍</h3>'+hits.map(n=>tab(n.dataset.do,E(n.title||n.getAttribute('aria-label')||n.textContent))).join('')+tab('close','取消');
        return
      }
    }
    const [what,arg]=btn.dataset.do.split(':'),id=state.id;
    switch(what){
      case 'city':focus(arg);break;
      case 'home':focus(home.id);break;
      case 'sites':UI.openSites();break;
      case 'coop':UI.page('coop','aid');break;
      case 'target':focus(target);break;
      case 'team':focus(teams[arg].id,teams[arg]);break;
      case 'plus':zoom(1.3);break;
      case 'minus':zoom(1/1.3);break;
      case 'fit':Object.assign(state,{scale:1,x:50,y:40,card:false});info();layout();break;
      case 'close':state.card=false;info();break;
      case 'mode':state.mode=arg;labels();break;
      case 'legend':{const key=root.querySelector('.map-legend');key.hidden=!key.hidden;break}
      case 'trade':ui.city=id;ui.tPrefs={tab:'market',place:id};UI.show('trade');break;
      case 'army':UI.joint(id);break;
      case 'spy':UI.act({type:'spy',target:id,n:state.rank});break;
      case 'nation':ui.source=id;ui.statePage='home';UI.show('nation');break;
      case 'support':UI.act({type:'support',target:id});break;
      case 'exit':UI.mapBack();break;
    }
  }
  root.addEventListener('click',click);
  const finder=root.querySelector('[data-find-place]'),locations=root.querySelector('[data-field=city]');
  finder?.addEventListener('input',()=>{
    const query=finder.value.trim().toLowerCase();
    state.search=finder.value;
    for(const o of locations.options)o.hidden=!o.text.toLowerCase().includes(query);
    const matches=[...locations.options].filter(o=>!o.hidden);
    locations.selectedIndex=query?-1:[...locations.options].findIndex(o=>o.value===state.id);
    finder.setCustomValidity(matches.length?'':'查無地點');
  });
  finder?.addEventListener('keydown',e=>{
    if(e.key!=='Enter'||e.isComposing)return;
    e.preventDefault();e.stopPropagation();
    const o=[...locations.options].find(o=>!o.hidden);
    if(o)focus(o.value);else finder.reportValidity()
  });
  root.addEventListener('change',e=>{
    if(e.target.dataset.field==='city')focus(e.target.value);
    if(e.target.dataset.field==='rank'){state.rank=+e.target.value;info();}
  });
  viewport.addEventListener('wheel',e=>{
    e.preventDefault();
    const b=viewport.getBoundingClientRect();
    zoom(e.deltaY<0?1.17:1/1.17,e.clientX-b.left,e.clientY-b.top);
  },{passive:false});
  root.addEventListener('pointerdown',()=>{ignore=false});
  viewport.addEventListener('contextmenu',e=>e.preventDefault());
  viewport.addEventListener('pointerdown',e=>{
    if(drag||e.button===1)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,X,Y};
  });
  viewport.addEventListener('pointermove',e=>{
    if(!drag){
      const r=viewport.getBoundingClientRect(),x=100*(e.clientX-r.left-X)/A,y=100*(e.clientY-r.top-Y)/B;
      const tip=root.querySelector('.am-tip');
      if(tip&&x>=0&&x<=100&&y>=0&&y<=100){
       const [name,rate,note]=Core.landTypes[Core.terrain(g,x,y)];
       tip.textContent=x.toFixed(2)+','+y.toFixed(2)+' · '+name+' · '+(rate?rate+' 倍 · ':'')+note+(ui.plot?' · 點選集結':'')
      }
    }
    if(!drag||drag.id!==e.pointerId)return;
    if(!e.buttons){drag=null;return;}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!ignore&&Math.abs(dx)+Math.abs(dy)<5)return;
    if(!ignore){viewport.setPointerCapture(e.pointerId);ignore=true;}
    translate(drag.X+dx,drag.Y+dy);
  });
  const end=e=>{if(drag?.id===e.pointerId)drag=null};
  window.addEventListener('pointerup',end);window.addEventListener('pointercancel',end);
  const ro=new ResizeObserver(layout);ro.observe(viewport);
  info();layout();
  if(ui.mapFocus){const id=ui.mapFocus;delete ui.mapFocus;focus(id)}
  return ()=>{ro.disconnect();window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);root.remove()};
}
globalThis.Atlas={mount};
})();
