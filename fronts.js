/* 國家決策、軍團移動與交接。國籍 0 為中立商隊，非領土。 */
(()=>{
'use strict';
const {max,min,ceil,floor,round}=Math,vals=Object.values,keys=Object.keys;
const traits=[[],[3,4,3,3,3],[2,5,3,4,3],[5,2,2,2,2],[2,5,3,4,4],[2,3,5,4,5],[2,3,5,3,4],[2,3,5,5,5],[3,3,4,3,4],[3,3,5,5,3],[4,4,4,2,3],[2,5,2,3,2],[3,4,4,4,4]];
// 依 R2 npcStyle 保留開局產業傳統。占領改變實際供貨，不重抽立國方向。
const policies=[null,
 ['中原正統','守洛陽、復故土，南北擇一進軍','BCM','N04 A08',29,24],
 ['蜀道自守','保漢中劍閣，糧道穩固再北伐','CFI','C03',24,38],
 ['草原爭雄','鞏固牧區，沿雲中、朔方向南推進','DMI','C06 N05',19,32],
 ['遼東興軍','保鐵嶺，先強軍再爭北境','EMF','N01 C09',22,26],
 ['江南正統','以商養兵，保金陵再逐鹿中原','GFC','C07 C08 C02',20,36],
 ['南海通商','保桂林與邕州，優先打通商路','IGD','S06',23,34],
 ['綠洲互保','維持多方通商，優先救援孤立綠洲','IGB','A20',27,31],
 ['南亞經略','立足糧棉產地，保障馬匹與鋼材','CBG','A32 A12',33,23],
 ['河中爭道','以商養軍，爭奪絲路要道','IMG','A12 A24',21,30],
 ['波斯西征','控制銀礦與珠港，沿商道擴張','EFM','A18 A17',31,21],
 ['高原固守','保鹽馬與茶路，重守隘口及故土','DFI','A01',32,33],
 ['西南制衡','護銅煤與東西通路，避免兩線作戰','EGI','A03 A09',25,32]
].map((row,i)=>{
 if(!i)return null;
 const [name,aim,study,goals,pike,bow]=row;
 const goods=vals(Data.towns).filter(t=>t.owner===i).flatMap(t=>t.goods);
 const cats={};for(const k of goods){const cat=Data.items[k]?.cat;if(cat)cats[cat]=(cats[cat]||0)+1}
 const cat=keys(cats).sort((a,b)=>cats[b]-cats[a])[0];
 return {name,aim,study,goals:goals.split(' '),pike,bow,cat,preferred:new Set(goods)}
});
const heritage=(i,k)=>policies[i].preferred.has(k)?2:Data.items[k]?.cat===policies[i].cat?1:0;
function development(i,tech){
 const focus=policies[i].study;
 const rank=k=>(tech[k]||0)+('NOPQRS'.includes(k)?(k===(i===3?'Q':policies[i].bow>=32?'P':policies[i].pike>=30?'O':'N')?2:4):0)-(focus.includes(k)?[2.5,2,1.5][focus.indexOf(k)]:0);
 return [...'CEFBADGIMNOPQRS'].sort((a,b)=>rank(a)-rank(b))
}
function intent(g,src,dst){
 const i=src.owner,p=policies[i],r=traits[i];
 const cut=links(src.id).every(id=>g.towns[id].owner!==i);
 const key=p.goals.includes(dst.id),home=dst.origin===i;
 const market=dst.goods.some(k=>src.shortage.includes(k));
 const wealth=src.grain>=src.men*30;
 const second=vals(g.state.relations).some(h=>h.war&&(h.a===i||h.b===i)&&h.a!==dst.owner&&h.b!==dst.owner);
 let score=(home?2*r[1]:0)+(key?9:0)+(market?2*(r[2]-2):0);
 switch(i){
  case 1:return score+(dst.seat?6:0)-(second?14:0);
  case 2:return score+(home?6:wealth?0:-14);
  case 3:return score+(dst.goods.includes('rice')?8:0)-(dst.fort>=3?7:0);
  case 4:return score+(g.day<600&&!home?-15:src.district.tech.M>=3?8:0);
  case 5:return score+(key&&wealth?8:0)-(second?10:0);
  case 6:return score+(cut?12:!home&&!market?-8:0);
  case 7:return score+(cut||home?12:-12);
  case 8:return score+(wealth&&dst.goods.some(k=>['horse','iron'].includes(k))?8:0);
  case 9:return score+min(10,links(dst.id).length*2);
  case 10:return score+(wealth?6:-8)-(second?12:0);
  case 11:return score+(home||cut?10:-10);
  case 12:return score+(second?-18:market?5:0)
 }
}
const rel=(g,i,j)=>g.state?.relations[min(i,j)+'-'+max(i,j)];
const war=(g,i,j)=>!!rel(g,i,j)?.war;
const trust=(r,i)=>r.trust[+(i===r.b)];
const own=(g,i)=>Nation.cities(g).filter(t=>t.owner===i);
const links=id=>Core.edges.filter(([a,b])=>a===id||b===id).map(([a,b])=>a===id?b:a);
const total=o=>vals(o).reduce((a,b)=>a+b,0);
function notice(g,text,important=false){
 const e=g.state.events,old=e.find(x=>x.day===g.day&&x.text===text);
 if(old)old.count=(old.count||1)+1;else{e.unshift({day:g.day,text});if(e.length>40)e.pop()}
 if(important)Core.log(g,null,text,'event')
}
function closed(g,i,j){
 const r=rel(g,i,j);
 return r&&(r.war||r.truce>=g.day&&!r.reopen||g.testing&&r.embargo)
}
function open(g,id,from,country=1){
 if(!g?.state)return true;
 const a=Economy.anchor(g,id),b=from&&Economy.anchor(g,from);
 if(!g.towns[a])return false;
 const path=b?Core.path(b,a):[a];
 return !!path.length&&path.every(k=>!closed(g,country,g.towns[k].owner)&&!sieged(g,k))
}
function legal(g,t){
 if(!t||t.owner<=1)return false;
 const r=rel(g,1,t.owner);
 return r.war||t.id===g.goal&&t.owner===Data.towns[g.goal].owner&&r.truce<g.day&&r.pact<g.day&&r.alliance<g.day
}
function declare(g,a,b,target){
 const r=rel(g,a,b);if(!r||r.war)return;
 Core.check(r.truce<g.day&&r.pact<g.day&&r.alliance<g.day,'休戰或盟約尚未到期');
 r.war=true;r.since=r.last=g.day;r.attack=a;r.target=target;r.trade=0;r.loss=0;r.sent=0;r.objective=false;
 const j=+(b===r.b);r.trust[j]=max(0,r.trust[j]-35);
 notice(g,Data.realms[a]+'向'+Data.realms[b]+'宣戰，兩國暫停通商。',a===1||b===1)
}
function authorize(g,t){
 Core.check(legal(g,t),'尚無交戰詔令，請查國戰軍報');
 if(!war(g,1,t.owner))declare(g,1,t.owner,t.id)
}
function seats(g){
 const owned=Array.from({length:13},()=>[]);
 for(const t of Nation.cities(g))owned[t.owner].push(t);
 for(let i=1;i<=12;i++){
  const r=g.state.nations[i],ts=owned[i],before=r.seat;
  const count=t=>links(t.id).filter(k=>g.towns[k].owner===i).length;
  const seat=ts.find(t=>t.id===before)||ts.sort((a,b)=>b.dev-a.dev||count(b)-count(a)||a.id.localeCompare(b.id))[0];
  for(const t of ts)t.seat=t===seat;
  r.seat=seat?.id||'';r.active=!!seat;
  if(before&&r.seat!==before)notice(g,Data.realms[i]+(seat?'遷都'+seat.name:'已失去最後一城。'),i===1)
 }
 for(const r of vals(g.state.relations))if(!owned[r.a].length||!owned[r.b].length)r.war=false
}
function transfer(g,t,next,peace=false){
 delete t.defending;
 const old=t.owner;if(old===next)return;
 const p=t.district;
 if(!peace){
  p.strain=min(100,(p.strain||0)+35);Arsenal.surrender(t);p.captured+=t.men;t.men=0;t.levies=0;p.train=0;
  t.cap=max(6,ceil(.85*t.cap));t.project=null;p.mood=max(25,p.mood-12);
  const r=rel(g,old,next);if(r){r.last=g.day;r.objective=t.id===r.target}
 }
 t.last=g.day;t.owner=next;t.seat=false;p.loyalty=0;p.bid=null;p.changed=g.day;
 if(next===1&&old>1)League.capture(g,t,old,peace);
 notice(g,t.name+(peace?'和平歸附':'轉歸')+Data.realms[next]+'。',old===1||next===1)
}
function sale(g,v,id,k,n){
 const t=g.towns[id],p=t?.district;if(!p||!n)return;
 const row=(p.orders??={})[k]??={};
 row[v.id]=(row[v.id]||0)+n
}
// 日常採買先沖銷各村未結供貨，季末只分攤剩下的貨。
function purchase(g,t,k,n){
 const row=t.district.orders?.[k];if(!row)return;
 const sum=total(row),used=min(n,sum);if(!used)return;
 for(const [id,x] of Object.entries(row)){
  const qty=used*x/sum,value=qty*Data.items[k].basePrice;
  Council.credit(t,g.players[id],value,value);
  if(t.owner===1)Core.earn(g,g.players[id],'market',value);
  row[id]=max(0,x-qty)
 }
 if(used===sum)delete t.district.orders[k]
}
function consume(g,t){
 const p=t.district,m=g.markets[t.id];
 for(const [k,row] of Object.entries(p.orders||{})){
  const wanted=t.shortage.includes(k)||['rice','wood','stone','iron_ore'].includes(k)||keys(t.mills).some(x=>Data.items[x].req?.[k]);
  if(!wanted)continue;
  const n=min(total(row),max(0,(m.in[k]||0)-(m.out[k]||0)),Trade.supply(m,k),max(1,ceil(p.pop/4)));
  if(!n)continue;
  const receiver={stock:{}};Economy.cityMove(g,t.id,receiver,k,n,0,true,true);
  if(k==='rice')p.food+=n;else if(k==='wood')p.wood+=n;else Industry.move(receiver,p,k,n);
  for(const [i,x] of Object.entries(row)){
   const amount=n*Data.items[k].basePrice*x/total(row);Council.credit(t,g.players[i],amount,amount);if(t.owner===1)Core.earn(g,g.players[i],'market',amount)
  }
 }
 p.orders={}
}
function shares(p){
 const countries={};
 for(const [k,n] of Object.entries(p.influence)){
  const i=k[0]==='P'?1:+k.slice(1);countries[i]=(countries[i]||0)+n
 }
 return countries
}
function influence(g,t){
 const p=t.district;
 consume(g,t);
 const local='N'+t.owner,demand=max(100,p.pop*2);
 const sold=total(p.used);
 p.sales[local]=(p.sales[local]||0)+max(0,demand-sold);
 const sum=total(p.sales);
 if(sum){
  const delta={},by={};
  for(const k of new Set([...keys(p.sales),...keys(p.influence)])){
   const c=k[0]==='P'?1:+k.slice(1);
   delta[k]=.2*(100*(p.sales[k]||0)/sum-(p.influence[k]||0));by[c]=(by[c]||0)+delta[k]
  }
  const f=10/max(10,...vals(by).map(Math.abs));
  for(const k in delta)p.influence[k]=(p.influence[k]||0)+delta[k]*f
 }
 p.previous=p.supply;p.supply=p.used;p.used={};p.sales={};p.demand=demand;
 for(const [k,n] of Object.entries(p.supply)){
  const r=rel(g,t.owner,k[0]==='P'?1:+k.slice(1));if(r&&n>0)r.fulfilled=true
 }
}
function peaceful(g,t){
 if(engaged(g,t.id))return;
 const p=t.district,old=t.owner,j=+keys(shares(p)).find(i=>shares(p)[i]>=75);
 if(!j||j===old){p.loyalty=0;p.high=0;p.bid=null;return}
 const r=rel(g,old,j),country=g.state.nations[j],last=own(g,old).length===1;
 if(!country.active||closed(g,old,j)||sieged(g,t.id)||p.changed&&g.day-p.changed<120){p.bid=null;return}
 const C=shares(p)[j];
 if(p.candidate!==j){p.candidate=j;p.loyalty=0;p.high=0;p.bid=null}
 p.loyalty++;p.high=C>=85?(p.high||0)+1:0;
 const used=o=>Object.entries(o||{}).reduce((a,[k,n])=>a+((k[0]==='P'?1:+k.slice(1))===j?n:0),0);
 const S=100*min(1,(used(p.supply)+used(p.previous))/(2*p.demand));
 const route=own(g,j).some(x=>open(g,t.id,x.id,j)&&Core.dist(g,x.id,t.id)<=30);
 const cost=(last?60:30)*(t.men+ceil(p.pop/10)),A=route?min(100,100*country.gold/cost):0;
 const distress=max(p.short?100:0,p.unpaid||p.arrears?40:0,p.strain||0);
 const score=.35*C+.25*S+.20*distress+.2*A;
 p.will=score;
 const stable=g.day-r.last>=120&&min(...r.trust)>=85;
 const allowed=S>0&&p.loyalty>=2&&trust(r,old)>=45&&A>=75&&score>=70&&
  (!last||p.high>=3&&g.day-r.last>=60&&min(...r.trust)>=65&&A>=90&&score>=(stable?75:80)&&(stable||p.food+t.grain<30*p.pop));
 if(!allowed){p.bid=null;return}
 if(!p.bid){p.bid=g.day+30;notice(g,t.name+'商民請求歸附'+Data.realms[j]+'，第 '+p.bid+' 日複核。',old===1||j===1);return}
 if(g.day<p.bid||g.state.nations[old].ceded===g.day||country.gold<cost)return;
 const limit=78+3*(traits[old][1]-3)-2*(traits[old][4]-3)+(t.seat?10:0);
 const indemnity=ceil(max(0,limit-score)*cost/10);
 if(!last&&(limit-score>10||country.gold<cost+indemnity))return;
 if(!last){g.state.nations[old].gold+=indemnity;country.gold-=indemnity}
 country.gold-=cost;t.treasury+=cost;g.state.nations[old].ceded=g.day;
 g.state.accessions=(g.state.accessions||0)+1;transfer(g,t,j,true)
}
function diplomacy(g){
 const s=g.state;
 const relations=vals(s.relations);
 for(const r of relations){
  if(!s.nations[r.a].active||!s.nations[r.b].active)continue;
  if(r.war){
   if(g.day%7!==0&&!r.objective)continue;
   const meanLoss=min(20,50*r.loss/max(1,r.sent));
   const will=i=>4*(traits[i][4]-3)+meanLoss+(r.objective||g.day-r.last>=30?15:0)+
    (s.nations[i].gold<700?20:0)+(own(g,i).some(t=>t.grain<t.men*7)?30:0);
   const active=g.wars.some(w=>w.owner===r.a&&g.towns[w.to].owner===r.b||w.owner===r.b&&g.towns[w.to].owner===r.a)||
    g.players.some(v=>Core.armies(v).some(m=>!m.back&&rel(g,1,g.towns[m.target]?.owner)===r));
   if(!active&&!(g.mode==='short'&&g.day-r.since<120&&r.target===g.goal&&!r.objective)&&(min(will(r.a),will(r.b))>=35||g.day-r.last>=60||r.objective&&g.day-r.last>=7)){
    r.war=false;r.truce=g.day+30;r.last=g.day;r.reopen=true;
    notice(g,Data.realms[r.a]+'與'+Data.realms[r.b]+'議和，復市並休戰三十日。',r.a===1)
   }
  }else if(g.day%30===0){
   r.trust=r.trust.map(x=>min(100,x+(r.fulfilled?3:Math.sign(50-x)*min(2,Math.abs(50-x)))));
   const common=traits.some((_,i)=>i&&war(g,i,r.a)&&war(g,i,r.b)),T=min(...r.trust);
   const score=.6*T+(r.fulfilled?14:0)+(common?16:0);
   if(score>=42&&r.fulfilled)r.trade=g.day+60;
   if(score>=45&&T>=45)r.pact=g.day+60;
   if(T>=60&&common&&score>=56-2*(min(traits[r.a][3],traits[r.b][3])-3))r.alliance=g.day+90;
   r.fulfilled=false
  }
 }
}
function sieged(g,id){
 const held=new Set(),owner=g.towns[id]?.owner;
 for(const w of g.wars){
  if(w.back||!w.men||w.lock||!war(g,w.owner,owner))continue;
  if(w.to===id&&w.cordon&&!w.track)held.add(roadEnd(w));
  if(w.track&&Core.terrain(g,w.x,w.y)!=='road')continue;
  if(w.ready&&['ambush','intercept'].includes(w.stance)&&[roadEnd(w),roadStart(w)].includes(id)){
   const other=roadEnd(w)===id?roadStart(w):roadEnd(w);
   if(!trailOpen(g,id,other)&&!w.post?.stand&&(w.post?.filter??'any')==='any')held.add(other)
  }
 }
 return held.size>0&&links(id).every(k=>held.has(k))
}
function guard(g,t){
 const threat=g.wars.some(w=>w.to===t.id&&!w.back&&w.owner!==t.owner);
 return min(t.men,max(2,ceil(t.men*min(1,.5+.05*(traits[t.owner][1]-3)+.15*+(t.seat||links(t.id).length===1)+.2*threat))))
}
// 行軍用精確時辰，畫面及整天糧餉才向上取整。
// 單段只取這一條官道的里程，不能以穿越他國的全圖最短距離代替。
function roadDays(g,a,b){
 return Core.edges.find(([x,y])=>x===a&&y===b||x===b&&y===a)?.[2]??Core.dist(g,a,b)
}
function aidRoutes(g,s,large=false){
 const dist=new Map([[s.id,0]]),routes=new Map([[s.id,[s.id]]]),open=new Set([s.id]);
 while(open.size){
  const id=[...open].sort((a,b)=>dist.get(a)-dist.get(b))[0];open.delete(id);
  if(id!==s.id&&engaged(g,id))continue;
  for(const to of links(id)){
   if(g.towns[to].owner!==s.owner||large&&!Voyages.road(g,id,to))continue;
   const d=dist.get(id)+roadDays(g,id,to);
   if(d>=(dist.get(to)??Infinity))continue;
   routes.set(to,[...routes.get(id),to]);dist.set(to,d);open.add(to)
  }
 }
 routes.delete(s.id);return routes
}
function remaining(w){return w.back?w.progress:w.duration-w.progress+(w.stages?.slice(1).reduce((n,x)=>n+x,0)||0)}
function arrivalColumn(w){
 if(!w.routeIds)return {...w,progress:w.duration};
 const duration=w.stages.at(-1);
 return {...w,routeIds:w.routeIds.slice(-2),stages:[duration],duration,progress:duration}
}
function roadHours(g,a,b,tech,mounted,heavy,trail=false){
 const base=roadDays(g,a,b)*12;
 if(trail)return base*2;
 if(heavy)return base*(tech.S>=9?1:tech.S>=6?1.05:tech.S>=2?1.10:1.15);
 return mounted?base*.8/(tech.Q>=8?1.2:tech.Q>=4?1.1:1):base
}
function fleetOf(w){
 if(w.fleet)return w.fleet;
 const f=[0,0,0];if(w.carts)f[(w.ox||w.carts)/w.carts-1]=w.carts;return f
}
const roadEnd=w=>w.exit?.end||w.routeIds?.[0]||w.from;
const roadStart=w=>w.exit?.start||w.routeIds?.[1]||w.to;
const heavyKit=w=>!!(w.battery?.stock.cannon||vals(w.kit||{}).some(Boolean));
function trailOpen(g,a,b){
 if(!links(a).includes(b))return false;
 const path=Core.ground(g,g.towns[a],g.towns[b]);
 return !path.some(p=>['water','cliff'].includes(p.kind))&&path.some(p=>['wood','hill'].includes(p.kind))
}
function guardCaravan(g,w,c,guards,v){
 if(!guards)return false;
 const config={rules:3,formation:2,mode:'field',name:'商隊護衛突圍',seed:((w.id*97+(c.id||0)*23+g.day)>>>0)||1,
  own:{inf:guards,skill:55+floor((c.deterrence||0)*30),morale:c.guardMood??80,name:'商隊護衛',banner:'商'},
  enemy:{...Arsenal.field(w),doctrine:w.departTech,kit:{...w.kit},...w.condition,name:g.towns[w.from].name+'軍',banner:Data.realms[w.owner][0]},
  ambush:concealed(g,w)?2:0,alert:[c.cartTech>=5,false]};
 const r=Battle.simulate(config,[]);
 c.injured=(c.injured||0)+r.ownLoss;c.guardMood=r.morale[0];
 const escaped=r.outcome!=='loss'&&r.ownLeft.inf>0||!Core.count(r.enemyLeft);
 const fatal=Arsenal.fieldLoss(w,r.enemyLeft,w.spoils??={stock:{}},g.towns[w.from].district,g.day,!!escaped);
 loss(g,w,r.enemyLoss,fatal);w.ammo=r.ammoLeft[1];w.condition={morale:r.morale[1],arrows:r.shotsLeft[1],deployment:r.deployment[1]};
 for(const [k,n] of Object.entries(r.damaged[1]))w.kit[k]=max(0,(w.kit[k]||0)-n);
 if(v)Core.keepReport(v,{day:g.day,battle:++g.serial,actor:v.id,config,orders:[],desc:'第 '+c.id+' 商隊護衛減員 '+r.ownLoss+'，敵軍減員 '+r.enemyLoss+'。'});
 if(!w.men)release(g,w,g.towns[w.from]);else if(escaped)retreat(g,w);
 return escaped
}
function concealed(g,w){
 if(w.lock||w.back||w.carts||heavyKit(w)||w.worksite||w.palisade!=null||!(w.ready>=2)||!['ambush','intercept'].includes(w.stance)||w.progress<postPoint(w)-1e-7)return false;
 return ['wood','hill'].includes(Core.terrain(g,w.x,w.y,false))
}
function exitLane(g,w,id){
 const a=g.towns[roadEnd(w)],c=g.towns[roadStart(w)],b=g.towns[id];
 const dx=(c.x-a.x)*1.8,dy=c.y-a.y,x=(b.x-c.x)*1.8,y=b.y-c.y;
 const cross=dx*y-dy*x;
 return id===roadEnd(w)||Math.abs(cross)<1e-7?1:cross<0?0:2
}
function battleExit(g,w,sectors){
 if(!sectors?.length||!w.men||w.back||w.legacy||w.withdraw||w.progress<w.duration-1e-7)return;
 const choices=routesOut(g,w,fleetOf(w)[2]?'cart3':'cart1').filter(z=>z.k!=='hold');
 const safe=choices.filter(z=>!g.wars.some(b=>b!==w&&war(g,b.owner,w.owner)&&!b.back&&b.men&&
  (b.cordon||b.ready&&b.stance==='intercept')&&[roadEnd(b),roadStart(b)].includes(z.end)&&[roadEnd(b),roadStart(b)].includes(z.start)));
 const home=safe.find(z=>z.k==='home');
 const best=safe.sort((a,b)=>(sectors[b.lane]?.left||0)-(sectors[a.lane]?.left||0)||a.hours-b.hours)[0];
 if(!best||best===home||home&&sectors[1]?.left)return;
 const plan=Object.fromEntries(categories(w).map(([k])=>[k,best.k]));
 try{withdrawal(g,w,plan)}catch{return}
 w.withdraw=plan;notice(g,'第 '+w.id+' 軍由'+['左翼','後方','右翼'][best.lane]+'撤往'+g.towns[best.end].name+'。',w.owner===1)
}
function routesOut(g,w,kind){
 const end=roadEnd(w),start=roadStart(w),list=[];
 const foot=kind==='foot'||kind==='horse';
 const main=kind==='cart3';
 const add=(k,label,to,trail,share)=>{
  if(g.towns[to]?.owner!==w.owner||main&&!Voyages.road(g,start,to))return;
  const hours=roadHours(g,start,to,w.departTech||{},kind==='horse',kind==='engine',trail)*share;
  list.push({k,lane:exitLane(g,w,to),label:label+g.towns[to].name+' · '+ceil(hours)+' 時辰',end:to,start,trail,hours})
 };
 const f=min(1,max(0,w.progress/w.duration));
 const onTrail=!!w.exit?.trail&&f>0&&f<1;
 if(!onTrail)add('home','後方原路至',end,false,f);
 else if(foot||kind==='medic'&&!w.carts)add('home','續走山徑至',end,true,f);
 if(!onTrail&&foot&&trailOpen(g,start,end))add('trail',kind==='horse'?'下馬走山徑至':'山徑至',end,true,f);
 // 只有到達岔口才能轉向另一條實際存在的路，不在兩個城池間直接跳線。
 if(f===1){
  for(const id of links(start))if(id!==end){
   add(id,['左翼至','後路至','右翼至'][exitLane(g,w,id)],id,false,1)
  }
 }
 list.push({k:'hold',label:'留守待援',end,start,trail:onTrail,hours:0});
 return list
}
function categories(w){
 const u=Arsenal.units(w.arm),groups=[],f=fleetOf(w);
 const crew=(w.battery?.stock.cannon||0)*5;
 if(w.men-u.cav>crew)groups.push(['foot','步軍 '+(w.men-u.cav-crew)+' 人']);
 if(u.cav)groups.push(['horse','騎兵 '+u.cav+' 人']);
 f.forEach((n,i)=>{if(n)groups.push(['cart'+(i+1),(i+1)+' 牛車 '+n+' 輛'])});
 if(heavyKit(w))groups.push(['engine','重砲與器械 · 砲手 '+crew+' 人']);
 if(w.wounded)groups.push(['medic','傷員 '+w.wounded+' 人']);
 return groups
}
function withdrawal(g,w,command={}){
 if(command.engine==='discard'&&heavyKit(w)){
  w={...w,kit:{},battery:null}
 }
 const bins=new Map(),choices={},fleet=fleetOf(w);
 for(const [kind] of categories(w)){
  const options=routesOut(g,w,kind),want=command[kind]||'home',backup=command[kind+'Alt']||'hold';
  const route=options.find(p=>p.k===want&&!(w.blockedBy&&p.k==='home'&&command[kind+'Alt']&&backup!=='home'))||options.find(p=>p.k===backup)||options.at(-1);
  Core.check(typeof want==='string'&&typeof backup==='string','撤離方向有誤');
  let z=bins.get(route.k);
  if(!z){
   z={route,arm:Arsenal.empty(),men:0,fleet:[0,0,0],carts:0,ox:0,ammo:0,kit:{},kinds:[]};
   bins.set(route.k,z)
  }
  choices[kind]=z;z.kinds.push(kind);
  if(kind.startsWith('cart')){
   const size=+kind.slice(4),n=fleet[size-1];z.carts+=n;z.ox+=size*n;z.fleet[size-1]=n
  }
 }
 const parts=[...bins.values()],arm=structuredClone(w.arm);
 const give=(z,pick,n)=>{
  const groups={};
  for(const [id,q] of Object.entries(arm.groups)){
   if(n<=0)break;
   if(!pick(id))continue;
   groups[id]=min(q,n);n-=groups[id]
  }
  if(!keys(groups).length)return;
  const portion=Arsenal.remove(arm,{groups});
  z.men+=Core.count(Arsenal.units(portion));Arsenal.join(z.arm,portion)
 };
 if(choices.engine){
  give(choices.engine,k=>k.startsWith('inf'),(w.battery?.stock.cannon||0)*5);
  choices.engine.kit=structuredClone(w.kit||{});
  if(w.battery)choices.engine.battery=structuredClone(w.battery)
 }
 // 獨行輜重需有實際護衛。先保留砲組，再由餘部抽調，絕不複製人馬或裝備。
 if(choices.medic){
  Core.check(!w.carts||choices.medic.carts,'傷員須與至少一輛車同行，請一併指定退路');
  choices.medic.wounded=w.wounded;choices.medic.wards=w.wards
 }
 for(const z of parts)if(!z.men&&(z.carts||z===choices.engine||z===choices.medic)){
  give(z,k=>!k.startsWith('cav'),1);if(!z.men)give(z,()=>true,1);
  Core.check(z.men>0,'護衛不足，請合併車隊路線')
 }
 if(choices.horse)give(choices.horse,k=>k.startsWith('cav'),w.men);
 if(choices.foot)give(choices.foot,()=>true,w.men);
 Core.check(!keys(arm.groups).length,'兵員尚未分派');
 const live=parts.filter(z=>z.men);
 Core.check(live.length>0,'沒有可整隊的兵員');
 const baggage=live.slice().sort((x,y)=>y.ox-x.ox||y.men-x.men)[0];
 if(w.spoils)baggage.spoils=structuredClone(w.spoils);
 let fund=w.fund,food=w.food,ammo=w.ammo||0;
 const packs=w.packs??min(1000,40*(w.men+1));
 let assigned=0,people=0;
 for(const z of live){
  const u=Arsenal.units(z.arm),t=z.route,tech=w.departTech||{};
  people+=z.men;z.packs=floor(people*packs/w.men)-assigned;assigned+=z.packs;
  const heavy=heavyKit(z),horse=!z.wounded&&!z.carts&&u.cav===z.men&&!heavy;
  z.duration=w.track&&t.end===roadEnd(w)?w.duration:roadHours(g,t.start,t.end,tech,horse,heavy,t.trail);
  z.progress=z.duration*(t.end===roadEnd(w)?w.progress/w.duration:1);
  z.days=t.k==='hold'?1:ceil(z.progress/12);
  z.charge=z===baggage?(w.charge??35):0;
  const need=Core.marchNeeds({tech},u,z.battery?.stock.cannon||0,z.carts,z.ox);
  z.daily=need.daily+need.fodder+(z.wounded||0);z.wage=ceil(1.5*Arsenal.salary(z.arm))+z.carts*2+z.charge;
  z.load=z.packs+z.ox*300;
  z.food=z.days*z.daily;z.fund=z.days*z.wage;
  z.ammo=min(ammo,u.gun*5+(z.battery?.stock.cannon||0)*25,max(0,z.load-z.food));
  ammo-=z.ammo;food-=z.food;fund-=z.fund
 }
 Core.check(food>=0&&fund>=0,'分路糧餉不足，請縮短路線、合併或先補給');
 for(const z of live){
  let free=z.load-z.food-z.ammo;
  Core.check(free>=0,'隊伍不能攜帶足額返糧，請配車或合併');
  const a=min(free,ammo);z.ammo+=a;ammo-=a;free-=a;
  const f=min(free,food);z.food+=f;food-=f;
  const share=min(fund,floor(fund*z.men/w.men));z.fund+=share;fund-=share
 }
 Core.check(!ammo&&!food,'分路後無法攜回全部物資，請改派車隊');
 baggage.fund+=fund;
 return live
}
function dispatchReturn(g,w,plan,groups=withdrawal(g,w,plan)){
 const source={...w};
 if(plan?.engine==='discard'&&heavyKit(source)){
  const from=roadEnd(w),to=roadStart(w);
  (g.state.drops??=[]).push({from,to,fraction:w.progress/w.duration,kit:source.kit||{},battery:source.battery||null,day:g.day,by:w.id});
  notice(g,g.towns[from].name+'往'+g.towns[to].name+'途中棄置器械，砲手歸隊，傷員隨軍。',w.owner===1)
 }
 for(const [i,z] of groups.entries()){
  const {route,days,load,kinds,...part}=z;
  const next=i?{...source,id:++g.state.serial}:w;
  if(route.end!==roadEnd(source))delete next.track;
  delete next.wards;delete next.wounded;delete next.signal;
  delete next.post;delete next.pendingPost;delete next.marchGroup;
  delete next.routeIds;delete next.stages;delete next.carry;
  delete next.pausedReturn;delete next.standoff;delete next.endChase;delete next.chase;
  delete next.spoils;delete next.battery;delete next.withdraw;delete next.blockedBy;delete next.escapeOrder;
  delete next.request;delete next.contactReport;
  delete next.reserve;delete next.alternate;
  liftCamp(next);
  Object.assign(next,part,{back:true,lock:false,stance:'retreat',start:max(source.start,g.day),arrival:g.day+max(1,days),
   exit:{end:route.end,start:route.start,trail:!!route.trail,hold:route.k==='hold',kinds,group:source.exit?.group??source.id}});
  if(route.k!=='hold'&&!source.blockedBy&&plan&&kinds.some(k=>plan[k+'Alt']&&plan[k+'Alt']!=='hold'&&plan[k+'Alt']!=='discard')){
   next.alternate=Object.fromEntries(kinds.map(k=>[k,plan[k+'Alt']||'hold']))
  }
  point(g,next);if(i)g.wars.push(next)
 }
 return '分路撤離 · '+groups.map(z=>z.men+' 兵、'+z.carts+' 車 '+z.route.label).join(' ／ ')
}
function plan(g,s,t,n,custom,light=false){
 const p=s.district,direct=links(s.id).includes(t.id);
 const route=!direct&&s.owner===t.owner?aidRoutes(g,s,!!Number(custom?.split(',')[2])).get(t.id):null;
 const routeIds=route||[s.id,t.id],legs=routeIds.slice(1).map((to,i)=>roadDays(g,routeIds[i],to));
 const base=legs.reduce((a,b)=>a+b,0);
 const save=guard(g,s),reserve=max(0,n-(s.men-save)),arm=reserve<=s.levies?Arsenal.deploy(s,n,reserve,false):null;
 const units=arm?Arsenal.units(arm):force(n,s.owner),pieces=!light&&arm&&s.owner!==t.owner?Arsenal.artillery(s,arm):0,spend=Core.marchNeeds({tech:p.tech},units,pieces,0,0);
 const [,wood,iron,work,crew]=Battle.machines.engineer;
 const engineer=!light&&s.owner!==t.owner&&n>=crew&&(p.machines?.engineer||p.wood>=wood&&(p.stock.iron||0)>=iron&&p.shifts>=work);
 let hours=routeIds.slice(1).reduce((h,to,i)=>h+roadHours(g,routeIds[i],to,p.tech,units.cav===n,!!pieces||!!engineer),0);
 let d=ceil(hours/12),days=2*d+7;
 let load=(spend.daily+spend.fodder)*days;
 const ammo=arm?Arsenal.load(s,arm,pieces):0;
 const train=routeIds.slice(1).every((to,i)=>Voyages.road(g,routeIds[i],to))?3:2;
 let carts=0,ox=0,fleet=[0,0,0];
 const pack=()=>{
  if(custom){
   Core.check(typeof custom==='string'&&/^\d{1,6},\d{1,6},\d{1,6}$/.test(custom),'車隊清單不符');
   fleet=custom.split(',').map(Number);carts=fleet.reduce((n,q)=>n+q,0);ox=fleet.reduce((n,q,i)=>n+q*(i+1),0);return
  }
  for(let size=train;size;size--){
   carts=max(0,ceil((load+ammo-min(1000,40*(n+1)))/max(1,300*size-(1+size)*days)));
   ox=carts*size;if(ox<=p.ox&&carts<=p.cart)break
  }
  fleet=[0,0,0];if(carts)fleet[ox/carts-1]=carts
 };
 pack();
 if(carts&&hours<base*12){hours=base*12;d=ceil(hours/12);days=2*d+7;load=(spend.daily+spend.fodder)*days;pack()}
 const food=load+(carts+ox)*days,cost=days*(ceil(1.5*(arm?Arsenal.salary(arm):n))+carts*2+35);
 const r=g.state.nations[s.owner];
 const why=[];
 if(fleet[2]&&train<3)why.push('三牛重車需走幹道');
 if(food+ammo>min(1000,40*(n+1))+300*ox)why.push('車隊載重不足，含返程糧料與火藥');
 if(engaged(g,s.id))why.push('守軍正在作戰，不可重複調用');
 if(!direct&&!route)why.push('進攻須相鄰，遠援須有本國可通行道路');
 if(used(g,s.id))why.push('軍令已預留');
 if(reserve>s.levies)why.push('留守及受訓後備不足');
 if(r.gold<cost)why.push('軍費不足');
 if(s.grain<food+max(save,s.men-n)*7)why.push('城糧不足');
 if(p.cart<carts||p.ox<ox)why.push('車牛不足');
 if(p.busy+carts+reserve+(p.train?.n||0)>p.pop-p.away-p.captured-p.hurt-s.men)why.push('車夫不足');
 return {routeIds,stages:legs.map(n=>hours*n/base),d,arm,engineer,ammo,hours,fleet,save,reserve,cost,food,carts,ox,pieces,daily:spend.daily+spend.fodder+carts+ox,why}
}
// 軍需商隊在指定路段與駐軍會合。每百車一隊，領隊、護衛、車夫和役牛均計往返。
function carriers(g,s,t,d,goods,free){
 const cycle=2*d+2,offers=[];
 for(let size=1;size<=(Voyages.road(g,s.id,t.id)?3:2);size++){
  const space=300*size-cycle*(1+size);
  if(space*100<=6*cycle)continue;
  const groups=ceil(goods/(space*100-6*cycle)),carts=ceil((goods+groups*6*cycle)/space);
  const people=carts+6*groups,ox=carts*size,travel=(people+ox)*cycle;
  const per=Trade.dailyCost(s.district,carts+groups,groups*5,0,0)+ceil(carts*([0,4,6.4,9.6][size]*(s.district.tech.I>=6?.9:1)+3*(size-1)));
  const why=[];
  if(carts>free.cart||ox>free.ox)why.push('續供車牛不足');
  if(people>free.hands)why.push('續供人手不足');
  offers.push({carts,ox,people,groups,travel,fee:per*cycle,why})
 }
 return offers.sort((a,b)=>a.why.length-b.why.length||a.fee-b.fee||a.travel-b.travel)[0]
}
// 出發預覽先扣隨軍物資和車夫。續供按整個周轉期分批，前批車輛回籍後才能再次使用。
function logistics(g,s,t,d,daily,wage,days,initial,extraLoad=0){
 const p=s.district,cycle=d*2+2,r=g.state.nations[s.owner];
 const free={cart:p.cart-(initial?.carts||0),ox:p.ox-(initial?.ox||0),
  hands:p.pop-p.away-p.captured-p.hurt-p.busy-(p.train?.n||0)-s.men-(initial?.carts||0)-(initial?.reserve||0)};
 const keep=initial?max(initial.save,s.men-initial.n):s.men;
 const why=new Set();
 let food=0,cost=0,batch;
 for(let left=days;left>0;left-=cycle){
  const period=min(left,cycle),goods=daily*period,fund=wage*period;
  const c=carriers(g,s,t,d,goods+extraLoad,free);
  if(!c)return {why:['路程超出商隊續航']};
  batch??={...c,goods,fund};
  for(const reason of c.why)why.add(reason);
  food+=goods+c.travel;cost+=fund+c.fee
 }
 if(s.grain-(initial?.food||0)<food+keep*7)why.add('續供城糧不足');
 if(r.gold-(initial?.cost||0)<cost)why.add('續供國款不足');
 if(sieged(g,s.id)||g.testing&&g.state.blocked)why.add('援路受阻');
 return {...batch,d,cycle,days,food,cost,why:[...why]}
}
function capacity(g,s,t){
 const raw=s.men-guard(g,s)+s.levies;
 const best=(hi,f)=>{
  let lo=0;
  while(lo<hi){const n=ceil((lo+hi)/2);if(f(n))lo=n;else hi=n-1}
  return lo
 };
 const ready=best(raw,n=>!plan(g,s,t,n).why.length);
 const steady=best(ready,n=>{
  const q=plan(g,s,t,n);
  return !q.why.length&&!logistics(g,s,t,q.d,q.daily,q.cost/(2*q.d+7),30,{...q,n}).why.length
 });
 return {raw,ready,steady}
}
function resupply(g,w,build=false){
 const held=!!(w.back&&(w.pausedReturn||w.exit?.hold)),s=g.towns[held?roadEnd(w):w.from],t=g.towns[held?roadStart(w):w.to];
 const half=['ambush','intercept'].includes(w.stance);
 if(held&&(w.exit?.trail||roadGuard(g,w,true)))return {why:['留守軍須有暢通的官道才能補給']};
 if(w.lock||s.owner!==w.owner||!held&&(w.back||(!half&&w.stance!=='cordon')||!war(g,w.owner,t.owner)))return {why:['須由本國城池向留守、設伏、截擊或圍城部隊補給']};
 if((g.state.relief||[]).some(x=>x.army===w.id&&!x.back))return {why:['已有運糧隊前往會合']};
 const d=held?max(1,ceil(w.progress/12)):ceil((half?postPoint(w):w.duration)/12),days=2*d+2;
 const q=logistics(g,s,t,d,w.daily,w.wage,days,null,build?100*Trade.weight('wood'):0);
 if(q.goods>0){
  const room=campSpace(w)+min(w.food,w.daily*d);
  if(!room)q.why.push('駐軍無可用載重');
  else if(q.goods>room){
   q.food-=q.goods-room;q.goods=room
   if(s.grain>=q.food+s.men*7)q.why=q.why.filter(reason=>reason!=='續供城糧不足');
  }
 }
 if(build){
  if(w.stance==='ambush')q.why.push('伏兵不可暴露位置築營');
  if(w.worksite||w.palisade!=null)q.why.push('此處已有營防工程');
  if(s.district.wood<100)q.why.push('缺木 '+(100-s.district.wood));
  if((w.ready||0)<2)q.why.push('需原地設營兩時辰')
 }
 q.depart=max(g.day,w.start-1);q.due=q.depart+d;
 q.held=held;
 if(floor(w.food/w.daily)<(held?d:2*d+1))q.why.push(held?'餘糧不足以等候商隊':'餘糧不足以等候並撤回');
 if(floor(w.fund/w.wage)<d)q.why.push('餘餉不足以等候');
 return q
}
function dispatch(g,w,lane){
 const build=lane!==undefined;
 Core.check(!build||[0,1,2].includes(lane),'防線入口不符');
 const q=resupply(g,w,build);Core.check(!q.why.length,q.why.join('、'));
 const t=g.towns[q.held?roadEnd(w):w.from],p=t.district,r=g.state.nations[w.owner];
 t.grain-=q.food;r.gold-=q.cost;r.spent+=q.cost;p.cart-=q.carts;p.ox-=q.ox;p.busy+=q.people;
 const {carts,ox,groups,people,goods,fund,d,due}=q;
 if(build)p.wood-=100;
 (g.state.relief??=[]).push({id:++g.state.serial,player:w.player,auto:w.auto,depart:q.depart,step:0,...(w.track?{track:w.track.map(z=>({...z,time:z.time/w.duration}))}:{}),guards:groups*5,...(build?{wood:100,lane}:{}),post:w.post?.at??null,army:w.id,from:t.id,to:q.held?roadStart(w):w.to,...(q.held?{camp:w.progress/w.duration}:{}),owner:w.owner,stance:w.stance,carts,ox,groups,people,goods,fund,d,due});
 return '軍需商隊已編成，預定第 '+q.due+' 日會合。'
}
// 軍需商隊只用原編制的護衛。移動按實際路段，先處理沿途部隊間的接敵，再檢查未接戰的攔截軍。
function convoyHour(g,active,before,available,clock){
 for(const c of g.state.relief||[]){
  if(!c.id||c.lock||g.day<=c.depart||(c.back?c.step<=0:c.step>=c.d*12))continue;
  const advance=c.back?-Math.min(c.step,1):Math.min(1,c.d*12-c.step);
  const end=c.camp??(c.stance==='cordon'?1:(c.post??50)/100);
  if(end<=0){c.step=c.back?0:12*c.d;continue}
  const duration=c.d*12/end;
  const cart={...(c.track?{track:c.track.map(z=>({...z,time:z.time*duration}))}:{}),from:c.from,to:c.to,owner:c.owner,back:c.back,progress:c.step+advance,duration,carts:c.carts,stance:'transport',men:c.guards};
  before.set(cart,c.step);
  let first=null;
  for(const w of active){
   if(!c.guards||!available(w)||w.back||!war(g,w.owner,c.owner)||!['ambush','intercept'].includes(w.stance)||w.ready<1)continue;
   const event=approach(g,w,cart,before);
   if(!event||!Number.isFinite(event.time)||c.passed?.includes(w.id)||!shouldEngage(w,cart,true))continue;
   if(!first||first.time>event.time)first=event
  }
  before.delete(cart);
  if(!first){
   c.step+=advance;
   if(c.back&&c.goods>0&&!c.wood&&g.towns[c.from].owner===c.owner){
    const host=g.wars.find(z=>z.owner===c.owner&&z.player===c.player&&z.id!==c.army&&z.ready>=2&&
     !z.lock&&!z.exit?.trail&&campSpace(z)>0&&Number.isFinite(approach(g,z,cart,new Map([[z,z.progress],[cart,c.step-advance]]))?.time));
    if(host){
     const need=max(0,(ceil(host.progress/12)+1)*host.daily-host.food);
     const amount=min(c.goods,campSpace(host),need);
     if(amount){c.goods-=amount;host.food+=amount;notice(g,'軍需回程就近接應第 '+host.id+' 軍，交付 '+amount+' 糧。',c.owner===1)}
    }
   }
   continue
  }
  const {a:w,time}=first;
  c.step+=time*advance;
  const protect=w.player<0&&c.player>=0,player=protect?c.player:w.player;
  const guards={inf:c.guards,skill:55,morale:c.morale??80,name:g.towns[c.from].name+'軍需護衛',banner:Data.realms[c.owner][0]};
  const army={...Arsenal.field(w),kit:{...w.kit},doctrine:w.departTech,skill:72,morale:80,...w.condition,name:g.towns[w.from].name+'截擊軍',banner:Data.realms[w.owner][0]};
  const ambush=concealed(g,w);
  const config={name:'軍需商隊突圍',mode:'field',rules:3,formation:2,seed:((c.id*167+w.id*13+clock)>>>0)||1,
    own:protect?guards:army,enemy:protect?army:guards,ambush:ambush?(protect?2:1):0};
  w.lock=c.lock=true;delete w.signal;delete w.pendingPost;
  const queue=time>0?(g.state.engagements??=[]):g.battles;
  queue.push({id:++g.serial,player,actor:player,armyId:w.id,field:-c.id,convoy:c.id,protect,national:true,auto:player<0||(protect?c.auto:w.auto),
   timed:true,started:g.day,hour:g.state.hour,hero:-1,target:w.to,config});
  if(player>=0)Core.log(g,g.players[player],config.name+' · '+c.guards+' 名護衛在場，未到軍需仍在車上。','event')
 }
}
function escortResult(g,w,b,orders,r){
 const c=g.state.relief.find(c=>c.id===b.convoy&&c.lock);
 Core.check(c,'軍需商隊已離場');
 const i=b.protect?1:0,win=r.outcome===(i?'loss':'win'),escaped=r.outcome===(i?'win':'loss');
 const lost=i?r.enemyLoss:r.ownLoss,escortLoss=i?r.ownLoss:r.enemyLoss;
 const fatal=Arsenal.fieldLoss(w,i?r.enemyLeft:r.ownLeft,escaped?(c.spoils??={stock:{}}):(w.spoils??={stock:{}}),g.towns[w.from].district,g.day,escaped);
 loss(g,w,lost,fatal);w.ammo=r.ammoLeft[i];w.condition={morale:r.morale[i],arrows:r.shotsLeft[i],deployment:r.deployment[i]};
 for(const [k,n] of Object.entries(r.damaged[i]))w.kit[k]=max(0,(w.kit[k]||0)-n);
 w.lock=c.lock=false;w.ready=0;
 // 護衛失去戰力仍隨車，不再作戰。原籍車夫名額要到折返才釋放。
 c.guards-=escortLoss;c.morale=r.morale[1-i];(c.passed??=[]).push(w.id);
 let taken=0,gold=0;
 if(win&&w.men){
  taken=min(c.goods,campSpace(w));gold=c.fund;
  w.food+=taken;w.fund+=gold;c.goods-=taken;c.fund=0
 }
 if(c.back||!escaped||!c.guards){if(!c.back)c.passed=[w.id];c.back=true;c.due=g.day+max(1,ceil(c.step/12))}
 else c.due=g.day+ceil((12*c.d-c.step)/12);
 if(!w.men)release(g,w,g.towns[w.from]);else if(escaped)retreat(g,w);else{w.rest=1;w.stance='intercept'}
 const desc='護衛可戰 '+c.guards+' 人，截擊軍減員 '+lost+'。'+(c.back?'商隊折返，遭奪 '+taken+' 糧、'+gold+' 文。':'突圍成功，商隊續行。');
 const v=g.players[b.player];
 if(v)Core.keepReport(v,{day:g.day,battle:b.id,actor:v.id,config:b.config,orders:structuredClone(orders),desc});
 notice(g,desc,c.owner===1||w.owner===1);return desc
}
function unload(g){
 for(const c of [...(g.state.relief||[])]){
  if(c.lock||g.day<c.due||c.id&&(c.back?c.step>0:c.step<12*c.d))continue;
  const s=g.towns[c.from],p=s.district,r=g.state.nations[c.owner];
  if(c.back){
   if(c.spoils)Arsenal.deposit(p,c.spoils);
   p.wood+=c.wood||0;s.grain+=c.goods;r.gold+=c.fund;r.spent-=c.fund;p.busy-=c.people;p.cart+=c.carts;p.ox+=c.ox;
   g.state.relief.splice(g.state.relief.indexOf(c),1);continue
  }
  let w=g.wars.find(w=>w.id===c.army);
  const at=c.camp??(c.stance==='cordon'?1:(c.post??50)/100);
  const place=location(g,{from:c.from,to:c.to,track:c.track,duration:1},at);
  const alternate=g.wars.find(z=>z!==w&&!z.lock&&z.owner===c.owner&&z.player===c.player&&z.ready>=2&&!z.exit?.trail&&
    !roadGuard(g,z,true)&&Math.hypot(z.x-place.x,z.y-place.y)<1e-5);
  let met=w&&!w.lock&&w.stance===c.stance&&s.owner===c.owner&&(c.camp!=null?
   w.back&&(w.exit?.hold||w.pausedReturn)&&!w.exit?.trail&&roadEnd(w)===c.from&&roadStart(w)===c.to&&
    Math.abs(w.progress/w.duration-c.camp)<1e-7&&!roadGuard(g,w,true):
   !w.back&&!roadGuard(g,w,true)&&(c.post??null)===(w.post?.at??null)&&(w.cordon||w.ready>0)&&war(g,c.owner,g.towns[c.to].owner));
  if(met&&c.stance!=='cordon'&&Math.hypot(w.x-place.x,w.y-place.y)>1e-5)met=false;
  if(!met&&alternate&&s.owner===c.owner){w=alternate;met=true;notice(g,'原軍移防，軍需轉交同地第 '+w.id+' 軍。',true)}
  if(met&&(!c.wood||w.ready>=2&&!w.worksite&&w.palisade==null)&&!sieged(g,s.id)&&!(g.testing&&g.state.blocked)){
   const delivered=min(c.goods,campSpace(w));
   w.food+=delivered;w.fund+=c.fund;
   if(c.wood){
    w.worksite={lane:c.lane,work:0,hours:0};c.wood=0;
    notice(g,s.name+'軍已收一百木，開始加固行營。',true)
   }
   notice(g,s.name+'軍需商隊交付 '+delivered+' 糧、'+c.fund+' 文。',true);c.goods-=delivered;c.fund=0
  }else notice(g,s.name+'軍需商隊未會合，餘糧與軍餉隨車折返。',true);
  c.passed=[];c.back=true;c.due=g.day+c.d+1
 }
}
const used=(g,id)=>g.wars.some(w=>w.from===id&&!w.legacy);
// 軍需工位已結算的剩餘工點可供有原料的城鎮配發一具工程器械。
function equip(s,n){
 const p=s.district;if(p.machines?.engineer&&n>=Battle.machines.engineer[4]){p.machines.engineer--;return {engineer:1}}
 const [,wood,iron,work,crew]=Battle.machines.engineer;
 if(n<crew||p.wood<wood||(p.stock.iron||0)<iron||!(p.shifts>=work))return {};
 p.wood-=wood;if(iron)Nation.draw(p,'iron',iron);p.shifts-=work;
 return {engineer:1}
}
function mobilize(g,v,s,t,n,auto=true,delay=0,custom,orders,light=false){
 Core.check((!v||s.owner===1)&&t.owner&&t!==s,'城權已變更');
 const reinforce=s.owner===t.owner;
 if(!reinforce)Core.check(v?legal(g,t):war(g,s.owner,t.owner),'無交戰授權');
 const q=plan(g,s,t,n,custom,light);
 Core.check(!q.why.length,q.why.join('、'));
 if(v&&!reinforce)authorize(g,t);
 const r=g.state.nations[s.owner],p=s.district;
 r.gold-=q.cost;r.spent+=q.cost;s.grain-=q.food;s.men-=n-q.reserve;s.levies-=q.reserve;p.away+=n;p.busy+=q.carts;p.ox-=q.ox;p.cart-=q.carts;
 const start=g.day+(v&&!q.reserve?1:7)+delay;
 const arm=Arsenal.deploy(s,n,q.reserve,true);
 const w={arm,ammo:0,kit:light||reinforce?{}:equip(s,n),id:++g.state.serial,owner:s.owner,from:s.id,to:t.id,men:n,food:q.food,daily:q.daily,
  departTech:{...p.tech},fund:q.cost,wage:q.cost/(q.d*2+7),reserve:q.reserve,ox:q.ox,carts:q.carts,start,arrival:start+q.d-1,progress:0,fleet:q.fleet,duration:q.hours,player:v?.id??-1,auto,reinforce,
  stance:reinforce?'support':'attack',x:s.x,y:s.y};
 if(q.routeIds.length>2){w.routeIds=q.routeIds;w.stages=q.stages;w.duration=w.stages[0]}
 if(q.pieces)Arsenal.battery(s,w);
 w.ammo=Arsenal.rounds(s,arm,q.pieces);
 if(orders){w.withdraw=returnOrders(orders);withdrawal(g,arrivalColumn(w),w.withdraw)}
 g.wars.push(w);
 const pair=rel(g,s.owner,t.owner);if(pair)pair.sent+=n;
 const text=s.name+'整備 '+n+' 人，第 '+w.start+' 日啟程，預計第 '+w.arrival+' 日抵達'+t.name+'。';
 notice(g,text,s.owner===1||t.owner===1);return text
}
function strategy(g){
 const candidates=[],s=g.state,groups=new Map();
 
 for(const [x,y] of Core.edges)for(const [a,b] of [[x,y],[y,x]]){
  const src=g.towns[a],dst=g.towns[b],i=src.owner,j=dst.owner;
  if(!i||!j||i===j||used(g,a)||sieged(g,a))continue;
  const r=rel(g,i,j),[bold,,trade]=traits[i];
  if(g.day<=120&&(i===1||j===1)||r.truce>=g.day||r.alliance>=g.day||r.pact>=g.day||dst.district.bid)continue;
  if(g.mode==='short'&&b===g.goal)continue;
  if(i===1&&b===g.goal&&g.day<241)continue;
  if(g.players.some(v=>Core.armies(v).some(m=>m.target===b&&!m.back)))continue;
  let n=src.men-guard(g,src)+floor(src.levies*(bold>=4?.7:.45)),q;
  while(n>=4){q=plan(g,src,dst,n);if(!q.why.length)break;n=floor(n*.9)}
  if(n<4)continue;
  const homeland=dst.origin===i;
  const volunteers=i===1?g.players.reduce((n,v)=>{
    const info=Core.sight(g,v,b);
    if(info.rank<3||v.morale<60||v.debt||v.gold<1000||Village.food(v)<v.pop*10)return n;
    return n+Core.count(v.troops)+v.corps.reduce((q,m)=>q+m.count,0)
   },0):0;
  const strategic=links(b).filter(k=>g.towns[k].owner===j).length<=1;
  const border=links(a).filter(k=>g.towns[k].owner!==i).length;
  const value=min(100,(20+(strategic?10:0)+(i===1&&b===g.goal?25:volunteers>dst.men?15:0)+(border===1?10:0)+(homeland?20:0)+(dst.seat?10:0)+(src.shortage.some(k=>dst.goods.includes(k))?15:0)+(links(a).length===1?20:0))*(homeland?1.35:1));
  const B=min(100,50*(n+min(n,volunteers))/max(1,dst.men)),R=min(100,5*max(0,(src.grain-q.food)/q.daily));
  const H=min(45,22.5*dst.men/max(1,guard(g,src)))+(dst.last&&g.day-dst.last<60?25:0);
  const X=vals(s.relations).some(h=>h!==r&&h.war&&(h.a===i||h.b===i))?70:0;
  const D=r.trade>=g.day?60:0;
  const score=intent(g,src,dst)+.16*(dst.district.strain||0)-.12*(src.district.strain||0)+.35*value+.3*B+.2*R+.15*H+4*(bold-3)-.25*X-.1*trust(r,i)-.15*D*trade/3;
  const part={src,dst,i,j,score,n,q,B,R};
  if((r.war?score>=35:score>=55)&&B>=40)candidates.push(part);
  if(g.day>360&&R>=30&&!g.wars.some(w=>w.owner===i&&w.to===b&&!w.back)){
   const id=i+'-'+b;
   if(!groups.has(id))groups.set(id,[]);
   groups.get(id).push(part)
  }
 }
 // 同一國對同一城至多三路。依實際可用兵力重估，近城延後出發，不增加行軍速度。
 for(const routes of groups.values()){
  if(routes.length<2)continue;
  routes.sort((a,b)=>b.n-a.n||a.q.d-b.q.d||a.src.id.localeCompare(b.src.id));
  const lead=routes[0],{i,j,dst}=lead,parts=[lead];
  let cost=lead.q.cost,men=lead.n;
  for(const x of routes.slice(1)){
   if(parts.length===3||men>=2.4*dst.men)break;
   if(cost+x.q.cost>s.nations[i].gold||Math.abs(x.q.d-lead.q.d)>10)continue;
   parts.push(x);cost+=x.q.cost;men+=x.n
  }
  if(parts.length<2||men<1.45*dst.men)continue;
  const score=Math.max(...parts.map(x=>x.score-.3*x.B))+.3*min(100,50*men/max(1,dst.men));
  if(score>=(war(g,i,j)?35:55))candidates.push({...lead,parts,score:score+.01})
 }
 for(const c of candidates)if(c.i===1)c.score+=12*League.priority(g,'war',c.dst);
 const assigned=new Set();
 for(const c of candidates.sort((a,b)=>b.score-a.score||a.q.d-b.q.d||a.src.id.localeCompare(b.src.id))){
  if(assigned.has(c.i)||assigned.has(c.j)||plan(g,c.src,c.dst,c.n).why.length)continue;
  if(!war(g,c.i,c.j))declare(g,c.i,c.j,c.dst.id);
  const parts=c.parts||[c],d=max(...parts.map(x=>x.q.d));
  for(const x of parts)mobilize(g,null,x.src,x.dst,x.n,true,d-x.q.d);
  if(c.parts){
   s.joint=(s.joint||0)+1;
   notice(g,parts.map(x=>x.src.name).join('、')+'分路會攻'+c.dst.name+'，預計第 '+(g.day+6+d)+' 日先後接戰。',c.i===1||c.j===1)
  }
  assigned.add(c.i);assigned.add(c.j)
 }
 // 單路邊境在兵力不足時，從安全的鄰城調一支常備軍。抵達後才能列入下季評估。
 if(g.day>360)for(const routes of groups.values()){
  if(routes.length!==1)continue;
  const {src,dst,i,j,n,score}=routes[0];
  if(assigned.has(i)||assigned.has(j)||n>=1.5*dst.men||score<40||src.men>=src.cap*1.5||
     g.wars.some(w=>w.to===src.id&&!w.back)||src.grain<src.men*30)continue;
  const rear=links(src.id).map(k=>g.towns[k]).filter(t=>t.owner===i&&!used(g,t.id)&&
    links(t.id).every(k=>g.towns[k].owner===i)&&!g.wars.some(w=>w.to===t.id&&!w.back))
    .sort((a,b)=>b.men-a.men);
  for(const home of rear){
   let num=min(home.men-guard(g,home),ceil(1.5*dst.men)-n,floor(src.cap*1.5)-src.men);
   while(num>=4&&plan(g,home,src,num).why.length)num=floor(num*.8);
   if(num<4||n+num<1.25*dst.men)continue;
   mobilize(g,null,home,src,num);assigned.add(i);s.staged=(s.staged||0)+1;
   notice(g,home.name+'調 '+num+' 名常備軍前往'+src.name+'增防。',i===1);break
  }
 }
}
function force(n,i){
 const policy=policies[i];
 const pike=floor((policy?.pike??28)*n/100),bow=floor((policy?.bow??25)*n/100);
 return {inf:n-pike-bow,pike,bow,cav:0,gun:0,siege:0}
}
function casualties(t,n,fatal=n){
 const p=t.district;
 if(n>0)p.strain=min(100,(p.strain||0)+ceil(140*n/max(10,t.men+p.away+t.levies)));
 p.pop=max(0,p.pop-fatal);p.deaths+=fatal;Nation.split(p)
}
function loss(g,w,n,fatal=n){
 n=min(w.men,n);w.men-=n;
 const t=g.towns[w.from];t.district.away=max(0,t.district.away-n);casualties(t,n,fatal);
 if(n&&w.men&&!w.legacy){
  const cost=Core.marchNeeds({tech:w.departTech||t.district.tech},Arsenal.units(w.arm),w.battery?.stock.cannon||0,w.carts,w.ox??w.carts);
  w.daily=cost.daily+cost.fodder+(w.wounded||0);w.wage=ceil(1.5*Arsenal.salary(w.arm))+w.carts*2+(w.charge??35)
 }
 const r=rel(g,w.owner,g.towns[w.to].owner);if(r)r.loss+=n
}
function release(g,w,t){
 const s=g.towns[w.from],p=s.district,c=w.carts||0;
 if(w.fund){const r=g.state.nations[w.owner];r.gold+=w.fund;r.spent-=w.fund;w.fund=0}
 p.away=max(0,p.away-w.men-(w.wounded||0));p.busy=max(0,p.busy-c);
 if(t!==s){const people=w.men+(w.wounded||0);p.pop-=people;t.district.pop+=people;Nation.split(p);Nation.split(t.district)}
 t.district.cart+=c;t.district.ox+=w.ox??c;t.grain+=max(0,w.food||0);
 Arsenal.arrive(t,w);
 if(t.owner===w.owner)t.men+=w.men;else t.district.captured+=w.men;
 if(w.request&&t.id===w.to&&t.owner===1)League.delivered(g,g.players[w.player],w.request,w.men);
 g.wars.splice(g.wars.indexOf(w),1)
}
function engaged(g,id,exclude){
 return [...g.battles,...g.state.engagements||[]].some(b=>b!==exclude&&b.target===id&&b.config.mode==='attack'&&
  (b.round||!exclude||b.id<exclude.id))
}
function joinAttack(g,w){
 const b=g.battles.find(b=>b.national&&!b.field&&b.target===w.to&&b.config.mode==='attack'&&g.wars.some(z=>z.id===b.armyId&&z.owner===w.owner&&z.lock));
 if(!b||w.legacy||w.back||!w.men)return false;
 const t=g.towns[w.to],lead=g.wars.find(z=>z.id===b.armyId),a=g.towns[roadEnd(lead)],s=g.towns[roadEnd(w)];
 const side=(a.x-t.x)*(s.y-t.y)-(a.y-t.y)*(s.x-t.x);
 const actor=w.auto?-1:w.player;
 if(b.auto&&actor>=0){b.actor=actor;b.auto=false}
 (b.config.reinforcements??=[]).push({attack:true,id:w.id,actor,after:b.round||0,from:s.id,lane:side<0?0:side>0?2:1,force:{...Arsenal.field(w),...w.condition}});
 w.lock=true;notice(g,t.name+' · 第 '+w.id+' 軍抵達，第 '+((b.round||0)+1)+' 輪接戰。',w.owner===1);return true
}
// 新軍入場前先凍結舊軍已發生的傷亡，各軍餘兵、傷員與財物仍歸原籍。
function splitAttack(g,w,cfg,r,win,orders,recipient,replay=cfg){
 if(!cfg.reinforcements?.some(a=>a.attack))return [];
 const rows=[{unit:w,left:{...cfg.own}}],t=g.towns[w.to];
 function apportion(after){
  for(const k of ['inf','pike','bow','gun','cav','siege']){
   let total=rows.reduce((n,row)=>n+(row.left[k]||0),0),left=after[k]||0;
   for(const row of rows){
    const n=row.left[k]||0,q=total===n?left:floor(left*n/total);
    row.left[k]=q;left-=q;total-=n
   }
  }
 }
 for(const a of cfg.reinforcements||[])if(a.attack){
  const z=g.wars.find(u=>u.id===a.id);
  if(!r.arrived?.includes(a.id)){if(z)z.lock=false;continue}
  Core.check(z?.lock&&z.owner===w.owner&&z.men===Core.count(a.force),'會攻軍團名冊已變');
  apportion(r.beforeRelief[a.id]);rows.push({unit:z,left:{...a.force}})
 }
 if(rows.length===1)return [];
 apportion(r.ownLeft);
 let ammo=r.ammoLeft[0];
 for(const {unit:z,left} of rows.slice(1).reverse()){
  const n=z.men-Core.count(left);
  const fatal=Arsenal.fieldLoss(z,left,win?(z.spoils??={stock:{}}):(recipient||t.district),g.towns[z.from].district,g.day,r.outcome==='loss');
  loss(g,z,n,fatal);z.ammo=min(z.ammo,ammo);ammo-=z.ammo;z.lock=false;
  z.condition={morale:r.morale[0],arrows:r.shotsLeft[0]};
  if(z.player>=0)Core.keepReport(g.players[z.player],{day:g.day,battle:w.id,actor:z.player,config:replay,orders:structuredClone(orders),desc:cfg.name+' · 第 '+z.id+' 軍減員 '+n+' 人。'})
 }
 r.ammoLeft[0]=ammo;
 r.ownLeft=Object.fromEntries(['inf','pike','bow','gun','cav','siege'].map(k=>[k,rows[0].left[k]]));
 return rows.slice(1).map(x=>x.unit)
}
function stageRelief(g,t,w){
 const b=g.battles.find(x=>x.round&&x.target===t.id&&x.config.mode==='attack');
 if(!b)return false;
 // 以兩支軍團相對城池的來向決定入口。守軍實員仍受分段接戰容量限制。
 const src=g.towns[roadEnd(w)],att=b.national?g.towns[g.wars.find(x=>x.id===b.armyId)?.from]:g.towns[g.players[b.player].home];
 const cross=att?(att.x-t.x)*(src.y-t.y)-(att.y-t.y)*(src.x-t.x):0;
 const lane=cross<0?0:cross>0?2:1;
 w.lock=true;
 (b.config.reinforcements??=[]).push({id:w.id,after:b.round,from:roadEnd(w),lane,force:{...Arsenal.battle(w.arm,w.ammo),...w.condition}});
 return true
}
function admit(g,t,cfg,result,recovery=t.district,failed=false){
 let ammo=0,early=0;
 for(const a of cfg.reinforcements||[]){
  if(a.attack)continue;
  const w=g.wars.find(w=>w.id===a.id);
  if(!result.arrived?.includes(a.id)){if(w)w.lock=false;continue}
  Core.check(w&&w.men===Core.count(a.force)&&w.owner===t.owner&&w.to===t.id&&!w.back&&w.progress===w.duration,'援軍已離開入口');
  // 先從舊名冊扣除援軍到達前的傷亡，避免後到的低階兵被追溯記損。
  const before=result.beforeRelief?.[a.id];
  if(before)early+=Arsenal.casualties(t.arm,before,recovery,t.district,g.day,failed);
  ammo+=w.ammo||0;release(g,w,t)
 }
 return {ammo,early}
}
function siege(g,w){
 const t=g.towns[w.to],s=g.towns[w.from];
 if(w.back)return release(g,w,s);
 if(t.owner===w.owner)return release(g,w,t);
 if(!w.legacy&&(!war(g,w.owner,t.owner)||w.reinforce||w.stance==='support')){retreat(g,w);return}
 const cfg={rules:3,mode:'attack',name:t.name+'接戰',fort:t.fort,gate:t.gate,flanks:t.flanks?.slice(),
  seed:[...w.from,...w.to].reduce((seed,k)=>(Math.imul(seed,31)+k.charCodeAt(0))>>>0,g.initialSeed^g.day)||1,formation:2,
  own:{...Arsenal.field(w),doctrine:w.departTech,kit:{...w.kit},name:s.name+'軍',banner:Data.realms[w.owner][0],skill:78,morale:88,tech:s.fort},
  enemy:{...Arsenal.battle(t.arm,t.district.stock.gunpowder||0),doctrine:{...t.district.tech},name:t.name+'守備',banner:Data.realms[t.owner][0],skill:65,tech:t.fort-1,morale:t.grain?75:55}};
 if(w.condition)Object.assign(cfg.own,w.condition);
 if(t.defending)Object.assign(cfg.enemy,t.defending);
 if(!t.men){transfer(g,t,w.owner);release(g,w,t);return}
 const manual=w.player>=0&&!w.auto&&!w.legacy;
 if(manual||g.resolving&&!w.legacy){
  w.lock=true;
  g.battles.push({id:++g.serial,player:w.player,actor:w.player,armyId:w.id,national:true,auto:!manual,timed:true,started:g.day,target:t.id,hero:-1,config:cfg,hour:g.state.hour});
  if(manual)Core.log(g,g.players[w.player],cfg.name+'，請下達軍令。','event')
 }else resolve(g,w,cfg,[])
}
function liftCamp(w){
 delete w.worksite;delete w.palisade;delete w.fenceHP;delete w.entryAt;
 w.ready=0;w.cordon=false
 delete w.post;delete w.pendingPost;
}
function stationed(g,w){
 w.ready=(w.ready||0)+1;
 const site=w.worksite;
 if(!site||w.ready<=2)return;
 site.hours++;site.work+=min(w.men,600-site.work);
 if(site.hours>=4&&site.work===600){
  w.palisade=site.lane;delete w.worksite;
  notice(g,g.towns[w.from].name+'軍行營加固完成，消耗一百木、五十工日。',w.owner===1)
 }
}
function returnOrders(a){
 const result={};
 for(const part of ['foot','horse','medic','engine','cart1','cart2','cart3'])for(const k of [part,part+'Alt']){
  if(a[k]!==undefined){Core.check(typeof a[k]==='string'&&/^[A-Za-z0-9]{1,12}$/.test(a[k]),'撤退軍令無效');result[k]=a[k]}
 }
 return keys(result).length?result:null
}
function retreat(g,w){
 delete w.marchGroup;
 if(w.withdraw&&!w.back&&w.men){
  try{dispatchReturn(g,w,w.withdraw);return}
  catch(e){w.pausedReturn=true;notice(g,g.towns[w.from].name+'軍已留守待援。'+e.message,w.owner===1)}
 }
 delete w.standoff;delete w.endChase;delete w.chase;delete w.quarry;delete w.resumeStance;delete w.bypass;
 liftCamp(w); w.back=true;w.lock=false;w.cordon=false;delete w.blockedBy;delete w.escapeOrder;
 w.arrival=g.day+max(1,ceil(w.progress/12));w.start=g.day
}
function resolve(g,w,cfg,orders,final){
 const t=g.towns[w.to],v=g.players[w.player];
 const r=final||Battle.simulate(structuredClone(cfg),orders);
 if(v)g.state.reports[v.id]={day:g.day,start:g.state.hour,rounds:r.rounds,hours:ceil(r.rounds/20),target:t.id};
 const win=r.outcome==='win'&&(r.entered||!Core.count(r.enemyLeft));
 const spoils=w.spoils??={stock:{}};
 const {ammo:brought,early}=admit(g,t,cfg,r,win?spoils:t.district,win);
 const allies=splitAttack(g,w,cfg,r,win,orders),leadLoss=w.men-Core.count(r.ownLeft);
 const fatal=Arsenal.fieldLoss(w,r.ownLeft,win?spoils:t.district,g.towns[w.from].district,g.day,r.outcome==='loss');
 const killed=early+Arsenal.casualties(t.arm,r.enemyLeft,win?spoils:t.district,t.district,g.day,win);
 w.ammo=r.ammoLeft[0];
 const used=(cfg.enemy.ammo||0)+brought-r.ammoLeft[1];if(used>0)Industry.take(t.district,'gunpowder',used);
 for(const [k,n] of Object.entries(r.damaged[0]))w.kit[k]=max(0,(w.kit[k]||0)-n);
 loss(g,w,leadLoss,fatal);
 const dead=min(t.men,r.enemyLoss);casualties(t,dead,killed);t.men-=dead;t.gate=r.gateLeft;t.last=g.day;
 if(r.flanks)t.flanks=r.flanks;
 const text=cfg.name+'，'+(win?'攻克':'未克')+'，我方減員 '+r.ownLoss+'，敵方減員 '+dead+'。';
 if(v){
  League.stat(g,v,'loss',dead,t.owner);if(win&&w.men)League.stat(g,v,'city',1,t.owner);League.log(g,v.name+' · '+text,t.owner);
  if(win){Core.earn(g,v,"battle",10*t.fort,t.owner);v.fame+=15}
  Core.keepReport(v,{day:g.day,battle:w.id,actor:w.player,config:cfg,orders:structuredClone(orders),desc:text});Core.log(g,v,text,'event')
 }
 const captured=win&&(w.men||allies.some(z=>z.men));
 if(captured)transfer(g,t,w.owner);
 for(const z of allies){
  if(!z.men)release(g,z,g.towns[z.from]);
  else if(captured)release(g,z,t);
  else if(r.rounds===80&&r.outcome==='draw'&&!z.auto&&z.player>=0){z.rest=1;z.standoff=true}
  else retreat(g,z)
 }
 if(captured&&w.men)release(g,w,t)
 else if(r.rounds===80&&r.outcome==='draw'&&w.men&&!w.legacy){
  w.lock=false;w.rest=1;w.standoff=true;
  w.condition={deployment:allies.length?undefined:r.deployment?.[0],morale:r.morale[0],arrows:r.shotsLeft[0]};
  t.defending={deployment:r.deployment?.[1],morale:r.morale[1],arrows:r.shotsLeft[1],day:g.day};
  if(w.player<0||w.auto)retreat(g,w);
  else notice(g,t.name+'兩軍相持，整隊後可續戰或撤離。',true)
 }
 else if(w.legacy||!w.men)release(g,w,g.towns[w.from]);else{battleExit(g,w,r.sections?.[0]);retreat(g,w)}
 return text
}
// 只在撤軍實際走到被扼守的路段時停下。兩軍的行軍時長不同，位置按整段比例折算。
function roadGuard(g,w,whole=false){
 return g.wars.find(b=>{
  if(b===w||b.legacy||b.back||!b.men||!(b.cordon||b.stance==='intercept'&&b.ready>0)||!war(g,b.owner,w.owner))return false;
  if(!whole&&b.post&&!b.post.stand&&!shouldEngage(b,w,true))return false;
  if(w.track||b.track){
   const a=location(g,w,whole?0:max(0,w.progress-1)),p=location(g,w,w.progress);
   return Math.hypot(b.x-p.x,b.y-p.y)<.25||Math.hypot(b.x-a.x,b.y-a.y)<.25
  }
  const p=roadEnd(b)===roadStart(w)&&roadStart(b)===roadEnd(w)?1-b.progress/b.duration:
   roadEnd(b)===roadEnd(w)&&roadStart(b)===roadStart(w)?b.progress/b.duration:null;
  if(p==null||w.exit?.trail&&p>1/w.duration&&p<1-1/w.duration)return false;
  return (whole||p*w.duration>=w.progress-1-1e-7)&&p*w.duration<=w.progress+1e-7
 })
}
function campSpace(w){
 return max(0,(w.packs??min(1000,40*(w.men+1)))+300*(w.ox||0)-Object.entries(w.spoils?.stock||{}).reduce((n,[k,q])=>n+q*Trade.weight(k),0)-w.food-(w.ammo||0))
}
function samePost(a,b){
 const ready=w=>w&&!w.legacy&&w.men>0&&!w.lock&&!w.signal&&w.ready>=2;
 if(a===b||!ready(a)||!ready(b)||a.player!==b.player||a.owner!==b.owner)return false;
 if((a.track||b.track)&&Math.hypot(a.x-b.x,a.y-b.y)<1e-7)return true;
 const node=w=>w.progress===0?roadEnd(w):w.progress===w.duration?roadStart(w):null;
 return node(a)?node(a)===node(b):!!a.exit?.trail===!!b.exit?.trail&&
  ((roadStart(a)===roadStart(b)&&roadEnd(a)===roadEnd(b))||(roadStart(a)===roadEnd(b)&&roadEnd(a)===roadStart(b)))&&
  Math.hypot(a.x-b.x,a.y-b.y)<1e-7
}
function handOver(g,w,a){
 const to=g.wars.find(b=>b.id===a.to);
 Core.check(samePost(w,to),'交接雙方須在同地駐留滿兩時辰');
 if(a.item==='fence'){
  Core.check(w.palisade!=null&&to.palisade==null&&!to.worksite,'接管方已有營防或原木柵已失效');
  to.palisade=w.palisade;to.fenceHP=w.fenceHP??30;delete w.palisade;delete w.fenceHP;
  return '營防按原有方向和剩餘耐久移交'
 }
 const {item,n}=a;
 Core.check(['food','ammo','fund'].includes(item)&&Number.isSafeInteger(n)&&n>0&&w[item]>=n,'請核對軍需數量');
 const days=max(1,ceil(w.progress/12));
 Core.check(item==='ammo'||w[item]-n>=days*(item==='food'?w.daily:w.wage),'交接後不足返程糧餉');
 Core.check(item==='fund'||campSpace(to)>=n,'接管部隊空載重不足');
 w[item]-=n;to[item]=(to[item]||0)+n;
 const msg='第 '+w.id+' 軍交予第 '+to.id+' 軍 '+({food:'糧',fund:'軍餉',ammo:'火藥'})[item]+' '+n;
 notice(g,msg,true);return msg
}
function fallbackExit(g,w){
 const alternate=w.alternate;if(!alternate)return false;
 delete w.alternate;
 const plan=Object.fromEntries(categories(w).map(([k])=>[k,alternate[k]||'hold']));
 try{
  const groups=withdrawal(g,w,plan);
  if(groups.every(z=>z.route.k==='home'))return false;
  const msg=dispatchReturn(g,w,plan,groups);
  notice(g,'退路有變，按備選軍令'+msg,w.owner===1);
  return true
 }catch(e){
  notice(g,'備選退路無法執行，保留原編組。'+e.message,w.owner===1);return false
 }
}
// 拾取需經過同一路段。先結算交戰，未到達、缺砲手或正在接戰的部隊不得領取。
function salvage(g,w,before){
 if(!g.state.drops?.length||w.exit?.trail||w.lock||!w.men||w.entryAt!=null||w.reinforce||w.stance==='ambush'||heavyKit(w))return;
 const a=roadEnd(w),b=roadStart(w),f=w.progress/w.duration,old=before/w.duration;
 for(const cache of g.state.drops){
  if(cache.by===w.id&&cache.day===g.day)continue;
  const p=cache.from===a&&cache.to===b?cache.fraction:cache.from===b&&cache.to===a?1-cache.fraction:null;
  if(p==null||p<min(f,old)-1e-8||p>max(f,old)+1e-8)continue;
  const u=Arsenal.units(w.arm),guns=cache.battery?.stock.cannon||0;
  if(guns*5>u.inf||w.men<guns*5+Object.entries(cache.kit).reduce((n,[k,q])=>n+Battle.machines[k][4]*q,0))continue;
  const duration=roadHours(g,a,b,w.departTech||{},false,true);
  const need=Core.marchNeeds({tech:w.departTech||{}},u,guns,w.carts,w.ox??w.carts);
  const daily=need.daily+need.fodder+(w.wounded||0),days=ceil(f*duration/12);
  if(w.food<days*daily||w.fund<days*w.wage)continue;
  if(cache.battery)w.battery=cache.battery;
  w.kit=cache.kit;w.daily=daily;w.duration=duration;w.progress=duration*f;
  g.state.drops.splice(g.state.drops.indexOf(cache),1);
  notice(g,g.towns[w.from].name+'軍接收沿路器械，已按重械重算行程。',w.owner===1);
  return
 }
}
function postPoint(w){return w.duration*(w.post?.at??50)/100}
function postOrders(w,a){
 if(!['ambush','intercept'].includes(a.op))return;
 const at=a.at??max(50,ceil(100*w.progress/w.duration)),filter=a.filter??'any',hours=a.hours??0,fail=a.fail??'hold',pass=a.pass??false;
 Core.check(Number.isInteger(at)&&at>=1&&at<=100&&w.duration*at/100>=w.progress-1e-7,'已通過指定路段，請重新選點');
 Core.check(['any','supply','relief','rout','heavy'].includes(filter)&&['hold','intercept','scout','retreat'].includes(fail)&&typeof pass==='boolean','請核對伏擊條件');
 Core.check(Number.isSafeInteger(hours)&&hours>=0&&hours<=floor(w.food/w.daily)*12,'等待時限超出現有口糧');
 return {at,filter,hours,fail,pass}
}
function missPost(g,w){
 const next=w.post?.fail||'hold';
 if(next==='retreat')retreat(g,w);
 else if(next==='scout'){liftCamp(w);w.stance='scout'}
 else{
  const at=w.progress/w.duration*100;
  w.stance='intercept';w.post={at,filter:'any',fail:'hold',hours:0,pass:false,stand:next==='hold'};
  w.ready=0
 }
 notice(g,g.towns[w.from].name+'軍按預令'+({hold:'固守',intercept:'轉為截擊',scout:'改行偵察',retreat:'撤回'})[next],w.owner===1)
}
function shouldEngage(w,t,seen){
 if(!w.post||w.back||!['ambush','intercept'].includes(w.stance)||w.progress+1e-7<postPoint(w))return !w.back&&w.stance!=='scout'&&w.watch!=='search';
 if(!seen||w.post.stand||w.stance==='ambush'&&w.ready<2)return false;
 if(w.post.pass&&t.stance==='scout')return false;
 return {any:true,supply:t.carts>0,relief:!!t.reinforce||t.stance==='support',rout:!!t.back,heavy:heavyKit(t)||fleetOf(t)[2]>0}[w.post.filter]
}
function plotMarch(g,w,points){
 const start=g.towns[roadEnd(w)],end=g.towns[roadStart(w)],last={x:w.x,y:w.y,time:w.progress};
 const track=(w.track||[{x:start.x,y:start.y,time:0}]).filter(p=>p.time<w.progress);track.push(last);
 let time=w.progress;
 const tech=w.departTech||{},mounted=!w.carts&&!heavyKit(w)&&Arsenal.units(w.arm).cav===w.men;
 const marks=[];
 for(const p of [...points,end]){
  const a=track.at(-1),dx=p.x-a.x,dy=p.y-a.y;
  for(const part of Core.ground(g,a,p)){
   const [name,rate]=Core.landTypes[part.kind];
   Core.check(rate&&!(part.kind==='hill'&&w.carts)&&!(['hill','wood'].includes(part.kind)&&heavyKit(w)),name+'無法通過此編制');
   const ride=mounted&&part.kind==='plain'?.8/(tech.Q>=8?1.2:tech.Q>=4?1.1:1):1;
   time+=Math.hypot(dx*1.8,dy)*(part.hi-part.lo)*Core.fieldScale(g,part)*12*rate*ride;
   track.push({x:a.x+dx*part.hi,y:a.y+dy*part.hi,time})
  }
  if(p!==end)marks.push(time)
 }
 Core.check(time>w.progress&&marks.every(x=>x<time),'會合點須在目的城外');
 return {track,duration:time,marks}
}
function rallyHour(g,clock){
 const ids=new Set(g.wars.filter(z=>z.marchGroup?.marks?.length&&!z.back).map(z=>z.marchGroup.id));
 for(const id of ids){
  const list=g.wars.filter(z=>z.marchGroup?.id===id&&!z.back&&z.marchGroup.marks?.length);
  const here=list.filter(z=>z.progress>=z.marchGroup.marks[0]-1e-7&&!z.lock);
  if(!here.length)continue;
  const plan=here[0].marchGroup;
  for(const z of here)z.marchGroup.arrived??=clock;
  const met=here.length===list.length&&list.length===plan.size;
  if(!met&&!here.some(z=>clock-z.marchGroup.arrived>=plan.hours))continue;
  const backup=!met&&plan.marks.length>1;
  for(const z of list){
   const group=z.marchGroup;delete group.arrived;
   if(backup){group.marks.shift();continue}
   if(met&&group.marks.length>1){
    try{const d=plotMarch(g,z,[]);if(d.duration<=z.duration){z.track=d.track;z.duration=d.duration}}catch{}
   }
   delete group.marks;group.hours=0;
   if(!met)delete z.marchGroup
  }
  notice(g,'第 '+here[0].id+' 軍'+(met?'完成會合，續往目的城。':backup?'未會合，轉往備選點。':'未會合，各隊續行。'),true)
 }
}
function coordinate(g,w,a){
 const ready=z=>z&&!z.lock&&!z.back&&!z.legacy&&z.player===w.player&&z.to===w.to&&!z.signal&&!z.standoff&&z.entryAt==null&&['attack','support'].includes(z.stance);
 Core.check(ready(w),'目前無法變更會合軍令');
 if(a.mode==='ahead'){delete w.marchGroup;return '先到先部署，不再等候'}
 const b=g.wars.find(z=>z.id===a.to);
 Core.check(ready(b)&&b!==w&&['together','split'].includes(a.mode),'請選同一目的地的軍團');
 Core.check(Number.isSafeInteger(a.hours)&&a.hours>=0&&a.hours<=min(floor(w.food/w.daily),floor(b.food/b.daily))*12,'等待時限超出軍糧');
 const id=b.marchGroup?.id??++g.state.serial;
 const team=g.wars.filter(z=>ready(z)&&(z===w||z===b||z.marchGroup?.id===id));
 if(a.points){
  Core.check(typeof a.points==='string'&&/^\d{1,5}_\d{1,5}(-\d{1,5}_\d{1,5})?$/.test(a.points),'會合座標有誤');
  const points=a.points.split('-').map(pair=>{const [x,y]=pair.split('_').map(n=>+n/100);Core.check(x<=100&&y<=100,'會合點超出輿圖');return {x,y}});
  for(const z of team){
   Core.check(!z.routeIds&&!fleetOf(z)[2]&&!z.withdraw,'遠援分段、重車或已有撤退預案時須留在官道');
   const plan=plotMarch(g,z,points);
   z.duration=plan.duration;z.track=plan.track;z.marks=plan.marks;z.arrival=max(z.start,g.day)+ceil(remaining(z)/12)-1
  }
 }
 const start=max(...team.map(z=>z.start),g.day);
 const travel=max(...team.map(z=>ceil(remaining(z)*(z.watch==='guard'?1.15:1))));
 for(const z of team){
  const journey=a.mode==='together'?travel+12*(start-max(g.day,z.start)):ceil(remaining(z)*(z.watch==='guard'?1.15:1));
  const days=ceil((journey+a.hours*(z.marks?.length||1)+z.duration)/12);
  Core.check(z.food>=days*z.daily&&z.fund>=days*z.wage,'第 '+z.id+' 軍缺少會合與返程糧餉')
 }
 for(const z of team){z.marchGroup={id,mode:a.mode,hours:a.hours,size:team.length,marks:z.marks};delete z.marks}
 return (a.mode==='together'?'同步同行':'分路會合')+' · '+team.map(z=>'第 '+z.id+' 軍').join('、')
}
function groupPace(g){
 const speeds=new Map(),groups=new Map();
 for(const w of g.wars)if(w.marchGroup?.mode==='together'&&!w.back){
  const id=w.marchGroup.id;
  if(!groups.has(id))groups.set(id,[]);
  groups.get(id).push(w)
 }
 for(const list of groups.values()){
  const waiting=list.some(z=>z.start>g.day||z.lock||z.rest||z.watch==='search'||z.standoff);
  const time=max(...list.map(z=>(z.marchGroup.marks?z.marchGroup.marks[0]-z.progress:remaining(z))*(z.watch==='guard'?1.15:1)));
  for(const z of list)speeds.set(z,waiting?0:(z.marchGroup.marks?z.marchGroup.marks[0]-z.progress:remaining(z))/max(1,time))
 }
 return speeds
}
function regroup(g,w,clock){
 const plan=w.marchGroup;if(!plan)return false;
 plan.arrived??=clock;
 const waiting=g.wars.some(b=>b!==w&&!b.back&&b.marchGroup?.id===plan.id&&remaining(b)>1e-8);
 if(!waiting||clock-plan.arrived>=plan.hours){delete w.marchGroup;return false}
 return true
}
function order(g,v,a,delivered=false){
 const w=g.wars.find(x=>x.player===v.id&&x.id===a.id&&!x.legacy);
 if(w?.routeIds&&!w.back)Core.check(['coordinate','control','retreat','withdraw','prepareExit','clearExit','guard','normal','search','support','chasePlan'].includes(a.op),'遠援途中只能變更會合、警戒或撤返軍令');
 if(a.op==='handover')return handOver(g,w,a);
 if(a.op==='coordinate'){Core.check(w,'軍團已離場');return coordinate(g,w,a)}
 if(a.op==='control'&&w?.lock){
  const battle=g.state.engagements?.find(b=>!b.convoy&&b.national&&b.armyId===w.id&&b.actor===v.id);
  Core.check(battle,'目前無可移交的戰場');
  battle.auto=w.auto=!w.auto;delete battle.skipping;
  return w.auto?'下個時辰交由武將指揮':'下個時辰親自接手'
 }
 if(w&&!w.lock&&!w.back&&!delivered&&w.start<g.day&&
    ['ambush','intercept','attack','scout','pursue','cordon','support','retreat','search','guard','normal'].includes(a.op)){
  if(a.op==='ambush')Core.check(!w.carts&&!heavyKit(w)&&trailOpen(g,w.from,w.to),'伏擊須有遮蔽且不能帶車隊或重械');
  if(a.op==='support')Core.check(g.towns[w.to].owner===w.owner,'目的地不是本國城鎮');
  w.pendingPost=postOrders(w,a)||null;
  w.signal=a.op;return '已發軍令 · '+(w.departTech?.M>=10?'0.9':'1')+' 時辰後送達'
 }
 if(w&&!w.lock&&['withdraw','prepareExit','clearExit'].includes(a.op)){
  if(a.op==='clearExit'){delete w.withdraw;return '已恢復原路撤返'}
  const plan=returnOrders(a)||{};
  if(a.op==='prepareExit'){
   Core.check(!w.back,'撤返中的隊伍請直接改令');
   withdrawal(g,arrivalColumn(w),plan);
   w.withdraw=plan;return '已記錄各梯隊主退路與備選退路'
  }
  return dispatchReturn(g,w,plan)
 }
 if(w?.back&&!w.lock&&['breakout','hold','divert'].includes(a.op)){
  Core.check(w.blockedBy&&roadGuard(g,w),'退路已變，部隊將按原令移動');
  if(a.op==='divert'){
   Core.check(!w.exit&&!w.routeIds,'分路後請用分路撤離重新指定出口');
   Core.check(g.towns[w.to].owner===w.owner,'另一端未由本國控制');
   Core.check(w.food>=ceil((w.duration-w.progress)/12)*w.daily&&w.fund>=ceil((w.duration-w.progress)/12)*w.wage,'改道糧餉不足');
   w.back=false;w.reinforce=true;w.stance='support';delete w.blockedBy;delete w.escapeOrder;
   w.start=g.day;w.arrival=g.day+max(0,ceil((w.duration-w.progress)/12)-1);
   return '已改道前往'+g.towns[w.to].name
  }
  w.escapeOrder=a.op;
  return a.op==='hold'?'原地守候，退路重開後續行':'下個時辰從受阻方向突圍'
 }
 if(w?.back&&!w.lock&&a.op==='supply')return dispatch(g,w,a.lane);
 Core.check(w&&!w.lock&&!w.back,'不是可調動的國軍');
 if(['guard','search','normal'].includes(a.op)){
  if(w.watch!==a.op)w.searched=0;
  w.watch=a.op;
  return a.op==='search'?'停止移動，一時辰後完成搜索':a.op==='guard'?'警戒行軍，耗時增加 15%':'恢復普通行軍'
 }
 if(a.op==='chasePlan'){
  Core.check(Number.isSafeInteger(a.hours)&&a.hours>=0&&a.hours<=floor(w.food/w.daily)*12,'追擊時限超出糧料');
  w.chasePlan=a.hours;return a.hours?'追擊上限 '+a.hours+' 時辰':'不主動追擊'
 }
 if(a.op==='supply')return dispatch(g,w,a.lane);
 if(a.op==='retreat'){retreat(g,w);return w.pausedReturn?'補給不足，已暫停撤離':w.exit?'已依預案分路撤返':'全軍沿原路撤返'}
 if(a.op==='control'){w.auto=!w.auto;return w.auto?'交付武將託管':'親自指揮下一場'}
 Core.check(['ambush','intercept','attack','scout','pursue','cordon','support'].includes(a.op),'無效軍令');
 if(a.op==='ambush')Core.check(!w.carts&&!heavyKit(w)&&trailOpen(g,w.from,w.to),'伏擊須有遮蔽且不能帶車隊');
 if(a.op==='support')Core.check(g.towns[w.to].owner===1,'只能增援本國城池');
 const post=postOrders(w,a);
 if(w.stance===a.op&&!w.standoff&&!post)return '軍令未變';
 if(w.reinforce&&a.op!=='support')Core.check(g.towns[w.to].owner===w.owner,'援軍目的地已易主，請先撤回');
 delete w.standoff;w.watch='normal';w.searched=0;
 delete w.marchGroup;
 liftCamp(w);w.stance=a.op;if(post)w.post=post;
 return '軍令已更新'
}
function location(g,w,p){
 if(w.track){
  const i=w.track.findIndex((z,i)=>i&&z.time>=p);
  if(i<0)return w.track.at(-1);
  const a=w.track[i-1],b=w.track[i],f=(p-a.time)/(b.time-a.time||1);
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
 }
 const a=g.towns[roadEnd(w)],b=g.towns[roadStart(w)],f=p/w.duration;
 return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
}
function point(g,w){
 if(w.track){const p=location(g,w,w.progress);w.x=p.x;w.y=p.y;return}
 const a=g.towns[roadEnd(w)],b=g.towns[roadStart(w)],f=w.progress/w.duration;
 w.x=a.x+(b.x-a.x)*f;w.y=a.y+(b.y-a.y)*f
}
// 以官道的一般步軍時辰為距離單位，按本時辰起點、終點共同求最早接觸。
function approach(g,a,b,before){
 if(a.track||b.track||![roadEnd(a),roadStart(a)].some(k=>k===roadEnd(b)||k===roadStart(b))){
  const offset=t=>{
   const at=w=>location(g,w,before.get(w)+(w.progress-before.get(w))*t),u=at(a),v=at(b);
   return [(u.x-v.x)*1.8,u.y-v.y]
  };
  const [x,y]=offset(0),[p,q]=offset(1),dx=p-x,dy=q-y;
  const t=max(0,min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1))),near=Math.hypot(x+dx*t,y+dy*t);
  if(near>2)return null;
  const u=location(g,a,before.get(a)+(a.progress-before.get(a))*t),v=location(g,b,before.get(b)+(b.progress-before.get(b))*t);
  if(near>.01&&Core.ground(g,u,v).some(z=>['water','cliff'].includes(z.kind)))return null;
  return {a,b,time:near<=.25?t:Infinity,near}
 }
 const a0=roadEnd(a),a1=roadStart(a),b0=roadEnd(b),b1=roadStart(b);
 const same=a0===b0&&a1===b1,opposite=a0===b1&&a1===b0;
 const shared=[a0,a1].find(x=>x===b0||x===b1);
 if(!shared)return null;
 const x=before.get(a),y=before.get(b);
 const leg=(w,p)=>roadDays(g,roadEnd(w),roadStart(w))*12*(roadEnd(w)===shared?p/w.duration:1-p/w.duration);
 const separation=(p,q)=>leg(a,p)+(same||opposite?-1:1)*leg(b,q);
 const d=separation(x,y),end=separation(a.progress,b.progress);
 const near=d*end<=0?0:min(Math.abs(d),Math.abs(end));
 const time=Math.abs(d)<=.25?0:near>.25?Infinity:(d-Math.sign(d)*.25)/(d-end);
 if(!!a.exit?.trail!==!!b.exit?.trail&&min(leg(a,x),leg(a,a.progress))>.25&&min(leg(b,y),leg(b,b.progress))>.25)return null;
 return {a,b,time,near,opposite}
}
function observeLine(g,observer,target,gap,clock){
 const land=Core.terrain(g,target.x,target.y,false),wood=land==='wood'||land==='hill',h=g.state.hour,night=h<4||h>9;
 const hidden=concealed(g,target);
 if(gap>.25&&Core.ground(g,observer,target).some(p=>p.kind==='cliff'||p.kind==='hill'&&land!=='hill'&&Core.terrain(g,observer.x,observer.y,false)!=='hill'))return;
 const radius=(observer.watch==='search'||observer.stance==='scout'?2:1)*(night?.65:1)*(wood?.65:1);
 if(gap>radius&&gap>.25)return;
 const approach=gap<=.25?2:0;
 const count=g.wars.filter(w=>w.owner===target.owner&&Math.hypot(w.x-target.x,w.y-target.y)<1e-6).reduce((s,w)=>s+w.men,0);
 const mission=observer.watch==='search'?(observer.searched?5:0):observer.watch==='guard'?2:observer.stance==='scout'?3:0;
 const eye=5+mission+(count>=10000?3:count>=1000?1:0)+(heavyKit(target)||fleetOf(target)[2]?2:0)+approach;
 const cover=5+(target.exit?.trail?4:wood?2:0)+(night?2:0)+(target.ready>=2?2:0);
 if(hidden&&eye<cover){
  if(cover-eye<=2&&observer.player>=0&&observer.alert!==target.id){
   observer.alert=target.id;
   Core.log(g,g.players[observer.player],g.towns[observer.from].name+'軍察覺沿路異常，可停步搜索。','event')
  }
  return
 }
 if(hidden){
  target.detected=clock;target.ready=0;
  if(target.post&&target.progress>=postPoint(target))target.exposed=true
 }
 if(observer.owner===1){
  const book=g.state.contacts??={},prev=book[target.id],sources=prev?.clock===clock?prev.sources:[];
  if(!sources.includes(observer.id))sources.push(observer.id);
  book[target.id]=target.contactReport={clock,x:target.x,y:target.y,sources,owner:target.owner,men:count,from:roadEnd(target),to:roadStart(target),fraction:target.progress/target.duration};
  for(const id in book)if(clock-book[id].clock>36)delete book[id]
 }
 return true
}
function finishColumn(g,m,b,r,won){
 const w=g.wars.find(z=>z.id===b.roadEnemy);
 Core.check(w?.lock,'敵軍已離場');
 w.lock=false;
 const camp=Core.fieldCamp(g,m);
 if(camp?.hp&&r.fenceHP){camp.hp=r.fenceHP[0];if(!camp.hp){delete camp.hp;camp.work=camp.hours=0}}
 if(w.palisade!=null&&r.fenceHP){
  w.fenceHP=r.fenceHP[1];if(!w.fenceHP){delete w.palisade;delete w.fenceHP}
 }
 const receiver=won?m:w;
 const fatal=Arsenal.fieldLoss(w,r.enemyLeft,receiver.spoils??={stock:{}},g.towns[w.from].district,g.day,won);
 loss(g,w,r.enemyLoss,fatal);w.ammo=r.ammoLeft[1];
 for(const [k,n] of Object.entries(r.damaged[1]))w.kit[k]=max(0,(w.kit[k]||0)-n);
 w.condition={morale:r.morale[1],arrows:r.shotsLeft[1],deployment:r.deployment[1]};
 w.ready=0;w.rest=1;m.separateUntil=g.day*12+g.state.hour+2;
 if(!w.men)release(g,w,g.towns[w.from]);else if(won)retreat(g,w)
}
function crossings(g,active,before,clock,available,meet){
 for(const v of g.players)for(const m of Core.armies(v)){
  if(!m.count||!Number.isFinite(m.x)||!Number.isFinite(m.y)||m.engaged)continue;
  for(const w of active)if(w.owner!==1&&war(g,1,w.owner)&&available(w)){
   const gap=Math.hypot((m.x-w.x)*1.8,m.y-w.y);
   if(gap>2)continue;
   const seen=observeLine(g,{id:'p'+v.id+'-'+m.id,player:v.id,owner:1,from:v.home,x:m.x,y:m.y,watch:m.stop?.arrived?'guard':'normal'},w,gap,clock);
   if(gap>.25||w.back||m.back||m.separateUntil>=clock||!m.route||!g.resolving||!shouldEngage(w,m,true))continue;
   Core.engageColumn(g,v,m,w,!seen&&concealed(g,w));break
  }
 }
 const events=[];
 for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
  const a=active[i],b=active[j];
  if(a.owner===b.owner||!war(g,a.owner,b.owner))continue;
  const event=approach(g,a,b,before);if(event)events.push(event)
 }
 events.sort((p,q)=>p.time-q.time||p.a.id-q.a.id||p.b.id-q.b.id);
 for(const {a,b,near,time} of events){
  if(!available(a)||!available(b))continue;
  const seesA=observeLine(g,b,a,near,clock),seesB=observeLine(g,a,b,near,clock);
  for(const [hunter,target,seen] of [[a,b,seesB],[b,a,seesA]]){
   if(hunter.back||hunter.lock||!seen||hunter.stance!=='intercept'||!hunter.ready||!shouldEngage(hunter,target,true))continue;
   if(!hunter.quarry||hunter.quarry.until<clock||hunter.quarry.id===target.id)hunter.quarry={id:target.id,until:clock+2}
  }
  if(!Number.isFinite(time)||a.blockedBy||b.blockedBy||a.back&&b.back)continue;
  const evade=(z,foe,seen)=>{
   if(!seen||foe.detected!==clock||z.carts||heavyKit(z)||z.back||!['scout','support'].includes(z.stance)||!trailOpen(g,roadEnd(z),roadStart(z)))return false;
   if(z.food<z.daily*(ceil(remaining(z)/12)+1))return false;
   z.bypass=foe.id;z.bypassUntil=clock+2;z.rest=1;
   notice(g,'第 '+z.id+' 軍識破伏兵，繞山徑避開截擊。',z.owner===1);return true
  };
  if(a.bypass===b.id&&a.bypassUntil>=clock||b.bypass===a.id&&b.bypassUntil>=clock||evade(a,b,seesB)||evade(b,a,seesA))continue;
  const evading=w=>w.back&&!w.pausedReturn&&!w.exit?.hold;
  if(evading(a)&&!['intercept','ambush','pursue'].includes(b.stance)||evading(b)&&!['intercept','ambush','pursue'].includes(a.stance))continue;
  const goA=shouldEngage(a,b,seesB)&&(!a.quarry||a.quarry.until<clock||a.quarry.id===b.id),goB=shouldEngage(b,a,seesA)&&(!b.quarry||b.quarry.until<clock||b.quarry.id===a.id);
  if(!goA&&!goB||concealed(g,a)&&!seesA&&!goA||concealed(g,b)&&!seesB&&!goB)continue;
  if(a.standoff&&a.opponent===b.id||b.standoff&&b.opponent===a.id)continue;
  if(a.disengage===b.id&&clock<=a.separateUntil||b.disengage===a.id&&clock<=b.separateUntil)continue;
  for(const w of [a,b]){
   w.progress=before.get(w)+(w.progress-before.get(w))*time;
   if(w.progress<w.duration){delete w.entryAt;delete w.carry}
   point(g,w)
  }
  meet(a,b,time)
 }
}
function contact(g,a,b,time=0){
 const manual=w=>w.player>=0&&!w.auto;
 if(manual(b))[a,b]=[b,a];
 const ready=x=>concealed(g,x)&&x.detected!==g.day*12+g.state.hour;
 const ambush=ready(a,b)?1:ready(b,a)?2:0;
 const side=w=>({...Arsenal.field(w),doctrine:w.departTech,name:g.towns[w.from].name+'軍',banner:Data.realms[w.owner][0],skill:72,morale:80,...w.condition,kit:{...w.kit}});
 const cfg={rules:3,formation:2,mode:'field',name:a.blockedBy===b.id||b.blockedBy===a.id?'退路突圍':ambush?'伏擊戰':'道路截擊',seed:((a.id*41+b.id*79+g.day)>>>0)||1,
  own:side(a),enemy:side(b),ambush,alert:[a.watch==='guard',b.watch==='guard'],...(a.palisade!=null||b.palisade!=null?{palisades:[a.palisade??-1,b.palisade??-1],fenceHP:[a.fenceHP??30,b.fenceHP??30]}:{})};
 if(manual(a)||g.resolving){
  for(const z of g.wars){
   if(z===a||z===b||z.lock||z.back||z.legacy||z.start>g.day||!z.men||z.rest||z.standoff||z.entryAt!=null||z.sortie)continue;
   const lead=z.owner===a.owner?a:z.owner===b.owner?b:null;
   if(!lead||lead.back||Math.hypot(z.x-lead.x,z.y-lead.y)>.25||!!z.exit?.trail!==!!lead.exit?.trail)continue;
   if(!shouldEngage(z,lead===a?b:a,true)&&z.stance!=='support')continue;
   const src=g.towns[roadEnd(z)],dest=g.towns[roadStart(lead)],orig=g.towns[roadEnd(lead)];
   const side=(dest.x-orig.x)*(src.y-orig.y)-(dest.y-orig.y)*(src.x-orig.x);
   z.lock=true;
   (cfg.reinforcements??=[]).push({attack:lead===a,id:z.id,actor:manual(z)?z.player:-1,after:0,from:src.id,lane:side<0?0:side>0?2:1,force:{...Arsenal.field(z),...z.condition}})
  }
  delete a.signal;delete b.signal;delete a.pendingPost;delete b.pendingPost;
  a.lock=b.lock=true;
  const queue=time>0?(g.state.engagements??=[]):g.battles;
  queue.push({id:++g.serial,national:true,auto:!manual(a),timed:true,started:g.day,field:b.id,actor:a.player,player:a.player,armyId:a.id,target:a.to,hero:-1,config:cfg,hour:g.state.hour});
  const participant=cfg.reinforcements?.find(x=>x.attack&&x.actor>=0);
  if(!manual(a)&&participant){queue.at(-1).actor=participant.actor;queue.at(-1).auto=false}
  if(manual(a))Core.log(g,g.players[a.player],cfg.name+'，兩軍在路上相遇。','event')
 }else field(g,a,b.id,cfg,[])
}
function field(g,a,id,cfg,orders,final){
 const b=g.wars.find(w=>w.id===id);Core.check(b,'敵軍已離場');
 const r=final||Battle.simulate(structuredClone(cfg),orders);
 a.lock=b.lock=false;
 const combined=[false,false];
 if(cfg.reinforcements?.length){
  for(const [i,lead] of [a,b].entries()){
   const party=cfg.reinforcements.filter(x=>x.attack===!i);
   if(!party.length)continue;
   const win=r.outcome===(i?'loss':'win'),lost=r.outcome!=='draw'&&!win,foe=i?a:b;
   const view={...r,ownLeft:i?r.enemyLeft:r.ownLeft,ammoLeft:[r.ammoLeft[i]],morale:[r.morale[i]],shotsLeft:[r.shotsLeft[i]],outcome:lost?'loss':win?'win':'draw'};
   const temp={...cfg,own:i?cfg.enemy:cfg.own,reinforcements:party.map(x=>({...x,attack:true}))};
   const units=splitAttack(g,lead,temp,view,!lost,orders,foe.spoils??={stock:{}},cfg);
   combined[i]=units.length>0;
   r.ammoLeft[i]=view.ammoLeft[0];if(i)r.enemyLeft=view.ownLeft;else r.ownLeft=view.ownLeft;
   for(const z of units){
    if(!z.men)release(g,z,g.towns[z.from]);
    else if(lost)retreat(g,z);
    else{z.rest=1;z.disengage=foe.id;z.separateUntil=g.day*12+g.state.hour+1}
   }
  }
 }
 for(const [i,w] of [a,b].entries()){
  const to=r.outcome==='draw'?w:r.outcome==='win'?a:b;
  const n=Arsenal.fieldLoss(w,i?r.enemyLeft:r.ownLeft,to.spoils??={stock:{}},g.towns[w.from].district,g.day,to!==w);
  loss(g,w,w.men-Core.count(i?r.enemyLeft:r.ownLeft),n);
  if(w.player>=0)League.stat(g,g.players[w.player],'loss',i?r.ownLoss:r.enemyLoss,i?a.owner:b.owner);
  w.ammo=r.ammoLeft[i]
 }

 const desc=cfg.name+'，'+Data.realms[a.owner]+'減員 '+r.ownLoss+'、'+Data.realms[b.owner]+'減員 '+r.enemyLoss+'。';
 const v=g.players[a.player];
 if(v){
  League.log(g,v.name+' · '+desc,b.owner);
  Core.keepReport(v,{day:g.day,battle:a.id,actor:a.player,config:cfg,orders:structuredClone(orders),desc});
  g.state.reports[v.id]={day:g.day,start:g.state.hour,rounds:r.rounds,hours:ceil(r.rounds/20),target:a.to}
 }
 const stopper=a.blockedBy===b.id?b:b.blockedBy===a.id?a:null;
 for(const [i,w] of [a,b].entries()){
  for(const [k,n] of Object.entries(r.damaged[i]))w.kit[k]=max(0,(w.kit[k]||0)-n);
  if(!w.men){release(g,w,g.towns[w.from]);continue}
  w.condition={deployment:combined[i]?undefined:r.deployment?.[i],morale:r.morale[i],arrows:r.shotsLeft[i]};
  if(w.palisade!=null&&r.fenceHP){
   const camp=Core.fieldCamp(g,w);if(camp&&camp.lane!=null){camp.hp=r.fenceHP[i];if(!camp.hp){delete camp.hp;camp.work=camp.hours=0}}
   if(r.fenceHP[i]>0)w.fenceHP=r.fenceHP[i];
   else{delete w.palisade;delete w.fenceHP}
  }
  w.ready=0;
  if(w.blockedBy===(i?a:b).id){
   delete w.escapeOrder;
   if((i?r.outcome==='loss':r.outcome==='win')||!(i?a:b).men)delete w.blockedBy;
   w.rest=final?Number(r.rounds===80):max(1,ceil(r.rounds/20));continue
  }
  if(w===stopper&&(r.outcome==='draw'||(i?r.outcome!=='win':r.outcome==='win'))){
   delete w.worksite;w.ready=1;w.rest=final?Number(r.rounds===80):max(1,ceil(r.rounds/20));
   continue
  }
  if(r.rounds===80&&r.outcome==='draw')w.rest=1;
  if(r.rounds===80&&r.outcome==='draw'&&!w.back&&w.player>=0&&!w.auto){
   w.opponent=(i?a:b).id;w.rest=1;w.standoff=true;continue
  }
  if(!w.back&&r.outcome!=='draw'&&(i?r.outcome==='win':r.outcome==='loss'))w.rout=2;
  if(r.outcome==='draw'||(i===0?r.outcome!=='win':r.outcome==='win')||w.back||w.defensive){battleExit(g,w,r.sections?.[i]);retreat(g,w)}
  else{
   liftCamp(w);w.stance=w.reinforce||w.stance==='support'?'support':w.stance==='pursue'?'pursue':'attack';w.rest=final?Number(r.rounds===80):max(1,ceil(r.rounds/20));
   const pursue=!w.reinforce&&w.stance!=='support'&&(i?a:b).men>0&&w.food>=w.daily*(ceil(w.progress/12)+1)&&w.fund>=w.wage&&w.chasePlan!==0;
   if(pursue&&w.stance!=='pursue')w.resumeStance=w.stance;
   w.chase=pursue?(w.chasePlan??2):0;
   w.disengage=(i?a:b).id;w.separateUntil=g.day*12+g.state.hour+1;
   if(w.chase)w.stance='pursue'
  }
 }
 notice(g,desc,a.owner===1||b.owner===1);return desc
}
function hour(g,h){
 // 先接收上一時辰已到達的援軍，再處理這一時辰的行動。失守的城不會被援軍自動攻擊。
 const clock=g.day*12+h;
 for(const [id,r] of Object.entries(g.state.contacts||{}))if(clock-r.clock>36)delete g.state.contacts[id];
 for(const w of [...g.wars]){
  if(w.entryAt==null||w.entryAt>clock||w.lock||w.back)continue;
  const t=g.towns[w.to];
  if(t.owner!==w.owner){retreat(g,w);continue}
  if(g.wars.some(b=>b!==w&&b.cordon&&!b.back&&b.to===w.to&&roadEnd(b)===roadEnd(w)&&war(g,b.owner,w.owner)))continue;
  if(stageRelief(g,t,w))continue;
  if(!engaged(g,w.to))release(g,w,t)
 }
 const active=[],before=new Map(g.wars.map(w=>[w,w.progress]));
 const speeds=groupPace(g);
 const fleeingAtStart=new Set(g.wars.filter(w=>w.rout&&w.back).map(w=>w.id));
 const signals=activeOrders(g);
 const resting=new Set();
 for(const w of [...g.wars]){
  if(w.lock){
   if(h===1&&!w.legacy&&w.start<=g.day){w.food=max(0,w.food-w.daily);w.fund=max(0,w.fund-w.wage)}
   continue
  }
  if(w.legacy){
   if(h===12&&w.arrival<=g.day){w.food=0;siege(g,w)}
   continue
  }
  if(w.start>g.day)continue;
  if(w.sortie&&!w.back&&!g.wars.some(z=>z.id===w.sortie&&z.cordon&&!z.back&&war(g,w.owner,z.owner))){retreat(g,w);continue}
  if(h===1){
   if(w.player>=0){
    const reserve=ceil(w.progress/12)+1,days=min(floor(w.food/w.daily),floor(w.fund/w.wage)),level=days<=reserve?2:days<=reserve+1?1:0;
    if(level>(w.supplyAlert||0))Core.log(g,g.players[w.player],'第 '+w.id+' 軍 · '+(level===2?'糧餉已達撤返底線':'請留意返程糧餉'),level===2?'bad':'info','army');
    w.supplyAlert=level
   }
   if((w.food<w.daily||w.fund<w.wage)&&!w.back){retreat(g,w);continue}
   w.food=max(0,w.food-w.daily);w.fund=max(0,w.fund-w.wage);
   if(!w.back&&w.food<(ceil(w.progress/12)+1)*w.daily){retreat(g,w);continue}
  }
  if(!w.back&&w.post?.hours&&w.post.since!=null&&clock-w.post.since>=w.post.hours)missPost(g,w);
  if(w.rest){w.rest--;resting.add(w);active.push(w);continue}
  if(!w.back&&(w.standoff||w.watch==='search')){
   if(w.watch==='search')w.searched=1;
   active.push(w);continue
  }
  if(w.back){
   if(w.pausedReturn||w.exit?.hold){stationed(g,w);active.push(w);continue}
   const end=roadEnd(w);
   if(g.towns[end].owner!==w.owner||fleetOf(w)[2]&&!Voyages.road(g,roadStart(w),end)){
    if(w.progress>=w.duration-1e-7&&!w.withdraw){
     const candidates=routesOut(g,w,fleetOf(w)[2]?'cart3':'cart1').filter(r=>r.k!=='hold'&&r.k!=='home'&&
       !g.wars.some(z=>z!==w&&!z.back&&z.cordon&&z.to===r.end&&war(g,z.owner,w.owner))).sort((a,b)=>a.hours-b.hours);
     const safe=candidates[0];
     if(safe){
      const orders=Object.fromEntries(categories(w).map(([k])=>[k,safe.k]));
      try{const parts=withdrawal(g,w,orders);dispatchReturn(g,w,orders,parts);notice(g,'原路失守，改往'+g.towns[safe.end].name+'接應。',w.owner===1);continue}catch{}
     }
    }
    if(fallbackExit(g,w))continue;
    w.pausedReturn=true;
    notice(g,g.towns[w.from].name+'軍撤離方向已失守或重車無法通行，原地待命。',w.owner===1);
    active.push(w);continue
   }
   const guard=roadGuard(g,w);
   if(guard){
    if(w.blockedBy!==guard.id){
     if(!w.alternate&&!w.carts&&!heavyKit(w)&&!w.wounded&&!w.track&&!w.exit?.trail&&trailOpen(g,roadEnd(w),roadStart(w))){
      const plan=Object.fromEntries(categories(w).map(([k])=>[k,'trail']));
      try{const parts=withdrawal(g,w,plan);dispatchReturn(g,w,plan,parts);notice(g,'退路受阻，輕軍改走山徑。',w.owner===1);continue}catch{}
     }
     w.blockedBy=guard.id;delete w.escapeOrder;
     if(fallbackExit(g,w))continue;
     if(w.player>=0)Core.log(g,g.players[w.player],g.towns[w.from].name+'軍退路受阻，可從國戰軍團選擇突圍或待援。','event')
    }
    active.push(w);continue
   }
   delete w.blockedBy;delete w.escapeOrder
  }
  if(w.entryAt!=null){active.push(w);continue}
  if(!w.back&&(w.routeIds||w.reinforce)&&(g.towns[w.to].owner!==w.owner||g.towns[roadStart(w)].owner!==w.owner||fleetOf(w)[2]&&!Voyages.road(g,roadEnd(w),roadStart(w)))){
   retreat(g,w);notice(g,'遠援前路中斷，返回上一處接應城。',w.owner===1);active.push(w);continue
  }
  if(w.marchGroup?.marks&&w.progress>=w.marchGroup.marks[0]-1e-7){stationed(g,w);active.push(w);continue}
  if(!w.back&&w.stance==='scout'&&w.player>=0&&w.progress+12>=w.duration)Core.observe(g,g.players[w.player],w.to,3);
  if(!w.back&&['ambush','intercept'].includes(w.stance)&&w.progress>=postPoint(w)-1e-7){if(w.post)w.post.since??=clock;stationed(g,w);active.push(w);continue}
  if(!w.back&&w.stance==='cordon'&&w.progress>=w.duration-1.5){w.cordon=true;stationed(g,w);active.push(w);continue}
  let pace=w.back?1:speeds.get(w)??(w.watch==='guard'?1/1.15:1);
  if(w.back&&w.rout>0){pace=.8;w.rout--}
  if(!w.back&&w.chase){
   if(w.separateUntil>=clock){active.push(w);continue}
   const fleeing=g.wars.find(x=>x.id===w.disengage&&x.back&&fleeingAtStart.has(x.id));
   if(!fleeing||Core.ground(g,w,fleeing).some(p=>p.kind==='cliff')||Math.hypot(w.x-fleeing.x,w.y-fleeing.y)>3||w.food<w.daily){w.chase=1;pace=0}
   else if(fleeing&&w.departTech?.Q>=9&&Arsenal.units(w.arm).cav===w.men&&!w.carts)pace*=1.12;
   if(fleeing&&pace&&w.track&&w.chase>0&&!w.routeIds&&Math.hypot(w.x-fleeing.x,w.y-fleeing.y)>.25){
    try{
     const plan=plotMarch(g,w,[{x:fleeing.x,y:fleeing.y}]);
     if(plan.duration-w.progress<=w.food/w.daily*12){w.track=plan.track;w.duration=plan.duration}
    }catch{w.chase=1;pace=0}
   }
   if(!--w.chase)w.endChase=true
  }
  const waiting=signals.get(w);
  if(waiting)pace*=waiting.delay;
  const stop=!w.back&&['intercept','ambush'].includes(w.stance)?max(w.progress,postPoint(w)):w.marchGroup?.marks?.[0]??w.duration;
  if(w.carry&&!w.back){pace+=w.carry;delete w.carry}
  if(!w.back&&w.routeIds?.length>2)w.carry=max(0,w.progress+pace-stop);
  if(pace>0&&w.ready&&!w.post)liftCamp(w);
  w.progress=min(stop,max(0,w.progress+(w.back?-pace:pace)));if(Math.abs(w.progress-stop)<1e-8)w.progress=stop;point(g,w);active.push(w)
 }
 const occupied=new Set();
 const available=w=>g.wars.includes(w)&&!occupied.has(w)&&!w.lock&&!w.rest;
 function meet(a,b,time=0){occupied.add(a);occupied.add(b);contact(g,a,b,time)}
 crossings(g,active,before,clock,available,meet);
 convoyHour(g,active,before,available,clock);
  rallyHour(g,clock);
 // 先確認入口的攔截戰與增援抵達，再為同時辰的攻城編列援軍。
 active.sort((a,b)=>Number(b.reinforce||b.stance==='support')-Number(a.reinforce||a.stance==='support'));
 for(const w of active){
   if(available(w))Core.occupyCamp(g,w,location(g,w,before.get(w)));
  if(available(w)&&!resting.has(w))salvage(g,w,before.get(w));
  if(w.back&&w.blockedBy&&available(w)){
   const guard=roadGuard(g,w);
   if(guard&&available(guard)&&(w.auto||w.player<0||w.escapeOrder==='breakout'||w.food<w.daily||w.fund<w.wage))meet(w,guard);
   continue
  }
  if(w.back&&available(w)&&!w.pausedReturn&&!w.exit?.hold&&w.progress>0){
   const host=g.wars.find(z=>z!==w&&z.owner===w.owner&&!z.lock&&z.ready>=2&&z.men&&
    (Math.hypot(z.x-w.x,z.y-w.y)<1e-6||Number.isFinite(approach(g,w,z,before)?.time)));
   if(host&&w.food<w.daily){
    const give=min(max(0,host.food-host.daily*(ceil(host.progress/12)+1)),campSpace(w),w.daily-w.food);
    if(give){host.food-=give;w.food+=give;notice(g,'第 '+host.id+' 軍沿途接應第 '+w.id+' 軍，交付 '+give+' 糧。',w.owner===1)}
   }
  }
  if(w.back&&available(w)&&!w.pausedReturn&&!w.exit?.hold&&w.progress<=0){
   release(g,w,g.towns[roadEnd(w)]);continue
  }
  if(w.exposed){delete w.exposed;if(available(w)&&!w.back&&w.stance==='ambush'){missPost(g,w);continue}}
  if(resting.has(w)||w.back||!available(w)||w.standoff||w.watch==='search')continue;
   if(w.endChase){delete w.endChase;if(w.resumeStance){w.stance=w.resumeStance;delete w.resumeStance;w.rest=1}else retreat(g,w);continue}
  const relief=w.reinforce||w.stance==='support';
  const blocker=relief&&w.progress>=w.duration-1.5&&g.wars.find(b=>b!==w&&!b.back&&b.cordon&&b.to===roadStart(w)&&roadEnd(b)===roadEnd(w)&&war(g,w.owner,b.owner));
  if(blocker){if(available(blocker)&&!resting.has(blocker))meet(w,blocker);continue}
  if(w.post&&['ambush','intercept'].includes(w.stance))continue;
  if(w.progress>=w.duration){
   if(w.routeIds?.length>2){
    if(engaged(g,roadStart(w))){w.carry=0;w.arrival=max(w.arrival,g.day+1);continue}
    w.routeIds.shift();w.stages.shift();w.duration=w.stages[0];w.progress=0;
    point(g,w);continue
   }
   if(regroup(g,w,clock))continue;
   w.progress=w.duration;point(g,w);
   if(relief){
    if(g.towns[w.to].owner!==w.owner)retreat(g,w);
    else w.entryAt??=clock+1;
    continue
   }
   if(engaged(g,w.to)){if(!joinAttack(g,w))w.arrival=g.day+1;continue}
   siege(g,w)
  }
 }
 deliverOrders(g,signals,before);
}
function activeOrders(g){
 const signals=new Map();
 for(const w of g.wars)if(w.signal&&!w.lock&&!w.back&&w.start<=g.day){
  signals.set(w,{op:w.signal,post:w.pendingPost,delay:w.departTech?.M>=10?.9:1})
 }
 return signals
}
function deliverOrders(g,signals,before){
 for(const [w,{op,post,delay}] of signals){
  delete w.signal;delete w.pendingPost;
  if(!g.wars.includes(w)||w.lock||w.back||w.entryAt!=null||!g.players[w.player])continue;
  try{
   order(g,g.players[w.player],{id:w.id,op,...post},true);
   if(delay<1&&w.watch!=='search'&&!w.rest&&!w.exit&&!w.post&&w.progress<w.duration&&
      (!w.ready||w.back)&&!w.cordon){
    const pace=w.back?-1:w.watch==='guard'?1/1.15:1;
    w.progress=min(w.duration,max(0,w.progress+(1-delay)*pace));point(g,w)
   }
  }catch(e){Core.log(g,g.players[w.player],'軍令未能執行 · '+e.message,'event')}
 }
}

