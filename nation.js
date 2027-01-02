/* 城鄉底帳。分戶與村址都只引用一份城級資源，不透過玩家的亂數流生成。 */
(()=>{
'use strict';
const {floor,ceil,max,min,round}=Math,values=Object.values,keys=Object.keys;
const styles=['A01 N02 S01 S08 A10 A14 A15 A16 A19 A22 C04 C09','A02 C07 A06 N06 A07 S05 A09 A29','C05 C06 N01 N05 A17 W05 A31 A33','A04 N03 N04 A05 A20 A24 A26 A27 A28','C02 S04 W07 A25',''];
const rates=[0,18,19,20,21,21,17,18,18,19,20,19,18];
const minerals=['wood','stone','iron_ore','coal','saltpeter','copper_ore','zinc_ore'];
const role=['田莊','林屯','冶坊','牧場','石寨','商里'];
const cities=g=>values(g.towns).filter(t=>t.district);
const tier=t=>[5000,20000,50000,100000].filter(n=>t.dev>=n).length;
function terrain(t){
 const p=t.district;
 return Object.fromEntries(Estate.types.map((k,i)=>[k,(.65*Estate.ratios[p.main][i]+.2*Estate.ratios[p.sub][i]+15)/100]))
}
function split(p){
 const second=p.parts.length===3?floor(p.pop*.2):0,first=p.parts.length===3?floor(p.pop*.25):p.parts.length===2?floor(p.pop*.35):0;
 p.parts.forEach((v,i)=>v.pop=[p.pop-first-second,first,second][i])
}
function generate(g,t,fresh,occupied){
 const seed=(g.initialSeed^Math.imul(t.id.charCodeAt(0)*100+Number(t.id.slice(1)),2654435761))>>>0;
 const rng={seed},roll=()=>Core.rand(rng),level=tier(t);
 let main=styles.findIndex(x=>x.split(' ').includes(t.id));if(main<0)main=5;
 const sub=[0,1,2,3,4,5].filter(x=>x!==main)[floor(roll()*5)];
 const extra=Array.from({length:min(2,max(0,level-1))},()=>roll()<.5).filter(Boolean).length;
 const base=round([48,88,165,350,680][level]*(.9+.2*roll()));
 const source=round(200000*(.72+level*.08)*(.85+.30*roll())),arrival=.72+.24*roll();
 const away=g.wars.filter(w=>w.from===t.id).reduce((n,w)=>n+w.men,0);
 const pop=fresh?base:t.men+t.levies+away;
 const parts=[{id:t.id,name:t.name,x:t.x,y:t.y,hours:0}];
 const loc={seed:seed^87134};
 for(let j=0;j<extra;j++){
  const b={id:t.id+'-'+(j+1),name:j?t.name+'外莊':({A07:'松花江',A15:'孟加拉',W04:'撒馬爾罕',A18:'布哈拉',A20:'費爾干納',A21:'伊斯法罕',A22:'泰西封',A23:'設拉子',A24:'大不里士'}[t.id]||t.name.slice(0,2))+role[sub],x:t.x,y:t.y,hours:0};
  // 沿既有陸路的首段設支線。找不到安全間距就作城內產區。
  const roads=Core.edges.filter(([a,c])=>a===t.id||c===t.id);
  for(let i=0;i<roads.length*3;i++){
   const [a,c,d]=roads[(floor(Core.rand(loc)*roads.length)+i)%roads.length],end=g.towns[a===t.id?c:a];
   const h=3-i%3,x=t.x+(end.x-t.x)*h/(12*d),y=t.y+(end.y-t.y)*h/(12*d);
   if(occupied.some(o=>Math.hypot(o.x-x,o.y-y)<.032))continue;
   Object.assign(b,{x,y,hours:h});occupied.push(b);break
  }
  parts.push(b)
 }
 const p=t.district={parts,main,sub,pop,away,source:max(0,source-max(pop,base)),waiting:max(0,base-pop),arrival,
  gold:fresh?90*pop:0,food:fresh?max(0,160*pop-t.grain):0,wood:0,stock:{},pools:{},mood:80,rate:15,
  beds:ceil(1.1*max(base,pop)),fields:ceil(.23*max(base,pop)),slots:ceil(.06*max(base,pop)),
  busy:0,baseGuard:t.cap,animals:{},trained:0,deaths:0,hurt:0,captured:0,tech:{A:0,B:0,C:0,D:0,E:0,F:0,G:0,I:0,M:0},
  school:0,crop:0,work:{},train:0,breeders:fresh?2:0,ox:fresh?max(2,ceil(pop/100)):0,cart:fresh?max(1,ceil(pop/150)):0,
  influence:{},sales:{},used:{},supply:{},loyalty:0,short:0,arrears:0};
 p.terrain=terrain(t);split(p);
 if(fresh)for(const k of keys(t.mills))if(Village.feeds[k])p.animals[k]={breeders:2,left:0};
 t.origin=Data.towns[t.id].owner;
 t.budget??=0;
 for(const k of minerals)p.pools[k]=fresh?Estate.spec(p,k).cap*.45:0;
 let rest=100;
 for(const v of g.players){
  const share=min(rest,(v.trade.links[t.id]?.capital||0)*100/12);
  if(share)p.influence['P'+v.id]=share;rest-=share
 }
 p.influence['N'+t.owner]=rest;
}
function resettle(g,t,p){
 if(p.waiting){
  // 舊檔的未確認住戶須靠原府庫與現存市場糧安置，不直接取得軍資。
  const m=g.markets[t.id],price=Trade.ask(g,t.id,'rice'),n=min(p.waiting,floor(Trade.supply(m,'rice')/30),floor(t.treasury/(60+30*price)));
  if(n){Economy.cityMove(g,t.id,{stock:{}},'rice',n*30,0,true,true);t.treasury-=n*(60+30*price);m.money+=n*30*price;p.food=n*30;p.pop+=n;p.waiting-=n;split(p)}
  p.source+=p.waiting;p.waiting=0
 }
}
function init(g,fresh=false){
 if(g.state){Arsenal.init(g);return}
 const s=g.state={version:1,day:g.day-1,season:floor((g.day-1)/30),hour:0,serial:0,
  nations:{},relations:{},rights:[],loans:[],contracts:[],events:[],convoys:[],bids:[],reports:{}};
 for(let i=1;i<=12;i++){
  const owned=values(g.towns).filter(t=>t.owner===i);
  s.nations[i]={gold:fresh?owned.length*1800:0,tax:0,spent:0,seat:owned.find(t=>t.seat)?.id||'',active:!!owned.length};
  for(let j=i+1;j<=12;j++)s.relations[i+'-'+j]={a:i,b:j,trust:[50,50],last:0,war:false,truce:0,pact:0,trade:0,alliance:0}
 }
 // 架空背景只影響新局，已形成的外交關係不覆寫。
 if(fresh)for(const [key,trust] of Object.entries({'1-5':[33,36],'1-3':[35,32],'1-4':[54,46],'3-4':[36,32],'5-6':[60,56],'2-12':[57,55],'7-9':[54,44],'9-10':[39,42],'8-10':[52,49]}))s.relations[key].trust=trust;
 const occupied=[...values(g.towns),...Data.sites.map((_,i)=>Core.sitePoint(i))];
 for(const t of values(g.towns))if(t.owner)generate(g,t,fresh,occupied);
 for(const v of g.players)v.duty={due:0,paid:0,local:0,central:0,maintenance:0};
 for(const w of g.wars){w.id??=++s.serial;w.legacy=true}
 Arsenal.init(g);Fronts.seats(g);
 if(!fresh){
  for(const v of g.players)for(const m of Core.armies(v))if(g.towns[m.target])m.legacyOrder=true;
  if(g.resolving)s.hour=12;
  else open(g)
 }
}
// 依累計實收拆帳。先償當期及舊公役，再償其他費用，分帳不改變總支出。
function collect(g,v,fee,actual){
 const d=v.duty;d.due+=fee;
 const pay=min(actual,d.due);d.due-=pay;d.paid+=pay;
 const local=floor(d.paid*2/9),central=floor(d.paid/3);
 const t=g.towns[v.home],r=g.state.nations[1];
 if(t.owner===1)t.treasury+=local-d.local;
 else d.held=(d.held||0)+local-d.local;
 if(t.owner===1&&d.held){t.treasury+=d.held;d.held=0}
 r.gold+=central-d.central;r.tax+=central-d.central;
 d.local=local;d.central=central;d.maintenance=d.paid-local-central
}
function open(g){
 const q=floor((g.day-1)/30);
 for(const v of g.players)Estate.seasonOpen(g,v);
 if(g.marketSeason!==q)Trade.refresh(g);
 if(g.economy.season!==q){Economy.season(g);Economy.events(g)}
 g.state.season=q
}
// 民用車隊與軍需從同一處調人調車。出城前一次付清整趟支出，載重扣除口糧與草料。
function civilians(t){
 const p=t.district;
 return max(0,p.pop-p.away-p.captured-p.busy-t.men-(p.train?.n||0)-p.hurt)
}
function freight(g,t,to,days,want,stay=0){
 const p=t.district,cycle=2*days+stay,hands=civilians(t)-t.levies;
 if(!p.cart||!p.ox||hands<3||p.short||p.arrears||Fronts.sieged(g,t.id))return;
 let best;
 const heavy=p.ox>=3&&Voyages.road(g,t.id,to);
 for(let size=1;size<=(heavy?3:2);size++){
  for(let carts=1;carts<=min(p.cart,floor(p.ox/size),hands-2,8);carts++){
   const people=carts+2,ox=carts*size,food=cycle*(people+ox);
   const fee=cycle*(Trade.dailyCost(p,carts+1,1,0,0)+ceil(carts*([0,4,6.4,9.6][size]*(p.tech.I>=6?.9:1)+3*(size-1))));
   if(p.food-food<30*(p.pop-p.away-p.captured-p.busy)||p.gold<fee)break;
   const cap=min(want,(size===1?Trade.porterLoad({tech:p.tech,heroes:[]},-1,0,ox,0):ox*300)-food);
   if(cap>0&&(!best||cap>best.cap||cap===best.cap&&fee<best.fee))best={people,carts,ox,food,fee,cap};
   if(cap===want)break
  }
 }
 return best
}
function depart(p,f){
 Core.check(f.people<=p.pop-p.busy-p.away-p.captured&&f.carts<=p.cart&&f.ox<=p.ox&&f.food<=p.food&&f.fee<=p.gold,'車隊調度超額');
 p.busy+=f.people;p.cart-=f.carts;p.ox-=f.ox;p.food-=f.food;p.gold-=f.fee
}
function home(p,f){
 Core.check(p.busy>=f.people,'車隊重複歸籍');
 p.busy-=f.people;p.cart+=f.carts;p.ox+=f.ox
}
function reserve(g,t){
 const p=t.district,until=(90-g.day%120+120)%120||120;
 return (p.pop-p.away-p.captured-p.busy)*(until+30)
}
function expand(g,t){
 const p=t.district;
 const n=max(0,min(p.source,ceil(Estate.quota(p)*p.arrival),p.beds-p.pop,floor(p.gold/Estate.fee(p)),
   floor((p.food+t.grain-reserve(g,t))/((90-g.day%120+120)%120+30))));
 if(n&&!p.short&&p.mood>=35&&!p.arrears&&!Fronts.sieged(g,t.id)){
  p.source-=n;p.pop+=n;p.gold-=Estate.fee(p)*n;split(p)
 }
}
function develop(g,t){
 const p=t.district,a=p.tech;
 if(p.short||p.arrears)return;
 const need=p.pop+max(8,ceil(p.pop*.16))-p.beds;
 // 擴村分批先付料。民居、田、工坊和穀倉分開計價，不隨戶籍憑空增加。
 const targets={field:ceil(p.beds*(p.main===0?.26:.22))-p.fields,
   store:ceil(max(0,p.beds*245-500)/3000)-p.stores,
   house:ceil(need/4),shop:ceil(p.beds*([2,5].includes(p.main)?.08:.06))-p.slots};
 if(!p.project)for(const k of (p.school===0&&g.day>90&&p.pop>=100&&g.day%21===0?[]:['field','store','house','shop'])){
  if(targets[k]<=0)continue;
  const q=Village.buildPrice({tech:a,plans:[],buildings:{[k]:0}},k);
  const n=min(targets[k],max(1,floor(p.pop*.05)),floor(p.wood/q.cost.wood),floor((p.stock.stone||0)/q.cost.stone),floor((p.gold-15*p.pop)/q.fee));
  if(n<1)continue;
  draw(p,'stone',q.cost.stone*n);p.wood-=q.cost.wood*n;p.gold-=q.fee*n;
  p.project={building:k,n,left:q.work*n};break
 }
 if(p.research||p.project?.key)return;
 const list=Fronts.development(t.owner,a);
 for(const k of list)a[k]??=0;
 const key=list.find(k=>a[k]<10&&Estate.research(p,k).pre?.every(c=>Estate.has(p,c)));if(!key)return;
 const r=Estate.research(p,key);
 if(r.school>p.school){
  if(p.project)return;
  const {cost:{wood,stone},work,fee}=Village.buildPrice({tech:a,plans:[],buildings:{school:p.school}},'school');
  if(p.wood>=wood&&p.stock.stone>=stone&&p.gold>=fee+300){p.wood-=wood;draw(p,'stone',stone);p.gold-=fee;p.project={school:1,building:'school',n:1,left:work}}
 }else if(p.gold>r.price+30*p.pop){p.gold-=r.price;p.research={key,left:r.work}}
}
function space(p){
 return Village.capacity({tech:p.tech,buildings:{store:p.stores??max(1,ceil(p.beds*245/3000))}})-p.food-p.wood-values(p.stock).reduce((a,b)=>a+b,0)
}
// 全村按工種合算，分戶自行留出耕地與工位。調動後的工日不回溯到昨日。
function allot(p,hands,day){
 let people=p.pop,fields=p.fields,slots=p.slots;
 for(const b of p.parts){
  const share=people?b.pop/people:0;
  b.staff=round(hands*share);hands-=b.staff;
  b.fields=round(fields*share);fields-=b.fields;
  b.slots=round(slots*share);slots-=b.slots;people-=b.pop;
  b.farm=day<=90?min(b.staff,b.fields):0;
  b.shop=0
 }
}
function work(g,t){
 const p=t.district,s=p.stock,local=p.pop-p.away-p.captured-p.busy;
 p.home=t.id;p.stores??=max(1,ceil(p.beds*245/3000));
 p.terrain.wild??=p.main===1?1.5:1;
 const day=(g.day-1)%120+1;
 let hands=max(0,civilians(t)-ceil(.1*local)-(p.pop<200?0:ceil(.3*local)));
 if(p.research&&hands){
  hands--;p.research.left-=100+5*(p.tech.A>=1)+10*(p.tech.A>=10);
  if(p.research.left<=0){p.tech[p.research.key]++;delete p.research}
 }
 const j=p.project;
 if(j&&hands){
  const staff=min(hands,j.key?1:max(1,floor(p.pop*.08)));hands-=staff;
  j.left-=j.key?100+5*(p.tech.A>=1)+10*(p.tech.A>=10):j.building?staff*(100+10*(p.tech.F>=1)+20*(p.tech.F>=10)):1;
  if(j.left<=0){
   if(j.beds){p.beds+=j.beds;p.fields+=ceil(.23*j.beds);p.slots+=ceil(.06*j.beds)}
   else if(j.building)p[({house:'beds',field:'fields',shop:'slots',store:'stores',school:'school'})[j.building]]+=j.n*(j.building==='house'?4:1);
   else if(j.school)p.school++;
   else p.tech[j.key]++;
   delete p.project
  }
 }
 const available=hands;
 allot(p,hands,day);
 const farmer={home:t.id,tech:{farm:0,...p.tech},tools:{},morale:p.mood,terrain:p.terrain};
 const crops=keys(t.mills).filter(k=>k!=='rice'&&Village.crops.includes(k));
 if(!crops.length)crops.push('hemp');
 if(day<=90){
  if(day===90)p.harvest=p.spoiled=0;
  // 舊存檔的本年累計工日只轉入一次。
  if(p.crop){p.parts[0].grainWork=(p.parts[0].grainWork||0)+round(p.crop*1000000*p.terrain.grain);p.crop=0}
  // 先按現存口糧、距秋收日數及庫容估算尚需的收成。逐日依實際累計工日修正。
  const room=space(p),expected=p.parts.reduce((n,b)=>n+Village.harvest({mult:b.grainWork||0,bonus:0}),0);
  const target=max(0,min(room+local*(90-day),local*(205+90-day)-p.food));
  const need=max(0,target-expected);
  for(const [i,b] of p.parts.entries()){
   const type=i?p.sub:p.main;
   farmer.terrain={grain:Estate.ratios[type][0]/100};
   const special=crops.length?crops[i%crops.length]:null;
   const other=special&&p.food>local*50&&stock(p,special)<p.pop*7?floor(b.farm*(special==='hemp'?.07:.15)):0;
   const mood=g.markets[t.id].mood;
   const weather=g.testing&&g.state.drought?.65:mood==='bumper'?1.15:1;
   const mult=Village.cropMult(farmer,{crop:'rice'},g)*weather;
   const yieldPerHand=Village.harvest({mult:round(mult*(91-day)),bonus:0});
   if(p.pop>300&&local&&p.food>local*45&&yieldPerHand>0){
    b.farm=min(b.farm,other+ceil(need*b.pop/p.pop/yieldPerHand))
   }
   hands-=b.farm;
   b.grainWork=(b.grainWork||0)+round((b.farm-other)*mult);
   if(other)b.cashWork=(b.cashWork||0)+round(other*Village.cropMult(farmer,{crop:special},g)*weather);
   if(day===90){
    const yieldOf=mult=>Village.harvest({mult,bonus:0});
    b.harvest=yieldOf(b.grainWork);b.grainWork=0;
    const n=min(b.harvest,max(0,space(p)));
    p.harvest+=n;p.food+=n;p.spoiled+=b.harvest-n;
    if(special&&b.cashWork){
     const q=yieldOf(b.cashWork);b.cashWork=0;
     const kept=min(q,max(0,space(p)));p.spoiled+=q-kept;
     produce(g,t,special,kept)
    }
   }
  }
 }
 const wild=Estate.spec(p,'wild');
 p.pools.wild=min(wild.cap,(p.pools.wild??wild.cap*.45)+wild.regen);
 let hunters=0;
 if(p.food<local*140&&hands>=5){
  const quota=min(floor(hands/5),ceil(local/60),ceil((140*local-p.food)/60));
  const meat=min(floor(p.pools.wild),floor(quota*60*(p.tech.D>=4?1.1:1)),max(0,space(p)));
  if(meat){hunters=5*min(quota,ceil(meat/60));hands-=hunters;p.food+=meat;p.pools.wild-=meat;produce(g,t,'fur',max(0,min(ceil(meat/10),space(p))))}
 }
 const beforeBreed=hands;
 for(const [k,b] of Object.entries(p.animals)){
  const [days,base,output]=Village.feeds[k],feed=Village.breedCost(farmer,base);
  // 原有產地以實畜留種，增養需另付人力及飼料。每對在同一週期內只計一次。
  const scale=ceil(local/(k==='horse'?90:260));
  if(!b.left&&b.breeders<scale*2&&s[k]>=2&&p.food>local*70){
   const pairs=min(scale-floor(b.breeders/2),floor(s[k]/2));
   draw(p,k,pairs*2);b.breeders+=pairs*2
  }
  if(hands<3||space(p)<output||p.food<local*50||(s[k]||0)>=max(10,local/4))continue;
  if(!b.left){
   const pairs=min(floor(hands/3),floor(b.breeders/2),floor((p.food-local*50)/feed),floor(space(p)/output));
   if(!pairs)continue;
   p.food-=feed*pairs;b.pairs=pairs;b.left=days
  }
  const pairs=b.pairs||1,active=min(floor(hands/3),pairs);
  hands-=3*active;
  b.left=max(0,b.left-Village.husbandry(farmer,k)*active/(100*pairs));
  if(!b.left){produce(g,t,k,min(pairs*output,max(0,space(p))));delete b.pairs}
 }
 // 種牛不充役。擴欄先從未派出的役牛撥種畜，依出勤供應工日與育種米。
 const pairs=ceil(local/240);
 if(p.breeders<2*pairs&&p.ox>=4){p.ox-=2;p.breeders+=2}
 if(hands>=3&&p.food>local*50&&p.breeders>=2&&p.ox<ceil(local/30)+2){
  const [cycle,base]=Village.feeds.cattle,feed=Village.breedCost(farmer,base);
  const n=min(floor(hands/3),floor(p.breeders/2),floor((p.food-local*50)/feed));
  const cost=(p.feedCost||0)+n*feed/cycle;
  hands-=3*n;p.food-=floor(cost);p.feedCost=cost%1;
  p.breed=(p.breed||0)+n*Village.husbandry(farmer,'cattle')/100;
  p.ox+=floor(p.breed/cycle);p.breed%=cycle
 }
 const breeders=beforeBreed-hands;
 const shops=min(hands,p.slots,p.parts.reduce((n,b)=>n+min(b.slots,b.staff-b.farm),0));hands-=shops;
 const leased=shops>=2?max(1,floor(shops/4)):0;p.shifts=min(p.slots*15,(p.shifts||0)+leased);
 const workers=max(0,hands);let room=max(0,space(p));
 for(const [i,k] of minerals.entries()){
  const q=Estate.spec(p,k);
  if(!q.finite)p.pools[k]=min(q.cap,p.pools[k]+q.regen);
  const target=max(120,local*(i<2?15:3)),n=min(hands,ceil(workers*(i<2?.18:i===2?.24:.1)));
  const ratio=i<2?1:p.tech.E>=9?3:p.tech.E>=6?2.5:p.tech.E>=3?1.5:1;
  const cost=(ratio-1)*1.5;
  const rate=(i<2?Village.gatherRate(p,k,day):36/Industry.labor(p,k))*q.factor*(i<2?1+.1*(p.tech.E>=1)+.15*(p.tech.E>=8):1+.15*(p.tech.E>=3)+.2*(p.tech.E>=8));
  const take=max(0,min(room,target-(i?s[k]||0:p.wood),floor(max(0,p.pools[k]-.10*q.cap)*ratio),floor(n*rate+(p.effort?.[k]||0)),cost?floor((p.gold-(p.processing||0))/cost):Infinity));
  const rem=(p.effort??={})[k]||0;
  if(!take){if(n&&room>0&&i>=2&&p.pools[k]>=1&&rem+rate<1){p.effort[k]=rem+rate;hands--}continue}
  const used=min(n,max(0,ceil((take-rem)/rate-1e-9)));p.effort[k]=max(0,min(1,used*rate+rem-take));hands-=used;p.pools[k]=max(0,p.pools[k]-take/ratio);
  const fee=(p.processing||0)+take*cost;p.gold-=floor(fee);p.processing=fee%1;
  room-=take;if(i)produce(g,t,k,take);else p.wood+=take;
  const second=i===2?'copper_ore':i===5?'zinc_ore':'';
  if(second&&hands>0&&p.tech.E>=4){
   const rem=(p.by??={})[k]||0,q=take*(i===2?2:3)+rem;
   const side=min(room,floor(q/100),floor(p.pools[second]),hands);
   p.by[k]=q%100;p.pools[second]-=side;hands-=side;room-=side;produce(g,t,second,side)
  }
 }
 if(day>90){
  const heat=Village.fuelNeed(p,local);
  const fuel=min(s.charcoal||0,max(0,ceil((heat-p.wood)/4)));
  p.cold=max(0,heat-p.wood-fuel*4);p.wood=max(0,p.wood-heat);if(fuel)draw(p,'charcoal',fuel)
 }
 if(p.cart<ceil(local/55)&&p.wood>=40&&p.gold>=200&&hands){hands--;p.cart++;p.gold-=200;p.wood-=40}
  const used=runShops(g,t,shops-leased);
  let assigned=used+leased;
  for(const b of p.parts){b.shop=min(assigned,b.slots,b.staff-b.farm);assigned-=b.shop}
  p.jobs={day:g.day,staff:available,farm:p.parts.reduce((n,b)=>n+b.farm,0),hunt:hunters,breed:breeders,
   gather:workers-hands,shop:used,lease:leased,idle:hands+shops-leased-used};
}
// 以實際出貨的批次累計品質與名產。未設產地的中間料用普通品，不替城鎮增設名產資格。
function produce(g,t,k,n,source=0){
 if(!n)return;
 const p=t.district;
 if(!t.mills[k]){if(p.lots?.[k])Industry.put(p,k,n);else p.stock[k]=(p.stock[k]||0)+n;return}
 const a=Industry.grades(g,t,k,n,source,true);
 Industry.add(p,k,a);
 Industry.honor(g,t,k,t.mills[k])
}
function runShops(g,t,slots){
 const p=t.district,products=keys(t.mills).sort((a,b)=>Fronts.heritage(t.owner,b)-Fronts.heritage(t.owner,a));
 let left=slots,room=max(0,space(p));
 const seen=new Set(),artisan={tech:{craft:0,...p.tech},tools:{}};
 function run(k,target){
  if(seen.has(k)||!left||minerals.includes(k)||Village.feeds[k]||Village.crops.includes(k))return;
  seen.add(k);
  const x=Data.items[k],raw=!x.req,unit=raw?Industry.labor(p,k)/36:x.days;
  const limit=max(0,target-stock(p,k));if(!limit)return;
  let possible=min(limit,room);
  if(raw){
   const key=['fish','fresh_meat','fur'].includes(k)?'wild':k;
   if(key!=='wild'){
    const q=Estate.spec(p,k);
    if(q.finite)p.pools[k]??=q.cap*.45;
    else p.pools[k]=min(q.cap,(p.pools[k]??q.cap*.45)+q.regen*(g.day-(p.poolDay?.[k]??g.day-1)));
    (p.poolDay??={})[k]=g.day
   }
   possible=min(possible,floor(p.pools[key]))
  }else{
   const recipe=Object.entries(x.req);
   for(const [id,n] of recipe)if(stock(p,id)<n)run(id,min(p.pop,n*max(1,ceil(slots*3/unit))));
   // 下層產線可能用掉同一份材料，完成全部補料後再核一次。
   for(const [id,n] of recipe)possible=min(possible,floor(stock(p,id)/n))
  }
  if(!possible||!left)return;
  const speed=raw?1:Village.shopRate(artisan,{key:k})/100;
  const effort=min(left,ceil(slots/products.length),max(1,ceil((possible*unit-(p.work[k]||0))/speed)));
  left-=effort;
  p.work[k]=(p.work[k]||0)+effort*speed;
  const n=min(floor(p.work[k]/unit),possible,room);
  if(!n)return;
  let source=0;
  if(raw)p.pools[['fish','fresh_meat','fur'].includes(k)?'wild':k]-=n;
  else{
   const req={};
   for(const [id,q] of Object.entries(x.req)){
    if(id==='wood'||id==='rice')draw(p,id,q*n);
    else req[id]=q*n;
    room+=q*n
   }
   source=Industry.planInput(p,{key:k,high:Fronts.heritage(t.owner,k)>0},req,true).source
  }
  produce(g,t,k,n,source);room-=n;p.work[k]=max(0,p.work[k]-n*unit)
 }
 const orders=Arsenal.demand(t),targets=keys(orders);
 // 輪替缺件次序，先給軍需部分工位，其餘工位留給當地產業。
 const civil=floor(slots*.35);left-=civil;
 if(t.owner===1)for(const k of [...targets].sort((a,b)=>League.priority(g,'make',t,b)-League.priority(g,'make',t,a)))if(League.priority(g,'make',t,k))run(k,orders[k]);
 for(let i=0;i<targets.length&&left;i++){
  const k=targets[(i+g.day)%targets.length];run(k,orders[k])
 }
 left+=civil;
 if(t.owner===1)products.sort((a,b)=>League.priority(g,'make',t,b)-League.priority(g,'make',t,a));
 for(const k of products)run(k,p.beds*2);
 if(left)for(const k of targets)run(k,orders[k]);
 return slots-left
}
function stock(p,k){return k==='wood'?p.wood:k==='rice'?max(0,p.food-150*p.pop):p.stock[k]||0}
function draw(p,k,n){Core.check(stock(p,k)>=n,'產區存量不足');if(k==='wood')p.wood-=n;else if(k==='rice')p.food-=n;else if(n)Industry.take(p,k,n)}

function market(g,t,old,m){
 const p=t.district;if(!p||!old)return;
 const grant=max(0,min(p.gold-p.pop*25,m.volume*6-m.money));
 p.gold-=grant;m.money+=grant;
 // 城市的市集只結轉現貨。舊有外來品按批次保留，季初不再自動補滿。
 m.opening={};m.kept={};m.secondary=keys(t.mills).filter(k=>t.mills[k].secondary);
 const local=new Set([...minerals,'rice',...keys(t.mills)]);
 for(const k of new Set([...Trade.regular(),...local,...keys(old.opening||{}),...keys(old.in),...keys(old.batches),...keys(old.carry||{})])){
  const carried=Trade.supply(old,k),target=Trade.supply(m,k);
  const keep=k==='wood'?p.pop*3:k==='stone'?ceil(p.pop*.3):k==='iron_ore'?ceil(p.pop*.1):0;
  const n=local.has(k)?max(0,min(stock(p,k)-keep,target-carried)):0;
  const kept=carried?Economy.cityLots(old,k):Industry.empty();
  if(n){
   if(k==='rice'||k==='wood'){draw(p,k,n);if(!t.mills[k])kept[1]+=n}
   else {
    const lots=Industry.take(p,k,n);
    for(let i=0;i<6;i++)kept[i]+=lots[i]
   }
  }
  if(carried+n)m.opening[k]=carried+n;
  if((t.mills[k]&&Industry.sum(kept))||kept.some((q,i)=>i!==1&&q))m.kept[k]=kept
 }
 m.physical=true
}
function materials(g,t){
 const p=t.district,m=g.markets[t.id],needed=Arsenal.demand(t);
 for(const k of keys(t.mills))for(const [id,q] of Object.entries(Data.items[k].req||{}))
  needed[id]=(needed[id]||0)+q*max(1,floor(p.slots*6/Data.items[k].days));
 for(const [k,q] of Object.entries(needed)){
  const price=Trade.ask(g,t.id,k),n=min(p.stores?space(p):Infinity,q-stock(p,k),Trade.supply(m,k),floor((p.gold-25*p.pop)/price));
  if(n<=0||k==='rice'||k==='wood'||price>Data.items[k].basePrice*1.4)continue;
  const cargo={cargo:{},lots:{}};Economy.cityMove(g,t.id,cargo,k,n,0,true,true);
  p.gold-=n*price;m.money+=n*price;Industry.move(cargo,p,k,n);Fronts.purchase(g,t,k,n)
 }
}
function tick(g){
 for(const t of cities(g)){
  const p=t.district,r=g.state.nations[t.owner];
  resettle(g,t,p);
  const local=max(0,p.pop-p.away-p.captured-p.busy),base=max(0,local-40);
  p.rate=p.mood<60&&p.gold>local*30?10:p.arrears&&p.mood>=65?20:15;
  p.gold+=local*p.rate;
  const levy=min(base,floor(p.gold/9));p.gold-=9*levy;
  t.treasury+=2*levy;r.gold+=3*levy;r.tax+=3*levy;
  // 各國支付驛遞、戶籍及整備，按實收公役列支，不向玩家重徵。
  const publicCost=min(r.gold,2*levy+floor(levy*.6));
  r.gold-=publicCost;r.spent+=publicCost;
  const due=ceil(2*max(0,local-200)*(1-.1*(p.tech.B>=7)-.1*(p.tech.B>=10)))+5*p.slots+p.school*20+p.arrears,paid=min(due,p.gold);
  p.gold-=paid;p.arrears=due-paid;
  if(g.day%7===1)materials(g,t);
  if(p.food<local*30){
   const m=g.markets[t.id],price=Trade.ask(g,t.id,'rice');
   const n=min(local*45-p.food,Trade.supply(m,'rice'),floor(p.gold/price));
   if(n>0){
    Economy.cityMove(g,t.id,{stock:{}},'rice',n,0,true,true);
    p.gold-=price*n;m.money+=price*n;p.food+=n
   }
  }
  if(g.day%7===0)for(const k of t.shortage){
   if(k==='wood'||k==='rice'||!p.stock[k])continue;
   const n=min(p.stock[k],max(1,floor(local*3/Data.items[k].basePrice)));
   draw(p,k,n)
  }
  work(g,t);
  const need=max(0,local-t.men);
  const border=Fronts.links(t.id).some(id=>g.towns[id].owner&&g.towns[id].owner!==t.owner);
  const alarm=Fronts.sieged(g,t.id)||g.wars.some(w=>w.to===t.id||w.from===t.id);
  const extra=g.day>120&&border?min(t.cap*120,(t.men+t.levies)*(alarm?100:70)):0;
  const send=max(0,min(t.men*60-t.grain,p.food-need*30),min(extra-t.grain,p.food-reserve(g,t)));
  t.grain+=send;p.food-=send;
  if(p.food<need&&t.grain>7*t.men){
   const rescue=min(need*3-p.food,t.grain-7*t.men);t.grain-=rescue;p.food+=rescue
  }
  const horses=(p.stock.horse||0)+Arsenal.units(t.arm).cav+Arsenal.units(t.reserveArm).cav+(p.wards?.reduce((a,w)=>a+Arsenal.units(w.arm).cav,0)||0)+(p.train?Arsenal.units(p.train.arm).cav:0);
  const fodder=min(horses,p.stock.hemp||0);if(fodder)draw(p,'hemp',fodder);
  p.food-=min(max(0,p.food-need),horses-fodder);
  const hungry=t.grain<t.men||p.food<need;
  p.short=hungry?p.short+1:0;
  p.food=max(0,p.food-need);t.grain=max(0,t.grain-t.men);
  const wage=Arsenal.salary(t.arm)+(p.unpaid||0);
  // 不足公役起徵點的村，可從日稅盈餘向地方報支必要守備。
  const grant=max(0,min(wage-t.treasury,p.gold-20*local));p.gold-=grant;t.treasury+=grant;
  const pay=min(wage,t.treasury);
  p.unpaid=wage-pay;t.treasury-=pay;
  p.mood=max(0,min(100,p.mood-(p.cold&&g.day%120>90?1:0)+(hungry?-3:p.unpaid||p.arrears?-1:p.rate===20?-1:p.rate===10?1:g.day%5?0:1)));
  if(g.day%7===0){
   const payroll=min(floor(t.treasury/5),max(0,5000-t.budget));
   t.budget+=payroll;t.treasury-=payroll;
   if(!hungry&&!p.unpaid&&!p.arrears)develop(g,t)
  }
  Arsenal.recover(t,g.day);
  if(p.train&&p.train.day<=g.day){Arsenal.join(t.reserveArm,p.train.arm);t.levies+=p.train.n;p.train=0}
  if(!Fronts.engaged(g,t.id)&&!hungry&&!p.unpaid&&g.day%7===0&&g.day>t.last+4){
   if(g.day>120)t.cap=max(t.cap,floor(local*.085)+5*t.works);
   const readiness=1-.008*(p.strain||0);
   const need=max(0,min(civilians(t),t.cap-t.men,t.levies,floor(t.treasury/70),floor((floor(local*.01)+1)*readiness+.5)));
   Arsenal.join(t.arm,Arsenal.take(t.reserveArm,need));t.levies-=need;t.men+=need;t.treasury-=70*need;
   const n=min(civilians(t),floor(local*rates[t.owner]/100)-t.men-t.levies-p.hurt-p.away,
    floor(t.treasury/95),ceil(p.slots*readiness/5));
   if(!p.train&&n>0)Arsenal.train(g,t,n)
  }
  // 有餘力才撥地方款安置傷亡戶。圍城期間停止復原。
  if(p.strain&&!hungry&&!p.unpaid&&!p.arrears&&!Fronts.sieged(g,t.id)&&g.day>t.last+4){
   const aid=ceil(local/50);
   if(t.treasury>=aid){t.treasury-=aid;p.gold+=aid;p.strain--}
   else if(g.day%4===0)p.strain--
  }
  if(g.day%30===0)expand(g,t)
 }
}
function validate(g){
 const s=g.state,ok=n=>Number.isSafeInteger(n)&&n>=0;
 Core.check(s.version===1&&s.hour>=0&&s.hour<=12&&s.day<=g.day&&keys(s.relations).length===66,'國政曆法異常');
 for(const r of values(s.nations))Core.check(ok(r.gold),'國庫負數');
 let n=0;
 for(const t of values(g.towns)){
  if(!t.owner)continue;
  const p=t.district;n++;
  Core.check(p&&ok(p.strain??0)&&(p.strain||0)<=100&&p.busy>=0&&ok(p.ox)&&ok(p.cart)&&p.pop>=p.away+p.captured+p.hurt+t.men+t.levies+(p.train?.n||0),t.name+'兵籍或運力透支');
  Core.check(p&&[p.pop,p.away,p.gold,p.food,p.wood,p.source,p.captured,t.grain,t.treasury,t.budget,t.levies,t.men,...values(p.stock)].every(ok)&&
   p.parts.reduce((a,b)=>a+b.pop,0)===p.pop&&values(p.pools).every(x=>Number.isFinite(x)&&x>=0)&&
   Math.abs(values(p.influence).reduce((a,b)=>a+b,0)-100)<1e-6,t.name+'戶籍、庫存或商權異常');
 }
 Core.check(n===62,'城鎮數不符');
 const deployed={};
 for(const w of g.wars){
  Core.check(ok(w.men)&&ok(w.food)&&g.towns[w.from]?.district&&g.towns[w.to]?.district,'行軍帳異常');
  if(w.routeIds)Core.check(w.routeIds.length>=2&&w.routeIds.at(-1)===w.to&&w.stages.length===w.routeIds.length-1&&w.duration===w.stages[0]&&w.stages.every((n,i)=>n>0&&Number.isFinite(n)&&Fronts.links(w.routeIds[i]).includes(w.routeIds[i+1])),'遠援路段或時辰不符');
  if(w.fleet)Core.check(w.fleet.length===3&&w.fleet.every(ok)&&w.carts===w.fleet.reduce((a,n)=>a+n,0)&&w.ox===w.fleet.reduce((a,n,i)=>a+n*(i+1),0),'車型與車牛總數不符');
  if(w.exit)Core.check(w.back&&g.towns[w.exit.end]&&g.towns[w.exit.start]&&Fronts.links(w.exit.start).includes(w.exit.end)&&(!w.exit.trail||!w.carts&&!w.battery&&!Object.values(w.kit||{}).some(Boolean)),'撤軍路線或車種不符');
  if(w.entryAt!=null)Core.check(ok(w.entryAt)&&w.progress===w.duration,'援軍到達時刻不符');
  if(w.palisade!=null)Core.check([0,1,2].includes(w.palisade),'營防入口異常');
  if(w.worksite)Core.check([0,1,2].includes(w.worksite.lane)&&ok(w.worksite.work)&&w.worksite.work<=600&&ok(w.worksite.hours)&&w.palisade==null,'行營工日異常');
  deployed[w.from]=(deployed[w.from]||0)+w.men+(w.wounded||0)
 }
 for(const t of cities(g))Core.check(t.district.away===(deployed[t.id]||0),t.name+'外派兵員重複');
 for(const c of s.relief||[]){
  if(c.id)Core.check(ok(c.guards)&&c.guards<=c.groups*5&&Number.isFinite(c.step)&&c.step>=0&&c.step<=12*c.d,'護衛或行軍里程不符');
  Core.check([c.army,c.groups,c.carts,c.ox,c.people,c.goods,c.fund,c.d,c.due].every(ok)&&c.d>0&&c.groups>0&&c.groups===ceil(c.carts/100)&&c.people===6*c.groups+c.carts&&c.ox>=c.carts&&c.ox<=3*c.carts&&
   g.towns[c.from]?.district&&g.towns[c.to]?.district&&s.nations[c.owner]&&(!c.wood||c.wood===100&&[0,1,2].includes(c.lane))&&c.goods+(c.wood||0)*Trade.weight("wood")+(c.people+c.ox)*(2*c.d+2)<=300*c.ox,'援運清單不符')
 }
  const occupied={},book=(id,n)=>occupied[id]=(occupied[id]||0)+n;
 for(const w of g.wars)book(w.from,w.carts||0);
 for(const c of s.relief||[])book(c.from,c.people);
 function checkFleet(id,f,weight,cycle){
  Core.check(g.towns[id]?.district&&[f.people,f.carts,f.ox,f.fee,f.food,f.cap].every(ok)&&f.people===f.carts+2&&f.carts>0&&
    f.ox>=f.carts&&f.ox<=3*f.carts&&f.ox%f.carts===0&&f.food===cycle*(f.people+f.ox)&&f.cap+f.food<=(f.ox===f.carts?390:300)*f.ox&&weight<=f.cap,'商隊車貨或口糧不符');
  book(id,f.people)
 }
 for(const c of s.convoys){
  if(c.fleet)checkFleet(c.from,c.fleet,c.n*Trade.weight(c.k),2*c.days);
  else book(c.from,3)
 }
 for(const v of g.players)for(const c of [...v.econ.visitors,...v.econ.transit]){
  if(!c.fleet)continue;
  const weight=Object.entries(c.cargo).reduce((a,[k,n])=>a+n*Trade.weight(k),c.packed);
  checkFleet(c.origin,c.fleet,weight,2*c.days+2)
 }
 for(const t of cities(g)){
  const p=t.district;
  Core.check(p.busy===(occupied[t.id]||0)&&p.pop>=p.away+p.captured+p.hurt+t.men+p.busy+(p.train?.n||0),t.name+'車夫或在訓人員重複');
  if(p.jobs){
   const j=p.jobs;
   Core.check([j.farm,j.hunt,j.breed,j.gather,j.shop,j.lease,j.idle].every(ok)&&j.farm+j.hunt+j.breed+j.gather+j.shop+j.lease+j.idle===j.staff,t.name+'分工重複')
  }
 }

 Arsenal.validate(g);Council.validate(g)
}
globalThis.Nation={init,space,freight,depart,home,civilians,cities,tick,open,collect,split,draw,stock,market,validate,minerals,reserve};
})();
