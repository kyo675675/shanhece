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
 const e=g.state.events;e.unshift({day:g.day,text});if(e.length>40)e.pop();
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
 const held=new Set(g.wars.filter(w=>!w.back&&w.to===id&&w.cordon&&w.owner!==g.towns[id]?.owner).map(w=>w.from));
 return held.size>0&&links(id).every(k=>held.has(k))
}
function guard(g,t){
 const threat=g.wars.some(w=>w.to===t.id&&!w.back&&w.owner!==t.owner);
 return min(t.men,max(2,ceil(t.men*min(1,.5+.05*(traits[t.owner][1]-3)+.15*+(t.seat||links(t.id).length===1)+.2*threat))))
}
function plan(g,s,t,n){
 const p=s.district,d=Core.dist(g,s.id,t.id),days=d*2+7;
 const save=guard(g,s),reserve=max(0,n-(s.men-save)),arm=reserve<=s.levies?Arsenal.deploy(s,n,reserve,false):null;
 const units=arm?Arsenal.units(arm):force(n,s.owner),pieces=arm&&s.owner!==t.owner?Arsenal.artillery(s,arm):0,spend=Core.marchNeeds({tech:p.tech},units,pieces,0,0);
 const load=(spend.daily+spend.fodder)*days,ammo=arm?Arsenal.load(s,arm,pieces):0;
 const train=Voyages.road(g,s.id,t.id)?3:2;
 let carts,ox;
 for(let size=train;size;size--){
  carts=max(0,ceil((load+ammo-min(1000,40*(n+1)))/max(1,300*size-(1+size)*days)));
  ox=carts*size;if(ox<=p.ox&&carts<=p.cart)break
 }
 const food=load+(carts+ox)*days,cost=days*(ceil(1.5*(arm?Arsenal.salary(arm):n))+carts*2+35);
 const r=g.state.nations[s.owner];
 const why=[];
 if(!links(s.id).includes(t.id))why.push('需要相鄰城');
 if(used(g,s.id))why.push('軍令已預留');
 if(reserve>s.levies)why.push('留守及受訓後備不足');
 if(r.gold<cost)why.push('軍費不足');
 if(s.grain<food+max(save,s.men-n)*7)why.push('城糧不足');
 if(p.cart<carts||p.ox<ox)why.push('車牛不足');
 if(p.busy+carts+reserve+(p.train?.n||0)>p.pop-p.away-p.captured-p.hurt-s.men)why.push('車夫不足');
 return {d,save,reserve,cost,food,carts,ox,pieces,daily:spend.daily+spend.fodder+carts+ox,why}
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
function logistics(g,s,t,d,daily,wage,days,initial){
 const p=s.district,cycle=d*2+2,r=g.state.nations[s.owner];
 const free={cart:p.cart-(initial?.carts||0),ox:p.ox-(initial?.ox||0),
  hands:p.pop-p.away-p.captured-p.hurt-p.busy-(p.train?.n||0)-s.men-(initial?.carts||0)-(initial?.reserve||0)};
 const keep=initial?max(initial.save,s.men-initial.n):s.men;
 const why=new Set();
 let food=0,cost=0,batch;
 for(let left=days;left>0;left-=cycle){
  const period=min(left,cycle),goods=daily*period,fund=wage*period;
  const c=carriers(g,s,t,d,goods,free);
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
function resupply(g,w){
 const s=g.towns[w.from],t=g.towns[w.to],half=['ambush','intercept'].includes(w.stance);
 if(w.back||w.lock||(!half&&w.stance!=='cordon')||s.owner!==w.owner||!war(g,w.owner,t.owner))return {why:['須在本國出發的軍團設伏、截擊或圍城時約定會合']};
 if((g.state.relief||[]).some(x=>x.army===w.id&&!x.back))return {why:['已有運糧隊前往會合']};
 const d=ceil(w.duration/(half?24:12)),days=2*d+2;
 const q=logistics(g,s,t,d,w.daily,w.wage,days);
 q.depart=max(g.day,w.start-1);q.due=q.depart+d;
 if(floor(w.food/w.daily)<2*d+1)q.why.push('餘糧不足以等候並撤回');
 if(floor(w.fund/w.wage)<d)q.why.push('餘餉不足以等候');
 return q
}
function dispatch(g,w){
 const q=resupply(g,w);Core.check(!q.why.length,q.why.join('、'));
 const t=g.towns[w.from],p=t.district,r=g.state.nations[w.owner];
 t.grain-=q.food;r.gold-=q.cost;r.spent+=q.cost;p.cart-=q.carts;p.ox-=q.ox;p.busy+=q.people;
 const {carts,ox,groups,people,goods,fund,d,due}=q;
 (g.state.relief??=[]).push({army:w.id,from:w.from,to:w.to,owner:w.owner,stance:w.stance,carts,ox,groups,people,goods,fund,d,due});
 return '軍需商隊已編成，預定第 '+q.due+' 日會合。'
}
function unload(g){
 for(const c of [...(g.state.relief||[])]){
  if(g.day<c.due)continue;
  const s=g.towns[c.from],p=s.district,r=g.state.nations[c.owner];
  if(c.back){
   s.grain+=c.goods;r.gold+=c.fund;r.spent-=c.fund;p.busy-=c.people;p.cart+=c.carts;p.ox+=c.ox;
   g.state.relief.splice(g.state.relief.indexOf(c),1);continue
  }
  const w=g.wars.find(w=>w.id===c.army);
  if(w&&!w.back&&!w.lock&&w.stance===c.stance&&(w.cordon||w.ready>0)&&s.owner===c.owner&&
     war(g,c.owner,g.towns[c.to].owner)&&!sieged(g,s.id)&&!(g.testing&&g.state.blocked)){
   w.food+=c.goods;w.fund+=c.fund;
   notice(g,s.name+'軍需商隊交付 '+c.goods+' 糧、'+c.fund+' 文。',true);c.goods=c.fund=0
  }else notice(g,s.name+'軍需商隊未會合，餘糧與軍餉隨車折返。',true);
  c.back=true;c.due=g.day+c.d+1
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
function mobilize(g,v,s,t,n,auto=true,delay=0){
 Core.check((!v||s.owner===1)&&t.owner&&t!==s,'城權已變更');
 const reinforce=s.owner===t.owner;
 if(!reinforce)Core.check(v?legal(g,t):war(g,s.owner,t.owner),'無交戰授權');
 const q=plan(g,s,t,n);
 Core.check(!q.why.length,q.why.join('、'));
 if(v&&!reinforce)authorize(g,t);
 const r=g.state.nations[s.owner],p=s.district;
 r.gold-=q.cost;r.spent+=q.cost;s.grain-=q.food;s.men-=n-q.reserve;s.levies-=q.reserve;p.away+=n;p.busy+=q.carts;p.ox-=q.ox;p.cart-=q.carts;
 const start=g.day+(v&&!q.reserve?1:7)+delay;
 const arm=Arsenal.deploy(s,n,q.reserve,true);
 const w={arm,ammo:0,kit:reinforce?{}:equip(s,n),id:++g.state.serial,owner:s.owner,from:s.id,to:t.id,men:n,food:q.food,daily:q.daily,
  departTech:{...p.tech},fund:q.cost,wage:q.cost/(q.d*2+7),reserve:q.reserve,ox:q.ox,carts:q.carts,start,arrival:start+q.d-1,progress:0,duration:q.d*12,player:v?.id??-1,auto,reinforce,
  stance:reinforce?'support':'attack',x:s.x,y:s.y};
 if(q.pieces)Arsenal.battery(s,w);
 w.ammo=Arsenal.rounds(s,arm,q.pieces);g.wars.push(w);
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
  w.daily=cost.daily+cost.fodder;w.wage=ceil(1.5*Arsenal.salary(w.arm))+w.carts*2+35
 }
 const r=rel(g,w.owner,g.towns[w.to].owner);if(r)r.loss+=n
}
function release(g,w,t){
 const s=g.towns[w.from],p=s.district,c=w.carts||0;
 if(w.fund){const r=g.state.nations[w.owner];r.gold+=w.fund;r.spent-=w.fund;w.fund=0}
 p.away=max(0,p.away-w.men);p.busy=max(0,p.busy-c);
 if(t!==s){p.pop-=w.men;t.district.pop+=w.men;Nation.split(p);Nation.split(t.district)}
 t.district.cart+=c;t.district.ox+=w.ox??c;t.grain+=max(0,w.food||0);
 Arsenal.arrive(t,w);
 if(t.owner===w.owner)t.men+=w.men;else t.district.captured+=w.men;
 if(w.request&&t.id===w.to&&t.owner===1)League.delivered(g,g.players[w.player],w.request,w.men);
 g.wars.splice(g.wars.indexOf(w),1)
}
function siege(g,w){
 const t=g.towns[w.to],s=g.towns[w.from];
 if(w.back)return release(g,w,s);
 if(t.owner===w.owner)return release(g,w,t);
 if(!w.legacy&&(!war(g,w.owner,t.owner)||w.reinforce)){retreat(g,w);return}
 const cfg={rules:3,mode:'attack',name:t.name+'接戰',fort:t.fort,gate:t.gate,flanks:t.flanks?.slice(),
  seed:[...w.from,...w.to].reduce((seed,k)=>(Math.imul(seed,31)+k.charCodeAt(0))>>>0,g.initialSeed^g.day)||1,formation:2,
  own:{...Arsenal.field(w),doctrine:w.departTech,kit:w.kit||{},name:s.name+'軍',banner:Data.realms[w.owner][0],skill:78,morale:88,tech:s.fort},
  enemy:{...Arsenal.battle(t.arm,t.district.stock.gunpowder||0),doctrine:{...t.district.tech},name:t.name+'守備',banner:Data.realms[t.owner][0],skill:65,tech:t.fort-1,morale:t.grain?75:55}};
 if(!t.men){transfer(g,t,w.owner);release(g,w,t);return}
 if(w.player>=0&&!w.auto&&!w.legacy){
  w.lock=true;
  g.battles.push({id:++g.serial,player:w.player,actor:w.player,armyId:w.id,national:true,target:t.id,hero:-1,config:cfg,hour:g.state.hour});
  Core.log(g,g.players[w.player],cfg.name+'，請下達軍令。','event')
 }else resolve(g,w,cfg,[])
}
function retreat(g,w){
 w.back=true;w.lock=false;w.cordon=false;
 w.arrival=g.day+max(1,ceil(w.progress/12));w.start=g.day+1
}
function resolve(g,w,cfg,orders){
 const t=g.towns[w.to],v=g.players[w.player];
 const r=Battle.simulate(structuredClone(cfg),orders);
 if(v)g.state.reports[v.id]={day:g.day,start:g.state.hour,rounds:r.rounds,hours:ceil(r.rounds/20),target:t.id};
 const win=r.outcome==='win'&&(r.entered||!Core.count(r.enemyLeft));
 const spoils=w.spoils??={stock:{}};
 const fatal=Arsenal.fieldLoss(w,r.ownLeft,win?spoils:t.district,g.towns[w.from].district,g.day,r.outcome==='loss');
 const killed=Arsenal.casualties(t.arm,r.enemyLeft,win?spoils:t.district,t.district,g.day,win);
 w.ammo=r.ammoLeft[0];
 const used=(cfg.enemy.ammo||0)-r.ammoLeft[1];if(used>0)Industry.take(t.district,'gunpowder',used);
 for(const [k,n] of Object.entries(r.damaged[0]))w.kit[k]=max(0,(w.kit[k]||0)-n);
 loss(g,w,r.ownLoss,fatal);
 const dead=min(t.men,r.enemyLoss);casualties(t,dead,killed);t.men-=dead;t.gate=r.gateLeft;t.last=g.day;
 if(r.flanks)t.flanks=r.flanks;
 const text=cfg.name+'，'+(win?'攻克':'未克')+'，我方減員 '+r.ownLoss+'，敵方減員 '+dead+'。';
 if(v){
  League.stat(g,v,'loss',dead,t.owner);if(win&&w.men)League.stat(g,v,'city',1,t.owner);League.log(g,v.name+' · '+text,t.owner);
  if(win){Core.earn(g,v,"battle",10*t.fort,t.owner);v.fame+=15}
  v.replays.unshift({day:g.day,battle:w.id,config:cfg,orders:structuredClone(orders),desc:text});
  v.replays.length=min(8,v.replays.length);Core.log(g,v,text,'event')
 }
 if(win&&w.men){transfer(g,t,w.owner);release(g,w,t)}
 else if(w.legacy||!w.men)release(g,w,g.towns[w.from]);else retreat(g,w);
 return text
}
function order(g,v,a){
 const w=g.wars.find(x=>x.player===v.id&&x.id===a.id&&!x.legacy);
 Core.check(w&&!w.lock&&!w.back,'不是可調動的國軍');
 if(a.op==='supply')return dispatch(g,w);
 if(a.op==='retreat'){retreat(g,w);return '全軍沿原路撤返'}
 if(a.op==='control'){w.auto=!w.auto;return w.auto?'交付武將託管':'親自指揮下一場'}
 Core.check(['ambush','intercept','attack','scout','pursue','cordon','support'].includes(a.op),'無效軍令');
 if(a.op==='ambush')Core.check(!w.carts&&!keys(w.kit||{}).length&&['林業','礦冶','石硝'].includes(Estate.names[g.towns[w.from].district.main]),'伏擊須有遮蔽且不能帶車隊');
 if(a.op==='support')Core.check(g.towns[w.to].owner===1,'只能增援本國城池');
 w.stance=a.op;w.ready=0;w.cordon=false;
 return '軍令已更新'
}
function point(g,w){
 const a=g.towns[w.from],b=g.towns[w.to],f=w.progress/w.duration;
 w.x=a.x+(b.x-a.x)*f;w.y=a.y+(b.y-a.y)*f
}
function contact(g,a,b){
 const manual=w=>w.player>=0&&!w.auto;
 if(manual(b))[a,b]=[b,a];
 const ready=(x,y)=>x.stance==='ambush'&&x.ready>=2&&y.stance!=='scout';
 const ambush=ready(a,b)?1:ready(b,a)?2:0;
 const side=w=>({...Arsenal.field(w),doctrine:w.departTech,name:g.towns[w.from].name+'軍',banner:Data.realms[w.owner][0],skill:72,morale:80,kit:w.kit||{}});
 const cfg={rules:3,formation:2,mode:'field',name:ambush?'伏擊戰':'道路截擊',seed:((a.id*41+b.id*79+g.day)>>>0)||1,
  own:side(a),enemy:side(b),ambush};
 if(manual(a)){
  a.lock=b.lock=true;
  g.battles.push({id:++g.serial,national:true,field:b.id,actor:a.player,player:a.player,armyId:a.id,target:a.to,hero:-1,config:cfg,hour:g.state.hour});
  Core.log(g,g.players[a.player],cfg.name+'，兩軍在路上相遇。','event')
 }else field(g,a,b.id,cfg,[])
}
function field(g,a,id,cfg,orders){
 const b=g.wars.find(w=>w.id===id);Core.check(b,'敵軍已離場');
 const r=Battle.simulate(structuredClone(cfg),orders);
 a.lock=b.lock=false;
 for(const [i,w] of [a,b].entries()){
  const to=r.outcome==='draw'?w:r.outcome==='win'?a:b;
  const n=Arsenal.fieldLoss(w,i?r.enemyLeft:r.ownLeft,to.spoils??={stock:{}},g.towns[w.from].district,g.day,to!==w);
  loss(g,w,i?r.enemyLoss:r.ownLoss,n);
  if(w.player>=0)League.stat(g,g.players[w.player],'loss',i?r.ownLoss:r.enemyLoss,i?a.owner:b.owner);
  w.ammo=r.ammoLeft[i]
 }

 const desc=cfg.name+'，'+Data.realms[a.owner]+'減員 '+r.ownLoss+'、'+Data.realms[b.owner]+'減員 '+r.enemyLoss+'。';
 const v=g.players[a.player];
 if(v){
  League.log(g,v.name+' · '+desc,b.owner);
  v.replays.unshift({day:g.day,battle:a.id,config:cfg,orders:structuredClone(orders),desc});v.replays.length=min(8,v.replays.length);
  g.state.reports[v.id]={day:g.day,start:g.state.hour,rounds:r.rounds,hours:ceil(r.rounds/20),target:a.to}
 }
 for(const [i,w] of [a,b].entries()){
  for(const [k,n] of Object.entries(r.damaged[i]))w.kit[k]=max(0,(w.kit[k]||0)-n);
  if(!w.men){release(g,w,g.towns[w.from]);continue}
  if(r.outcome==='draw'||(i===0?r.outcome!=='win':r.outcome==='win')||w.back||w.defensive)retreat(g,w);
  else{
   w.ready=0;w.stance=w.stance==='pursue'?'pursue':'attack';w.rest=max(1,ceil(r.rounds/20));
   w.chase=w.stance==='pursue'?6:0
  }
 }
 notice(g,desc,a.owner===1||b.owner===1);return desc
}
function hour(g,h){
 const active=[];
 for(const w of [...g.wars]){
  if(w.lock)continue;
  if(w.legacy){
   if(h===12&&w.arrival<=g.day){w.food=0;siege(g,w)}
   continue
  }
  if(w.start>g.day)continue;
  if(h===1){
   if((w.food<w.daily||w.fund<w.wage)&&!w.back){retreat(g,w);continue}
   w.food=max(0,w.food-w.daily);w.fund=max(0,w.fund-w.wage);
   if(!w.back&&w.food<(ceil(w.progress/12)+1)*w.daily){retreat(g,w);continue}
  }
  if(w.rest){w.rest--;continue}
  if(!w.back&&w.stance==='scout'&&w.player>=0&&w.progress+12>=w.duration)Core.observe(g,g.players[w.player],w.to,3);
  if(!w.back&&['ambush','intercept'].includes(w.stance)&&w.progress>=floor(w.duration/2)){w.ready++;active.push(w);continue}
  if(!w.back&&w.stance==='cordon'&&w.progress>=w.duration-1.5){w.cordon=true;active.push(w);continue}
  w.progress+=w.back?-1:w.duration-w.progress<=12&&h<=8?1.5:1;
  if(!w.back&&w.chase){w.progress+=.25;w.chase--}
  if(w.progress<=0&&w.back){release(g,w,g.towns[w.from]);continue}
  if(w.progress>w.duration)w.progress=w.duration;point(g,w);active.push(w)
 }
 for(const w of active){
  if(!g.wars.includes(w)||w.back||w.rest||w.lock)continue;
  const enemy=active.find(b=>b!==w&&g.wars.includes(b)&&!b.lock&&(!b.back||w.stance==='pursue')&&
   b.to===w.from&&b.from===w.to&&war(g,b.owner,w.owner)&&Math.abs(w.progress+b.progress-w.duration)<=1);
  if(enemy){contact(g,w.stance==='ambush'?w:enemy,w.stance==='ambush'?enemy:w);continue}
  if(w.progress>=w.duration){
   w.progress=w.duration;point(g,w);
   if(g.battles.some(b=>b.target===w.to)){w.progress=w.duration-1;w.arrival=g.day+1;continue}
   siege(g,w)
  }
 }
}

// 每批商隊在原籍鎖定領隊、護衛、車夫與車牛。回程才釋放。
function defend(g){
 // 優先支援議定的防守城池。
 const need=w=>g.towns[w.to]?.owner===1?League.priority(g,'war',g.towns[w.to]):0;
 for(const w of [...g.wars].sort((a,b)=>need(b)-need(a))){
  const t=g.towns[w.to];
  if(w.back||w.reinforce||w.legacy||w.owner===t.owner||w.arrival<=g.day||w.men<t.men||w.defensive)continue;
  if(w.player>=0&&!used(g,t.id)&&g.day>120&&war(g,t.owner,w.owner)){
   const intercept=min(w.men,t.men-guard(g,t)+t.levies);
   if(intercept>0&&intercept>=w.men*.65&&!plan(g,t,g.towns[w.from],intercept).why.length){
    mobilize(g,null,t,g.towns[w.from],intercept);
    const counter=g.wars.at(-1);
    counter.defensive=true;counter.stance='intercept';
    if(!counter.reserve){counter.start=g.day+1;counter.arrival=counter.start+counter.duration/12-1}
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
globalThis.Fronts={targets,policies,heritage,development,force,intent,condition,capacity,logistics,resupply,field,equip,traits,rel,war,legal,authorize,open,closed,declare,seats,transfer,casualties,sieged,guard,plan,mobilize,
 order,resolve,hour,close,sale,purchase,shares,links};
})();