// 每批商隊在原籍鎖定領隊、護衛、車夫與車牛。回程才釋放。
function defend(g){
 // 優先支援議定的防守城池。
 const need=w=>g.towns[w.to]?.owner===1?League.priority(g,'war',g.towns[w.to]):0;
 for(const w of [...g.wars].sort((a,b)=>need(b)-need(a))){
  const t=g.towns[w.to];
  if(w.cordon&&!w.back&&!w.lock&&w.owner!==t.owner&&war(g,t.owner,w.owner)&&!used(g,t.id)&&!engaged(g,t.id)){
   const n=min(t.men-guard(g,t),w.men),dst=g.towns[roadEnd(w)];
   if(n>0&&n>=w.men*.65&&dst.owner===w.owner&&!plan(g,t,dst,n,null,true).why.length){
    mobilize(g,null,t,dst,n,true,0,null,null,true);
    const z=g.wars.at(-1);z.start=g.day+1;z.defensive=true;z.sortie=w.id;z.stance='attack';
    notice(g,t.name+'派出 '+n+' 人解圍，城內留守 '+t.men+' 人。',t.owner===1||w.owner===1)
   }
   continue
  }
  if(w.back||w.reinforce||w.legacy||w.owner===t.owner||w.arrival<=g.day||w.men<t.men||w.defensive)continue;
  if(w.player>=0&&!used(g,t.id)&&g.day>120&&war(g,t.owner,w.owner)){
   const intercept=min(w.men,t.men-guard(g,t)+t.levies);
   if(intercept>0&&intercept>=w.men*.65&&!plan(g,t,g.towns[w.from],intercept).why.length){
    mobilize(g,null,t,g.towns[w.from],intercept);
    const counter=g.wars.at(-1);
    counter.defensive=true;counter.stance='intercept';
    if(!counter.reserve){counter.start=g.day+1;counter.arrival=counter.start+ceil(counter.duration/12)-1}
    continue
   }
  }
  const fronts=g.wars.filter(x=>x.reinforce&&x.to===t.id&&!x.back);
  if(fronts.length||!g.state.nations[t.owner].active)continue;
  const from=links(t.id).map(id=>g.towns[id]).filter(x=>x.owner===t.owner&&!used(g,x.id)).sort((a,b)=>b.men-a.men);
  for(const a of from){
   const n=min(max(1,w.men-t.men+1),a.men-guard(g,a)),q=plan(g,a,t,n);
   if(n<1||q.why.length||g.day+q.d>=w.arrival)continue;
   mobilize(g,null,a,t,n);
   const aid=g.wars.at(-1);aid.start=g.day+1;aid.arrival=g.day+q.d;break
  }
 }
}
function routes(g){
 const s=g.state;
 for(const c of s.convoys){
  if(!c.n||!c.days||c.due<g.day)continue;
  const start=c.back?c.to:c.from,end=c.back?c.from:c.to;
  const path=Core.path(start,end),d=Core.dist(g,start,end),hi=d*(1-(c.due-g.day)/c.days),lo=hi-d/c.days;
  let offset=0;
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j],span=Core.dist(g,a,b);
   const w=g.wars.find(z=>{
    if(z.lock||z.back||!z.ready||!z.men||z.raided===g.day||!war(g,z.owner,c.owner)||!['ambush','intercept'].includes(z.stance))return false;
    const f=z.progress/z.duration,u=roadEnd(z),v=roadStart(z),p=offset+span*(u===a&&v===b?f:u===b&&v===a?1-f:Infinity);
    return p>lo&&p<=hi
   });
   offset+=span;if(!w)continue;
   w.raided=g.day;
   const guards=max(0,(c.fleet?.people||0)-(c.fleet?.carts||0)-1);
   if(guardCaravan(g,w,c,max(0,guards-(c.injured||0)))){notice(g,'行商護衛成功突圍。',c.owner===1);break}
   const n=min(c.n,floor(campSpace(w)/max(1,Trade.weight(c.k))));
   if(n){
    const loot=w.spoils??={stock:{}};
    if(c.lots){
     const stock={stock:{[c.k]:c.n},lots:{[c.k]:c.lots}};
     Industry.move(stock,loot,c.k,n);c.lots=Industry.distribution(stock,c.k)
    }else Industry.put(loot,c.k,n);
    c.n-=n;notice(g,'行商遭截，第 '+w.id+' 軍奪取 '+n+' 件物資。',w.owner===1||c.owner===1)
   }
   break
  }
 }
 for(const c of [...s.convoys])if(c.due<=g.day){
  const a=g.towns[c.from],b=g.towns[c.to],p=a.district;
  if(c.back){
   Nation.home(p,c.fleet||{ox:1,carts:1,people:3});
   if(c.n)receive(p,c);
   s.convoys.splice(s.convoys.indexOf(c),1);continue
  }
  if(a.owner===c.owner&&b.owner===c.buyer&&open(g,b.id,a.id,a.owner)&&!(g.testing&&s.blocked)){
   const cost=c.n*(c.price||Data.items[c.k].basePrice);
   if(b.district.gold>=cost&&Nation.space(b.district)>=c.n){
    b.district.gold-=cost;p.gold+=cost;
    const d=b.district,key='N'+a.owner;
    receive(d,c);d.sales[key]=(d.sales[key]||0)+cost;d.used[key]=(d.used[key]||0)+cost;
    c.n=0
   }
  }
  c.back=true;c.due=g.day+c.days
 }
 if(g.day%7===0)matchFreight(g)
}
// 產區每週提交缺額。先扣已有存量與未到貨訂單，再比較通行、路程及實際車隊成本。
function targets(g,t){
 const p=t.district,goals=Arsenal.demand(t),day=(g.day-1)%120+1;
 const frontier=links(t.id).some(id=>g.towns[id].owner!==t.owner);
 const war=frontier&&links(t.id).some(id=>g.towns[id].owner&&closed(g,t.owner,g.towns[id].owner));
 const add=(k,n)=>goals[k]=max(goals[k]||0,ceil(n));
 for(const [k,n] of Object.entries({...goals})){
  if(war)goals[k]*=2;
  for(const [id,q] of Object.entries(Data.items[k].req||{}))add(id,n*q)
 }
 for(const k of keys(t.mills))for(const [id,q] of Object.entries(Data.items[k].req||{}))add(id,q*p.slots/3);
 for(const k of t.shortage)add(k,p.pop*6/Data.items[k].basePrice);
 add('rice',max(30,day<90?90-day+12:day===90?120:210-day)*p.pop+max(0,t.men*(war?90:30)-t.grain));
 add('wood',Village.fuelNeed(p,p.pop)*max(0,min(30,120-day))+2*p.pop);
 add('stone',p.pop);add('iron_ore',p.slots*3);add('coal',p.slots);
 return goals
}
function quantity(p,k){return k==='rice'?p.food:k==='wood'?p.wood:p.stock[k]||0}
function receive(p,c){
 if(c.k==='rice')p.food+=c.n;
 else if(c.k==='wood')p.wood+=c.n;
 else Industry.add(p,c.k,c.lots||[0,c.n,0,0,0,0])
}
function matchFreight(g){
 const s=g.state,towns=Nation.cities(g),needs={},book={},reserved={},offers={};
 for(const c of s.convoys)if(!c.back){
  const row=book[c.to]??={};row[c.k]=(row[c.k]||0)+c.n;
  reserved[c.to]=(reserved[c.to]||0)+c.n*(c.price||Data.items[c.k].basePrice)
 }
 for(const t of towns){
  const p=t.district,row=needs[t.id]=targets(g,t);
  for(const k of new Set([...keys(p.stock),'rice','wood'])){
   const hold=k==='rice'?max(Nation.reserve(g,t),row[k]):row[k]||0;
   const n=quantity(p,k)-hold;
   if(n>0)(offers[k]??=[]).push({t,n})
  }
 }
 const bids=[];
 for(const b of towns){
  const d=b.district,budget=d.gold-(reserved[b.id]||0)-d.pop*12;
  if(budget<=0||sieged(g,b.id))continue;
  for(const [k,target] of Object.entries(needs[b.id])){
   const missing=target-quantity(d,k)-(book[b.id]?.[k]||0);
   if(missing<=0||!offers[k])continue;
   const urgent=k==='rice'&&d.food<45*d.pop||k==='wood'&&g.day%120>70||Data.items[k].workshop&&d.train===0&&b.levies<b.cap;
   const base=Data.items[k].basePrice,weight=Trade.weight(k);
   for(const {t,n} of offers[k]){
    const p=t.district;
    if(t===b||!p.cart||!p.ox||used(g,t.id)||s.convoys.some(c=>c.from===t.id))continue;
    const days=Core.dist(g,t.id,b.id);
    if(days>(urgent?25:13)||!open(g,b.id,t.id,t.owner))continue;
    const order=min(n,missing,floor(budget/base),max(0,Nation.space(d)));
    if(!order)continue;
    const fleet=Nation.freight(g,t,b.id,days,order*weight);
    if(!fleet)continue;
    const q=min(order,floor(fleet.cap/weight),k==='rice'?n-fleet.food:Infinity);if(q<=0)continue;
    const price=max(1,round(base*(1-.06*heritage(t.owner,k)+.1*missing/target))+ceil(fleet.fee/q));
    if(price*q>budget||price>base*(urgent?3:1.6))continue;
    // 以欠量、到岸單價與到貨時間排序；同價優先較近供應地。
    const score=(urgent?4:1)*(missing/target)*base/price/(1+days*.06)*(1+.05*heritage(t.owner,k));
    const bonus=(t.owner===1?League.priority(g,'trade',b,k,t.id):0)
      +(b.owner===1?League.priority(g,'trade',t,k,b.id)+League.priority(g,'make',b,k):0);
    bids.push({t,b,k,n:q,price,days,fleet,score:score*(1+bonus)})
   }
  }
 }
 const picked=new Set(),filled=new Set(),space={};
 for(const {t,b,k,n,price,days,fleet} of bids.sort((a,b)=>b.score-a.score||a.days-b.days)){
  const p=t.district,id=b.id+'-'+k;
  if(picked.has(t.id)||filled.has(id)||b.district.gold-(reserved[b.id]||0)<price*n||
     (space[b.id]??=Nation.space(b.district))<n||p.gold-(reserved[t.id]||0)<fleet.fee)continue;
  if(k==='rice'&&p.food-fleet.food-n<Nation.reserve(g,t))continue;
  const lots=k==='rice'||k==='wood'?null:Industry.take(p,k,n);
  if(k==='rice')p.food-=n;else if(k==='wood')Nation.draw(p,k,n);
  Nation.depart(p,fleet);reserved[b.id]=(reserved[b.id]||0)+price*n;space[b.id]-=n;
  picked.add(t.id);filled.add(id);
  s.convoys.push({fleet,lots,from:t.id,to:b.id,owner:t.owner,buyer:b.owner,k,n,price,days,due:g.day+days})
 }
}
function condition(g,i){
 const towns=own(g,i),people=towns.reduce((a,t)=>a+t.district.pop,0);
 const strain=round(towns.reduce((a,t)=>a+t.district.pop*(t.district.strain||0),0)/max(1,people));
 return {cities:towns.length,strain}
}
function close(g){
 const s=g.state;
 unload(g);routes(g);seats(g);
 if(g.day%30===0){
  League.resolve(g);
  for(const t of Nation.cities(g))influence(g,t);
  for(const t of Nation.cities(g))peaceful(g,t);
  seats(g)
 }
 diplomacy(g);
 if(g.day%30===0||g.testing&&g.testWar){delete g.testWar;strategy(g)}
 defend(g);Council.close(g);s.day=g.day;s.hour=0
}
// 同時接戰時，輪到該軍才確認城權、交戰與雙方鎖定狀態。
function unavailableBattle(g,b){
 const a=g.wars.find(w=>w.id===b.armyId),enemy=b.field!=null&&g.wars.find(w=>w.id===b.field);
 if(b.convoy){
  const c=g.state.relief?.find(c=>c.id===b.convoy);
  if(a?.lock&&c?.lock&&war(g,a.owner,c.owner))return '';
  if(a)a.lock=false;if(c)c.lock=false;return '運糧路線已解除敵對接觸'
 }
 if(!a?.lock){if(enemy)enemy.lock=false;return '我方軍團已離場'}
 if(b.field!=null){
  if(enemy?.lock&&war(g,a.owner,enemy.owner))return '';
  a.lock=false;if(enemy)enemy.lock=false;
  return '截擊對象已離場或雙方已停戰'
 }
 const t=g.towns[a.to];
 if(t.owner===a.owner){a.lock=false;release(g,a,t);return '目標已為本國城池，軍團入城'}
 if(!a.legacy&&!war(g,a.owner,t.owner)){retreat(g,a);return '外交已變更，軍團撤回'}
 return ''
}
globalThis.Fronts={finishColumn,guardCaravan,concealed,escortResult,remaining,arrivalColumn,aidRoutes,heavyKit,trailOpen,campSpace,samePost,roadGuard,roadEnd,roadStart,fleetOf,categories,routesOut,withdrawal,returnOrders,engaged,admit,unavailableBattle,targets,policies,heritage,development,force,intent,condition,capacity,logistics,resupply,field,equip,traits,rel,war,legal,authorize,open,closed,declare,seats,transfer,casualties,sieged,guard,plan,mobilize,
 order,resolve,hour,close,sale,purchase,shares,links};
})();
