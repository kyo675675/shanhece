/* 山河策 III　商行
 * 一次委任先分裝整程口糧與草料，沿途不得出售或挪用。
 * 各城同日同價先併村、按比例配售，再按隊號交割。報價與存貨由全局持有。
 */
(() => {
'use strict';
if(typeof module==='object'&&module.exports){
 require('./industry.js');require('./economy.js');require('./voyages.js')
}
const {floor,ceil,min,max,round}=Math;
const total = xs => xs.reduce((s,n)=>s+n,0);
function allocate(orders, available, start=0) {
  const result=new Map();
  let participants=orders.filter(o=>o.want>0);
  while(participants.length) {
    const bySeat=new Map();
    for (const o of participants) {
      if(!bySeat.has(o.seat)) bySeat.set(o.seat,[]);
      bySeat.get(o.seat).push(o);
    }
    const seats=Array.from(bySeat.keys()).sort((a,b)=>a-b);
    const head=seats.findIndex(s=>s>=start);
    if(head>0) seats.push(...seats.splice(0,head));
    const needs=seats.map(s=>total(bySeat.get(s).map(o=>o.want)));
    const demand=total(needs), limit=min(available,demand);
    const amounts=needs.map(n=>floor(n*limit/demand));
    for(let i=0,left=limit-total(amounts); left>0; i++){
      if(amounts[i]<needs[i]) {amounts[i]++; left--;}
    }
    const rejected=new Set();
    seats.forEach((s,i)=>{
      for (const o of bySeat.get(s).sort((a,b)=>a.id-b.id)) {
        const n=min(o.want,amounts[i]);
        amounts[i]-=n;
        if(n<(o.required||0)) rejected.add(o);
        result.set(o,n);
      }
    });
    if(!rejected.size) break;
    result.clear();
    participants=participants.filter(o=>!rejected.has(o));
  }
  return orders.map(o=>result.get(o)||0);
}

const common=['rice','wood','stone','hemp','iron','iron_ore','coal','clay','salt','sugar','herb','cattle','horse','cotton','silk_raw','graphite','books','tea'];
const item=k=>Data.items[k], label=k=>item(k).name, value=k=>item(k).basePrice;
const weight=k=>k==='cattle'||k==='horse'?20:k==='sheep'||k==='pig'?5:k==='cannon'?24:['wood','stone','iron','steel','clay','coal'].includes(k)||Data.items[k]?.cat==='ore'?2:1;
const regular=()=>[...new Set([...common,...Object.keys(Data.items).filter(k=>!item(k).workshop)])].filter(k=>Object.hasOwn(Data.items,k)&&item(k).cat!=='currency');
const name=(g,id)=>Core.escape(Economy.name(g,id));
const forbidden=(v,id,g,from)=>g?.state&&!Fronts.open(g,id,from)||v.march?.target===id||(v.wings||[]).some(m=>m.target===id);
const add=(obj,k,n)=>{obj[k]=(obj[k]||0)+n};
const sumCost=(cargo)=>total(Object.entries(cargo).map(([k,n])=>n*value(k)));
const rank=(v,key)=>Village.bonus(v,key)||0;
const policy=(v,k)=>!!Village.effective?.(v,k);
const skill=(v,i,k)=>v.heroes[i]?Core.skill?.(v.heroes[i],k)||0:0;
const leaderOK=(v,i)=>i===-1||(Number.isInteger(i)&&i>=0&&v.heroes[i]&&!Village.busy(v,i)&&v.march?.hero!==i&&!(v.wings||[]).some(m=>m.hero===i));
const speed=(v,i=-1)=>1+(v.tech.I>=4?.1:0)+.08*min(5,rank(v,'trade'))+(rank(v,'trade')>=10?.15:0)+(policy(v,'routes')?.20:0)+skill(v,i,'商路');
const porterLoad=(v,i,p,o,h)=>floor((rank(v,'carry')?30*p+360*o+130*h:(v.tech.I>=8?30:v.tech.I>=1?25:20)*p+(v.tech.I>=10?390:v.tech.I>=8?360:v.tech.I>=2?330:300)*o+(v.tech.I>=10?130:v.tech.I>=3?115:100)*h)*(1+skill(v,i,'裝載')));
const dailyCost=(v,p,g,o,h)=>ceil((p*2+g*6+o*2+h*4)*(rank(v,'trade')>=9?.8:1)*(policy(v,'free_trade')?.8:1));
const slip=n=>n>0?'+'+n:String(n);
function price(m,k,side,bonus=0,q=2) {
  let h=m.seed;
  for(let i=0;i<k.length;i++) h=(h*31+k.charCodeAt(i))%104729;
  const jitter=0.92+(h%17)/100;
  const deal=m.low.includes(k)?0.67:m.high.includes(k)?(m.court?2.1:1.57):1;
  const net=(m.out[k]||0)-(m.in[k]||0);
  const scarcity=1+max(-.18,min(.18,net*value(k)/m.volume*.45));
  // 同城同季的進價下限高於銷價上限。大量掃貨只推升購價，拋售只壓低收價。
  const mid=Industry.base(k,q)*jitter*deal*(m.mood?Economy.factor(m,k):1);
  return side==='buy'?max(1,ceil(mid*max(1,scarcity)*1.08)):max(1,floor(mid*min(1,scarcity)*min(1.06,0.91+bonus/100)));
}
function supply(m,k) {
  const local=m.low.includes(k), ordinary=common.includes(k)||!item(k).workshop;
  let base=local?max(2,floor(m.volume/value(k))):ordinary?max(1,floor(.3*m.volume/value(k))):m.secondary?.includes(k)?max(1,floor(.22*m.volume/value(k))):0;
  base=m.opening?.[k]??(m.physical?0:base);
  return max(0,base+(m.carry?.[k]||0)+(m.in[k]||0)-(m.out[k]||0));
}
const quota=(m,k,v)=>max(0,ceil(m.volume*(m.high.includes(k)?1.3:.6)*(v&&rank(v,'trade')>=6?1.15:1)/value(k))-(m.in[k]||0));
function refresh(g) {
  for(const t of Object.values(g.towns)) {
    const old=g.markets[t.id], high=[...(t.shortage||[])], low=t.goods.slice();
    if(t.seat&&t.owner===1){
      const pool=['gold_craft','silk','silver_craft','aged_wine','tea','amber','jadeite','sandalwood','luxury_clothes','musk','pearl','agate'].filter(k=>item(k)&&!high.includes(k)&&!low.includes(k));
      for(let n=3+floor(Core.rand(g)*3);n&&pool.length;n--) high.push(pool.splice(floor(Core.rand(g)*pool.length),1)[0]);
    }
    // 既有市場保留周轉金，村務另列撥款。
    const development=old?.development??old?.capital??0;
    const volume=1600+min(4400,floor((t.dev||1000)/15))+round(development*90);
    // 有產區的城市沿用剩餘現貨，再由當地撥貨補足。
    g.markets[t.id]={low,high,court:t.seat&&t.owner===1,seed:floor(Core.rand(g)*100000),volume,
      capital:old?.capital||0,development,money:old?.money??volume*6,day:g.day,in:{},out:{},turn:old?.turn||{}};
    if(old&&g.state?.day)Nation.market(g,t,old,g.markets[t.id]);
  }
  g.marketSeason=floor((g.day-1)/30);
}
function init(g){
  g.markets={};g.caravanId=0;
  refresh(g);
  for(const v of g.players) {
    v.traders=0;
    v.trade={teams:[],reports:[],stash:{},links:{},net:0,trips:0,loss:0};
  }
}
const share=(v,id)=>min(1,(v.trade.links[id]?.influence??v.trade.links[id]?.capital??0)/12);
const markup=(v,id,i)=>2*rank(v,'post')+round(share(v,id)*15)+(rank(v,'trade')>=8?5:0)+round(skill(v,i,'議價')*100);
const bid=(g,v,id,k,i=-1)=>price(g.markets[id],k,'sell',markup(v,id,i));
const ask=(g,id,k)=>price(g.markets[id],k,'buy');
const count=(v,k)=>floor(v.stock[k]||0);
const duration=(g,v,from,to,mounted,i=-1)=>max(1,ceil(max(1,Core.dist(g,from,to))/((mounted?1.15:1)*speed(v,i))));
const gradeQuote=(g,v,id,k,buy,i,q)=>price(g.markets[id],k,buy?'buy':'sell',markup(v,id,i),q);
function report(g,v,s,kind='info') {
  v.trade.reports.unshift({day:g.day,s,kind});
  if(v.trade.reports.length>30) v.trade.reports.length=30;
  Core.log(g,v,s,kind);
}
function chance(c) {
  const v=c.cash+sumCost(c.cargo);
  return (c.guard&&c.cartTech>=5?c.cartTech>=10?.75:.85:1)*.02*v/(v+2000)*(1-.08*min(c.tech,5))*(1-(c.deterrence||0))/(1+c.guard*1.8);
}
function parameters(g,a) {
  const number=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
  const check=Core.check;
  check(['run','buy','sell'].includes(a.mode),'請選擇經商方式');
  check(typeof a.from==='string'&&Object.hasOwn(g.markets,a.from),'請選擇交易城市');
  const {mode,from,key,qty,guard=0,ox=1,horse=0,porters=1,trips=1,invest=0,tolerance=10}=a;
  const to=mode==='run'?a.to:'';
  check(mode!=='run'||(typeof to==='string'&&Object.hasOwn(g.markets,to)&&to!==from),'請選擇不同的產地與銷地');
  check(typeof key==='string'&&Object.hasOwn(Data.items,key)&&value(key)>0&&item(key).cat!=='currency','請選擇可交易貨物');
  check(number(qty,1,9999)&&number(guard,0,3)&&number(ox,0,5)&&number(horse,0,8)&&number(porters,1,5)&&number(trips,1,5)&&number(invest,0,3)&&number(tolerance,0,40),'貨單數量有誤');
  return {mode,from,to,key,qty,guard,ox,horse,porters,trips,invest,tolerance,hero:a.hero??-1};
}
function plan(g,v,a) {
  const p=parameters(g,a);
  const {mode,from,to,key,qty,guard,ox,horse,porters,invest,tolerance,hero}=p;
  const run=mode==='run',sell=mode==='sell', people=porters+guard+Number(hero>=0);
  const hire=max(0,porters+guard-Village.idle(v)), mounted=horse>=people;
  const stops=[v.home,from,...(run?[to]:[]),v.home];
  const legs=stops.slice(1).map((dst,i)=>({from:stops[i],to:dst,days:duration(g,v,stops[i],dst,mounted,hero)}));
  const days=total(legs.map(l=>l.days));
  const saved=total(legs.map(l=>duration(g,v,l.from,l.to,false,hero)))-days;
  const food=days*people,feed=days*(ox+2*horse);
  const ownOx=min(ox,count(v,'cattle')),ownHorse=min(horse,count(v,'horse'));
  const rent=days*((ox-ownOx)*2+(horse-ownHorse)*4);
  const cost=days*dailyCost(v,porters,guard,ox-ownOx,horse-ownHorse);
  const cap=porterLoad(v,hero,porters,ox,horse);
  const space=max(0,floor((cap-food-feed)/weight(key)));
  const buy=sell?0:ask(g,from,key), payLimit=floor(buy*(100+tolerance)/100);
  const sale=mode==='buy'?0:bid(g,v,to||from,key,hero);
  const floorPrice=ceil(sale*(100-tolerance)/100);
  const capital=invest*500;
  const budget=max(0,v.gold-cost-capital-hire*60);
  const available=sell?count(v,key)-(key==='cattle'?ownOx:key==='horse'?ownHorse:0):min(floor(budget/payLimit),supply(g.markets[from],key));
  const target=g.markets[to||from], demand=sale?min(quota(target,key,v),floor(target.money/sale)):9999;
  const limit=max(0,min(space,available,demand,9999)), q=min(qty,limit);
  const cash=q*payLimit+capital, out=cash+cost+hire*60;
  const net=(sale-buy)*q-cost-capital;
  const deduce=food+feed;
  let error='';
  if(!leaderOK(v,hero)) error='請選擇在村且未任職的將領';
  else if(v.trade.teams.length>=2+rank(v,'post')) error='商隊已滿，升級商棧或等候返村';
  else if(forbidden(v,from,g,v.home)||to&&forbidden(v,to,g,from)) error='我軍正在征討此城，暫停交易';
  else if(hire>0&&(hire>(v.gate||0)||v.pop+hire>Village.housing(v))) error='人手不足，請先調出 '+hire+' 名閒人或擴建民房';
  else if(out>v.gold) error='出發需 '+out+' 文，村庫不足';
  else if(space<=0) error='糧草占滿車隊，請加派耕牛或縮短路程';
  else if(!demand) error='銷地本季收購額已滿，請改選別城';
  else if(!q) error=sell?'村庫沒有可用存貨':!supply(g.markets[from],key)?'產地暫無現貨':'預算不足，請改選低價貨物';
  else {
    const stock={...v.stock};
    if(sell) stock[key]-=q;
    const hemp=min(feed,floor(stock.hemp||0));
    if(Village.food({...v,stock})<deduce-hemp) error='往返糧草不足，改走短程或減少隨員';
  }
  return {p,legs,people,hire,days,saved,food,feed,ownOx,ownHorse,rent,cost,cap,space,buy,payLimit,sale,floorPrice,q,limit,cash,out,net,error};
}
function dispatch(g,v,a,repeat=false) {
  const d=plan(g,v,a);
  const {p,legs,people,hire,days,food,feed,ownOx,ownHorse,cost,payLimit,floorPrice,q,cash,out}=d;
  Core.check(!d.error,d.error);
  if(repeat) Core.check(!hire&&(!p.to||d.net>0)&&Village.food(v)-food-feed>=v.pop*6,'人手、存糧或利潤不符續派條件');
  if(hire) Village.act(g,v,{type:'v.hire',n:hire});
  const cargo={};
  if(p.mode==='sell'){v.stock[p.key]-=q;cargo[p.key]=q;}
  if(ownOx) v.stock.cattle-=ownOx;
  if(ownHorse) v.stock.horse-=ownHorse;
  const hemp=min(feed,count(v,'hemp'));
  if(hemp) v.stock.hemp-=hemp;
  const need=food+feed-hemp;
  Core.check(Village.eat(v,need)===need,'糧草不足');
  v.gold-=cash+cost;
  v.traders+=p.porters+p.guard;
  const c={id:++g.caravanId,p:{...p,qty:q},guard:p.guard,tech:rank(v,'trade'),legs,i:0,left:legs[0].days,
    days,people,hero:p.hero,deterrence:skill(v,p.hero,'威壓'),food,feed,ownOx,ownHorse,cash,cost,out:out-hire*60,payLimit,floorPrice,cargo,robbed:0,abort:false,bought:0,sold:0};
  v.trade.teams.push(c);
  report(g,v,'第 '+c.id+' 商隊啟程，'+name(g,p.from)+(p.to?'轉往'+name(g,p.to):'')+'，預定 '+days+' 日往返。');
  return '已派出第 '+c.id+' 商隊';
}

function stage(g,v,c,groups) {
  const {p}=c,id=c.legs[c.i].to,m=g.markets[id];
  if(c.abort||forbidden(v,id,g,c.legs[c.i].from)) {
    if(!c.abort) report(g,v,name(g,id)+'交戰中，商隊停市繞行。','bad');
    c.abort=true;
    return;
  }
  const link=v.trade.links[id]??={capital:0,gross:0,visits:0};
  link.day=g.day;link.visits++;
  if(c.i===0&&p.invest) {
    const units=min(p.invest,floor(c.cash/500),max(0,12-m.capital));
    if(units) {
      c.cash-=units*500;
      m.development=(m.development??m.capital)+units*(1+(policy(v,'invest')?.25:0)+(rank(v,'trade')>=7?.15:0));
      link.influence=(link.influence??link.capital)+units*(policy(v,'routes')?1.25:1);
      m.capital+=units;link.capital+=units;if(g.state)Council.credit(g.towns[id],v,units*500);
      report(g,v,name(g,id)+'入股 '+units*500+' 文，當地商棧持股 '+link.capital+' 份。','good');
    } else report(g,v,name(g,id)+'未能入股，保留現金。');
  }
  const buy=p.mode!=='sell'&&c.i===0, k=p.key;
  const unit=buy?ask(g,id,k):bid(g,v,id,k,c.hero);
  if(buy?unit>c.payLimit:unit<c.floorPrice) {
    report(g,v,name(g,id)+'的'+label(k)+'每件 '+unit+' 文，超出委任價限，保留錢貨。','bad');
    c.abort=true;return;
  }
  const want=buy?min(p.qty,floor(c.cash/unit)):min(quota(m,k,v),c.cargo[k]||0);
  const group=id+'/'+(buy?'B':'S')+'/'+k;
  if(want===0) {c.abort=true;report(g,v,'第 '+c.id+' 商隊已無可交易的錢貨。','bad');return;}
  if(!groups.has(group)) groups.set(group,[]);
  groups.get(group).push({id:c.id,seat:v.id,v,c,link,city:id,k,buy,unit,want});
}
function settle(g,orders) {
  const {city,k,buy}=orders[0], m=g.markets[city], slot=(buy?'b':'s')+k;
  const room=buy?supply(m,k):min(max(...orders.map(o=>quota(m,k,o.v))),floor(m.money/max(...orders.map(o=>o.unit))));
  const cursor=m.turn[slot]||0;
  const allocation=allocate(orders,room,cursor);
  if(total(allocation)>0) m.turn[slot]=(cursor+1)%g.players.length;
  orders.forEach(({v,c,unit,want,link},i)=>{
    const n=allocation[i], sum=n*unit;
    if(buy){add(m.out,k,n);m.money+=sum;c.cash-=sum;add(c.cargo,k,n);c.bought+=n;}
    else {add(m.in,k,n);m.money-=sum;c.cash+=sum;add(c.cargo,k,-n);c.sold+=n;}
    if(sum&&!link.gross) v.fame=min(10000,v.fame+3);
    link.gross+=sum;
    if(n<want) c.p.trips=1;
    if(!n&&!c.manual) c.abort=true;
    report(g,v,'第 '+c.id+' 商隊在'+name(g,city)+(buy?'買入':'售出')+label(k)+' '+n+' 件，共 '+sum+' 文'+(n<want?'，本次訂單未全數成交。':'。'),n?'good':'bad');
  });
}
function unload(v) {
  let done=0;
  for(const [k,n] of Object.entries(v.trade.stash)){
    const loaded=Village.add(v,k,n);
    v.trade.stash[k]-=loaded;done+=loaded;
    if(v.trade.stash[k]===0) delete v.trade.stash[k];
  }
  return done;
}
function finish(g,v,c) {
  v.traders-=c.people-Number(c.hero>=0);
  if(c.manual) refundProvisions(v,c);
  v.gold+=c.cash;
  const t=v.trade, earned=c.cash-c.out;
  t.teams.splice(t.teams.indexOf(c),1);
  t.net+=earned;t.trips++;t.loss+=c.robbed;
  const imports=c.manual?0:c.cargo[c.p.key]||0;
  for(const [k,n] of Object.entries(c.cargo)) if(n) add(t.stash,k,n);
  if(c.ownOx) add(t.stash,'cattle',c.ownOx);
  if(c.ownHorse) add(t.stash,'horse',c.ownHorse);
  unload(v);
  report(g,v,'第 '+c.id+' 商隊返村，現金收支 '+slip(earned)+' 文'+(imports?'，帶回'+label(c.p.key)+' '+imports:'')+(Object.keys(t.stash).length?'。倉滿，貨物留在商棧。':'。'),'event');
  if(!policy(v,'closed_border')&&!c.abort&&c.p.trips>1&&!c.robbed&&!Object.keys(t.stash).length){
    const renewed={...c.p,trips:c.p.trips-1};
    const d=plan(g,v,renewed);
    if(!d.error&&!d.hire&&(!renewed.to||d.net>0)&&Village.food(v)-d.food-d.feed>=v.pop*6&&d.buy<=c.payLimit&&d.sale>=c.floorPrice&&d.q===renewed.qty){
      dispatch(g,v,renewed,true);
      const last=t.teams[t.teams.length-1];
      last.payLimit=min(last.payLimit,c.payLimit);last.floorPrice=max(last.floorPrice,c.floorPrice);
    } else report(g,v,'本次委任結束。'+(d.error||'價格、貨量、人力或留村六日糧不足以照原單續派。'));
  }
}
// 手動商隊。村庫貨、販貨、旅資與封存的糧草分列，只有旅程結束才解封。
const foodList=['rice','cured_meat','ration','fish','noodles','tofu','pickles','wheat','soybean','fresh_meat'];
const freight=c=>total(Object.entries(c.cargo).map(([k,n])=>weight(k)*n))+c.food+c.feed;
const issue=c=>c.p.ox+2*c.p.horse;
const travelDays=(g,c,from,to)=>max(1,ceil(max(1,Core.dist(g,Economy.anchor(g,from),Economy.anchor(g,to)))/(c.pace+(c.cartTech>=9&&(g.towns[Economy.anchor(g,from)]?.works||g.towns[Economy.anchor(g,to)]?.works)?.1:0))));
const homeDays=(g,v,c)=>travelDays(g,c,c.city,v.home);
const safeQty=(n,top=9999)=>Number.isInteger(n)&&n>=0&&n<=top;
const legalGood=k=>typeof k==='string'&&Object.hasOwn(Data.items,k)&&item(k).cat!=='currency'&&value(k)>0;
function earmark(c,source,days,locks={},holder=null) {
  const meal=c.people*days-(c.cartTech>=7?floor(c.p.porters*days/10):0),feed=issue(c)*days-(c.cartTech>=7?floor(c.p.ox*days/10):0);
  let n=feed;
  const move=(k,to,amount)=>{
    if(locks[k])return 0;
    const q=min(source[k]||0,amount);
    if(q){if(holder){const lots=to===c.meals?(c.mealLots??={}):(c.feedLots??={});Industry.move(holder,{stock:to,lots},k,q)}else{source[k]-=q;add(to,k,q);}}
    return q;
  };
  for(const k of ['hemp','rice'])n-=move(k,c.forage,n);
  Core.check(!n,'封存貨品外的苧麻與大米不夠牲畜食用');
  n=meal;
  for(const k of foodList) {
    const u=k==='fresh_meat'?2:1;
    n-=move(k,c.meals,ceil(n/u))*u;
  }
  Core.check(n<=0,'可用口糧不足，請購入大米或解除保貨');
  c.food+=meal-n;c.feed+=feed;
  c.roadFund+=c.wage*days;
  c.endurance+=days;
}
function dailyRations(c) {
  const meal=c.people-(c.cartTech>=7?floor(c.p.porters*c.endurance/10)-floor(c.p.porters*(c.endurance-1)/10):0);let need=meal;
  if(c.leftover&&need){need--;c.leftover=0;}
  for(const k of foodList) {
    const u=k==='fresh_meat'?2:1;
    const n=min(ceil(need/u),c.meals[k]||0);
    if(n){c.meals[k]-=n;need-=n*u;}
  }
  if(need<0)c.leftover=1;
  const forage=issue(c)-(c.cartTech>=7?floor(c.p.ox*c.endurance/10)-floor(c.p.ox*(c.endurance-1)/10):0);let feed=forage;
  for(const k of ['hemp','rice']){
    const n=min(feed,c.forage[k]||0);
    if(n){c.forage[k]-=n;feed-=n;}
  }
  Core.check(need<=0&&!feed&&c.endurance>0&&c.roadFund>=c.wage,'旅途補給帳異常');
  if(c.modern)c.travelExpense=(c.travelExpense||0)+c.wage;
  c.food-=meal;c.feed-=forage;c.roadFund-=c.wage;c.endurance--;
}
function refundProvisions(v,c){ 
  for(const bag of [c.meals,c.forage])for(const [k,n] of Object.entries(bag))if(n)add(v.trade.stash,k,n);
  if(c.leftover){
    if(v.rationLeft){v.rationLeft=0;add(v.trade.stash,'fresh_meat',1);}
    else v.rationLeft=1;
  }
  c.cash+=c.roadFund;
}
function manualPlan(g,v,a) {
  const {porters=1,guard=0,ox=1,horse=0,hero=-1,to,days=8,cash=700}=a;
  const check=Core.check;
  check(typeof to==='string'&&Object.hasOwn(g.markets,to)&&!forbidden(v,to,g,v.home),'請選擇未交戰的城市');
  check(leaderOK(v,hero),'請選擇空閒的將領');
  check(safeQty(porters,5)&&porters&&safeQty(guard,3)&&safeQty(ox,5)&&safeQty(horse,8),'人員或牲畜數量不符');
  check(safeQty(cash,1000000)&&safeQty(days,90)&&days>0,'隨隊現銀或停留日數不符');
  check(v.trade.teams.length<2+rank(v,'post'),'已達商隊上限');
  const stock={...v.stock},cargo={},staff=porters+guard,people=staff+Number(hero>=0);
  const hire=max(0,staff-Village.idle(v));
  check(hire<=v.gate&&v.pop+hire<=Village.housing(v),'閒人或床位不足，請先調派村民');
  for(let i=0;i<4;i++){
    const key=a['k'+i],qty=a['n'+i]??0;
    check(safeQty(qty),'裝貨件數有誤');
    if(!qty)continue;
    check(legalGood(key),'請選擇裝載貨物');
    check((stock[key]||0)>=qty,label(key)+'庫存不足');
    stock[key]-=qty;add(cargo,key,qty);
  }
  const ownOx=min(ox,stock.cattle||0),ownHorse=min(horse,stock.horse||0);
  if(ownOx)stock.cattle-=ownOx;
  if(ownHorse)stock.horse-=ownHorse;
  const wage=dailyCost(v,porters,guard,ox-ownOx,horse-ownHorse);
  const c={manual:true,p:{mode:'manual',to,porters,guard,ox,horse,trips:1},hero,guard,tech:rank(v,'trade'),
    pace:speed(v,hero)*(horse>=people?1.15:1),deterrence:skill(v,hero,'威壓'),cap:porterLoad(v,hero,porters,ox,horse),
    people,ownOx,ownHorse,cash,cargo,food:0,feed:0,meals:{},forage:{},wage,roadFund:0,endurance:0,
    locked:{},orders:[],robbed:0,bought:0,sold:0,city:null,homeward:false,outbound:true,i:0};
  c.left=travelDays(g,c,v.home,to);c.legs=[{from:v.home,to,days:c.left}];
  const roundTrip=c.left+travelDays(g,c,to,v.home);
  earmark(c,stock,roundTrip+days);
  check(freight(c)<=c.cap,'超出運力 '+(freight(c)-c.cap)+'，請減貨或增加牛馬');
  c.out=c.cash+c.roadFund;
  check(v.gold>=c.out+hire*60,'需 '+(c.out+hire*60)+' 文，請減少隨隊現銀或旅程');
  return {c,stock,hire,staff,roundTrip};
}
function pack(g,v,a){
  if(g.economy){
    const load=[];
    for(let j=0;j<4;j++)if(a['n'+j])load.push({k:a['k'+j],n:a['n'+j],q:0});
    return Voyages.act(g,v,{type:'t.launch',plan:{title:'行旅',auto:false,cash:a.cash??700,days:a.days??8,keep:0,porters:a.porters??1,hero:a.hero??-1,ox:a.ox??1,horse:a.horse??0,guard:a.guard??0,place:'home',stopLoss:0,trips:1,load,route:[{to:a.to,invest:0,list:[]}]}})
  }
  const {c,stock,hire,staff}=manualPlan(g,v,a);
  if(hire)Village.act(g,v,{type:'v.hire',n:hire});
  v.stock=stock;v.gold-=c.out;v.traders+=staff;c.id=++g.caravanId;
  v.trade.teams.push(c);
  report(g,v,'第 '+c.id+' 商隊攜現銀 '+c.cash+' 文，'+c.left+' 日後抵達'+name(g,c.p.to)+'。');
  return '商隊已啟程，抵達後可親自買賣';
}
function travel(g,v,c,to,home) {
  if(c.p.cart===3)Core.check(Voyages.road(g,c.city,to)&&Voyages.road(g,to,v.home),'重載限幹道，請檢查去程和回程');
  const n=travelDays(g,c,c.city,to);
  Core.check(!c.orders.length,'請先等候交割或撤回貨單');
  Core.check(home||!forbidden(v,to,g,c.city),'目的地交戰中');
  Core.check(home||c.city!==to,'已在此城');
  const reserve=home?0:travelDays(g,c,to,v.home)+1;
  Core.check(n+reserve<=c.endurance,'需要 '+(n+reserve)+' 日糧草及旅費，請先補給或改道');
  c.left=n;c.legs=[{from:c.city,to,days:n}];
  c.city=null;c.p.to=to;c.homeward=home;c.outbound=false;
}
function manualAct(g,v,a) {
  const c=v.trade.teams.find(t=>t.manual&&t.id===a.id);
  const {key:k,n}=a,check=Core.check;
  check(c&&c.city,'請先等候商隊到站');
  check(!c.auto,'委任商隊請先接手經商');
  if(a.type==='t.sail'){
    const home=a.home===true;
    check(home||typeof a.to==='string'&&(Object.hasOwn(g.markets,a.to)||c.modern&&Economy.isVillage(g,a.to)&&a.to!=='P'+v.id),'請選擇城市');
    travel(g,v,c,home?v.home:a.to,home);
    return (home?'已啟程返村':'已前往'+name(g,c.p.to))+'，需 '+c.left+' 日';
  }
  if(a.type==='t.cancel'){c.orders=[];return '本站貨單已撤回';}
  if(a.type==='t.restock'){
    check(!c.orders.length,'請先等待交割或撤回貨單');
    check(safeQty(n,90)&&n>0&&c.cash>=n*c.wage,'隨隊現銀不足或補給日數不符');
    const draft=structuredClone(c);
    earmark(draft,draft.cargo,n,c.locked,c.modern?draft:null);
    check(freight(draft)<=c.cap,'封存口糧後超載');
    draft.cash-=n*c.wage;
    Object.assign(c,draft);
    return '已從貨艙與現銀另封 '+n+' 日糧草、旅費';
  }
  check(legalGood(k),'請選擇商品');
  if(c.modern&&a.type==='t.order'){
    check(!forbidden(v,c.city,g)&&c.endurance>homeDays(g,v,c),'停市或僅餘返程補給');
    return Voyages.addOrder(g,v,c,a)
  }
  check(!c.orders.some(o=>o.k===k),'此貨品已列單，請先撤回貨單');
  if(a.type==='t.lock'){
    check(c.cargo[k]>0,'貨艙沒有此商品');
    c.locked[k]=!c.locked[k];
    return c.locked[k]?'已保貨，禁止出售與轉作補給':'已解除保貨';
  }
  check(c.endurance>homeDays(g,v,c),'僅餘返程補給，請補充或返村');
  check(safeQty(n)&&n>0&&typeof a.buy==='boolean','請輸入正確件數');
  const city=c.city,m=g.markets[city],buy=a.buy,unit=buy?ask(g,city,k):bid(g,v,city,k,c.hero);
  check(!forbidden(v,city,g),'兩軍交戰，暫停交易');
  check(unit===a.limit,'牌價已變動，請重新確認');
  if(buy){
    const buys=c.orders.filter(o=>o.buy);
    check(supply(m,k)>=n,'城內貨源不足');
    check(total(buys.map(o=>o.limit*o.n))+n*unit<=c.cash,'隨隊現銀不足，請先完成售貨');
    check(freight(c)+total(buys.map(o=>weight(o.k)*o.n))+weight(k)*n<=c.cap,'運力不足，請先卸貨');
  }else{
    check(!c.locked[k]&&c.cargo[k]>=n,'此商品已保貨或貨量不足');
    check(n<=quota(m,k,v)&&unit*n<=m.money,'超過當地可收購額');
  }
  c.orders.push({k,buy,n,limit:unit});
  return '已列入貨單，下一日交割';
}
function manualMarket(g,v,c,groups) {
  const city=c.city,m=g.markets[city],link=v.trade.links[city];
  for(const {k,buy,n,limit} of c.orders){
    const unit=buy?ask(g,city,k):bid(g,v,city,k,c.hero);
    if(forbidden(v,city,g)||(buy?unit>limit:unit<limit)){
      report(g,v,'第 '+c.id+' 商隊的'+label(k)+'超出價限或市集停市，未交割。','event');
      continue;
    }
    const group=city+'/'+(buy?'B':'S')+'/'+k;
    if(!groups.has(group))groups.set(group,[]);
    groups.get(group).push({id:c.id,seat:v.id,v,c,link,city,k,buy,unit,want:n});
  }
  if(c.orders.length)g.halt=true;
  c.orders=[];
}
function manualDay(g,v,c,groups,returned,stops) {
  if(c.city && (c.endurance<=homeDays(g,v,c)||forbidden(v,c.city,g))){
    c.orders=[];
    travel(g,v,c,v.home,true);
    report(g,v,'第 '+c.id+' 商隊僅餘返程糧草，已自動返村。','event');
  }
  dailyRations(c);
  if(c.city){
    if(c.modern){Industry.sync({stock:c.meals,lots:c.mealLots});Industry.sync({stock:c.forage,lots:c.feedLots});stops.push([v,c])}
    else manualMarket(g,v,c,groups);
    if(!c.auto&&c.endurance===homeDays(g,v,c))report(g,v,'第 '+c.id+' 商隊僅餘返程補給。若不補給，下回合自動返村。','event');
    return;
  }
  if(!interception(g,v,c)&&Core.rand(g)<(policy(v,'closed_border')?.5:1)*chance(c)){
    const lost=ceil(c.cash*.12);c.cash-=lost;c.robbed+=lost;
    let goods=0;
    for(const [k,q] of Object.entries(c.cargo)){
      const n=ceil(q*.12);
      if(c.modern)c.robbed+=round(total(Industry.take(c,k,n).map((z,j)=>z*Industry.base(k,j+1))));
      else{c.cargo[k]-=n;c.robbed+=n*value(k)}goods+=n;
    }
    report(g,v,'第 '+c.id+' 商隊遇襲，損失 '+lost+' 文及 '+goods+' 件貨物，旅資糧草無損。','bad');
  }
  if(g.state&&!c.homeward&&!Fronts.open(g,c.p.to,c.legs[0].from))c.turnBack=true;
  if(--c.left>0)return;
  if(c.homeward){returned.push([v,c]);return;}
  c.city=c.p.to;
  if(c.modern)return Voyages.arrived(g,v,c);
  const link=v.trade.links[c.city]??={capital:0,gross:0,visits:0};
  link.day=g.day;link.visits++;
  report(g,v,'第 '+c.id+' 商隊已抵'+name(g,c.city)+'。請到商行開市、轉往下一城或返村。','event');
}

// 以當日實際經過的官道路段比對攔截位置，返程亦按其自身方向計算。
function interception(g,v,c){
 if(!g.state||!g.wars.length)return false;
 const leg=c.legs[c.i||0];if(!leg)return false;
 const a=Economy.anchor(g,leg.from),b=Economy.anchor(g,leg.to);
 if(!g.towns[a]||!g.towns[b]||a===b)return false;
 const path=Core.path(a,b),d=Core.dist(g,a,b),begin=d*(leg.days-c.left)/leg.days,end=begin+d/leg.days;
 let offset=0,first=null;
 for(let i=1;i<path.length;i++){
  const p=path[i-1],q=path[i],span=Core.dist(g,p,q);
  for(const w of g.wars){
   if(!w.men||w.lock||w.back||!w.ready||!['ambush','intercept'].includes(w.stance)||!Fronts.war(g,w.owner,1)||w.raided===g.day)continue;
   const u=Fronts.roadEnd(w),t=Fronts.roadStart(w),f=w.progress/w.duration;
   const at=offset+span*(p===u&&q===t?f:p===t&&q===u?1-f:Infinity);
   if(at>begin&&at<=end&&(!first||at<first.at))first={w,at}
  }
  offset+=span
 }
 if(!first)return false;
 const {w}=first;w.raided=g.day;
 const guard=Math.max(0,c.guard-(c.injured||0)),ambush=Fronts.concealed(g,w);
 const resistance=guard*(1+(c.deterrence||0))*(c.cartTech>=5?1.15:1);
 const pressure=Math.min(w.men,Math.max(1,c.people))*(ambush?1.5:1);
 const escape=Fronts.guardCaravan(g,w,c,guard,v);
 let lost=0,goods=0;
 if(!escape){
  const share=pressure/(pressure+resistance);
  lost=ceil(c.cash*share);c.cash-=lost;c.robbed+=lost;w.fund+=lost;
  const bag=w.spoils??={stock:{}};
  let free=max(0,Fronts.campSpace(w));
  for(const [k,n] of Object.entries(c.cargo)){
   const amount=min(ceil(n*share),floor(free/max(1,weight(k))));if(!amount)continue;
   if(c.modern){
    const lots=Industry.take(c,k,amount);
    lots.forEach((num,j)=>{if(num){Industry.put(bag,k,num,j+1);c.robbed+=round(num*Industry.base(k,j+1))}})
   }else{c.cargo[k]-=amount;Industry.put(bag,k,amount);c.robbed+=amount*value(k)}
   free-=amount*weight(k);goods+=amount
  }
 }
 report(g,v,'第 '+c.id+' 商隊在'+name(g,a)+'至'+name(g,b)+'遭敵軍'+(ambush?'伏擊':'截擊')+'，'+guard+' 名護衛'+(escape?'突圍成功。':'未能攔住敵軍，遭奪 '+lost+' 文、'+goods+' 件。'),escape?'event':'bad');
 return true
}
function tick(g) {
  if(g.marketSeason!==floor((g.day-1)/30)) refresh(g);
  Economy.before(g);
  const groups=new Map(), returned=[],stops=[];
  for(const v of g.players) {
    unload(v);
    if(g.economy)Voyages.unload(v);
    for(const c of v.trade.teams) {
      if(c.manual){manualDay(g,v,c,groups,returned,stops);continue;}
      c.food-=c.people;
      c.feed-=c.p.ox+2*c.p.horse;
      Core.check(c.food>=0&&c.feed>=0,'商隊補給帳異常');
      if(!interception(g,v,c)&&Core.rand(g)<(policy(v,'closed_border')?.5:1)*chance(c)) {
        const lost=ceil(c.cash*.12), cargo=ceil((c.cargo[c.p.key]||0)*.12);
        c.cash-=lost;
        if(cargo) c.cargo[c.p.key]-=cargo;
        c.robbed+=lost+cargo*value(c.p.key);
        report(g,v,'第 '+c.id+' 商隊遇襲，損失 '+lost+' 文'+(cargo?'與'+label(c.p.key)+' '+cargo+' 件':'')+'，隨行糧草無損。','bad');
      }
      if(--c.left>0) continue;
      if(c.i===c.legs.length-1) returned.push([v,c]);
      else {
        stage(g,v,c,groups);
        c.left=c.legs[++c.i].days;
      }
    }
  }
  // 同日報價先鎖定，依固定順序交割；抵達順序、封包順序都不影響配額。
  for(const key of [...groups.keys()].sort()) settle(g,groups.get(key));
  if(stops.length)Voyages.clear(g,stops);
  if(g.economy)for(const v of g.players)Economy.guests(g,v);
  for(const [v,c] of returned) if(c.modern)Voyages.finish(g,v,c);else finish(g,v,c);
}
function routes(g,v){
  return v.trade.teams.map(c=>{
    const l=c.legs[c.i];
    return {from:Economy.anchor(g,l.from),to:Economy.anchor(g,l.to),progress:1-c.left/l.days,name:'第 '+c.id+' 商隊'};
  });
}
function act(g,v,a) {
  if(['t.pack','t.send'].includes(a.type))Core.check(!policy(v,'closed_border'),'閉關抑商期間暫停派出新商隊');
  if(a.type==='t.pack')return pack(g,v,a);
  if(['t.order','t.cancel','t.lock','t.restock','t.sail'].includes(a.type))return manualAct(g,v,a);
  if(a.type==='t.send'){
    if(!g.economy)return dispatch(g,v,a);
    // 接收上一版的單品編制，轉用新貨艙與分級報價。舊存檔中的在途商隊仍依既定貨單返村。
    const d=plan(g,v,a);Core.check(!d.error,d.error);
    const {mode,from,to,hero,guard,porters,ox,horse,trips,key,invest}=d.p;
    const stop=(city,buy,n)=>({to:city,invest:n,list:[{k:key,n:d.q,buy,q:0,
      pct:min(500,max(1,(buy?ceil:floor)(100*(buy?d.payLimit:d.floorPrice)/value(key))))}]});
    const route=[stop(from,mode!=='sell',invest)];
    if(mode==='run')route.push(stop(to,false,0));
    return Voyages.act(g,v,{type:'t.launch',plan:{title:'舊商路',auto:true,cash:d.cash,days:8,keep:0,porters,hero,guard,ox,horse,place:'home',stopLoss:0,trips,route,load:mode==='sell'?[{k:key,n:d.q,q:0}]:[]}})
  }
  if(a.type==='t.unload') return '裝卸入庫 '+unload(v)+' 件';
  if(a.type==='t.stop'||a.type==='t.once'){
    const c=v.trade.teams.find(x=>x.id===a.id);
    Core.check(c&&!c.manual,'找不到委任商隊');
    c.p.trips=1;
    if(a.type==='t.stop') c.abort=true;
    return c.abort?'停止沿途交易，仍循既定路線返村':'本次返村後不再續派';
  }
  if(g.economy)return Economy.act(g,v,a);
  Core.check(false,'未知商行命令');
}


// 舊版戰役回歸測試的範例商路。只在命令列測試時匯出。
function openings(g,v){
  const towns=Object.values(g.towns);
  const pairs=[];
  for(const a of towns) for(const key of a.goods){
    const price=ask(g,a.id,key);
    if(price>v.gold||supply(g.markets[a.id],key)===0) continue;
    for(const b of towns){
      if(a===b||!g.markets[b.id].high.includes(key)||forbidden(v,a.id,g)||forbidden(v,b.id,g)) continue;
      const qty=min(250,max(1,floor(v.gold*.38/price)));
      const d=plan(g,v,{mode:'run',from:a.id,to:b.id,key,qty});
      if(d.net>0&&d.q>0){
        d.score=d.net/(d.days**1.35)*(d.error?0.03:1);
        pairs.push(d);
      }
    }
  }
  pairs.sort((a,b)=>b.score-a.score);
  const selected=[];
  for(const d of pairs){
    if(selected.some(s=>s.p.key===d.p.key))continue;
    selected.push(d);
    if(selected.length===3)break;
  }
  return selected;
}
const opt=(val,text,current)=>`<option value="${val}" ${val===current?'selected':''}>${text}</option>`;
const chooser=(title,key,options)=>`<label>${title}<select onchange="Trade.change({${key}:this.value})">${options}</select></label>`;
const num=(title,key,n,lo,hi)=>`<label>${title}<input type="number" min="${lo}" max="${hi}" value="${n}" onchange="Trade.change({${key}:Math.min(${hi},Math.max(${lo},Math.trunc(Number(this.value)||0)))})"></label>`;
const btn=(title,run,css='ghost',disabled=false)=>`<button class="${css}" ${disabled?'disabled':''} onclick="${run}">${title}</button>`;
const action=(p)=>Core.escape(JSON.stringify(p)).replaceAll('"','&quot;');
function change(fields) {
  UI.ui.tPrefs={...UI.ui.tPrefs,...fields};
  UI.refresh();
}
function sortCities(g,v){
  return Object.keys(g.towns).sort((a,b)=>Core.dist(g,v.home,a)-Core.dist(g,v.home,b));
}
function offers(g,v,id) {
  const m=g.markets[id];
  return [...new Set(m.low.concat(regular(),m.secondary||[],Object.keys(m.in)))].filter(k=>supply(m,k)>0);
}
const leaderChoice=(v,hero,field='hero')=>`<label>領隊將領<select onchange="Trade.change({${field}:+this.value})">${opt(-1,'交由伙計帶隊',hero)}${v.heroes.map((h,i)=>leaderOK(v,i)?opt(i,Core.escape(h.name||'將領')+' · 商才 '+(h.trade||0),hero):'').join('')}</select></label>`;
const orderBtn=(label,a,css='',blocked=false)=>btn(label,`UI.act(${action(a)})`,css,blocked);
const note=(txt)=>`<div class="tr-note">${txt}</div>`;
function manualStart(g,v,local){
  const ids=sortCities(g,v);
  const p={type:'t.pack',to:local.mTo||ids[0],days:local.mDays??8,cash:local.mCash??700,
    porters:local.mPorters??1,guard:local.mGuard??0,ox:local.mOx??1,horse:local.mHorse??0,hero:leaderOK(v,local.mHero)?local.mHero:-1};
  const stock=Object.keys(v.stock).filter(k=>legalGood(k)&&v.stock[k]>0);
  let packs='';
  for(let i=0;i<4;i++){
    const key=local['mk'+i]??(i===0&&stock.includes('wood')?'wood':'');
    p['k'+i]=key;
    p['n'+i]=key?(local['mn'+i]??(i===0?20:1)):0;
    const list=opt('','不裝貨',key)+stock.map(k=>opt(k,label(k)+' · 庫存 '+count(v,k),key)).join('');
    packs+=`<div class="tr-bag">${chooser('貨位 '+(i+1),'mk'+i,list)}${num('件數','mn'+i,p['n'+i],0,9999)}</div>`;
  }
  let d,warning='';
  try{d=manualPlan(g,v,p);}catch(e){warning=e.message;}
  const c=d?.c;
  const mounted=p.horse>=p.porters+p.guard+Number(p.hero>=0);
  return `<div class="tr-sheet">
    <div class="tr-head">裝貨出村 <small>到站後自行買賣或改道</small></div>
    <div class="tr-grid">${chooser('第一站','mTo',ids.map(id=>opt(id,name(g,id)+' · '+duration(g,v,v.home,id,mounted,p.hero)+' 日',p.to)).join(''))}
    ${leaderChoice(v,p.hero,'mHero')}${num('隨隊現銀','mCash',p.cash,0,1000000)}${num('往返外多備日數','mDays',p.days,1,90)}
    ${num('挑夫','mPorters',p.porters,1,5)}${num('護衛','mGuard',p.guard,0,3)}${num('耕牛','mOx',p.ox,0,5)}${num('馬匹','mHorse',p.horse,0,8)}</div>
    <div class="tr-manifest">${packs}</div>
    ${c?`<div class="tr-quote"><div>負重 ${freight(c)} / ${c.cap}　·　首站往返 ${d.roundTrip} 日<br>
      <small>封存 ${c.food} 糧、${c.feed} 草與 ${c.roadFund} 文旅費，足 ${c.endurance} 日</small></div>
      <div class="tr-net"><small>本次撥款</small><strong>${c.out+d.hire*60} 文</strong></div></div>
      ${note((d.hire?'含安置 '+d.hire+' 名流民。':'')+'自備牛 '+c.ownOx+'、馬 '+c.ownHorse+'，不足部分租用。旅費每日 '+c.wage+' 文，停留照扣，返村退回餘額。')}`:`<p class="tr-red">${Core.escape(warning)}</p>`}
    <div class="tr-submit"><small>村庫 ${v.gold} 文 · 先裝貨，再以餘糧與苧麻備餐</small>${orderBtn('帶隊啟程',p,'',!d)}</div>
  </div>`;
}
function pier(g,v,c,local) {
  const city=c.city, m=g.markets[city],back=homeDays(g,v,c),free=c.endurance-back;
  const stock=offers(g,v,city),goods=Object.keys(c.cargo).filter(k=>c.cargo[k]>0);
  const buy=stock.includes(local.mBuy)?local.mBuy:stock[0],sell=goods.includes(local.mSell)?local.mSell:goods[0];
  const purchases=c.orders.filter(o=>o.buy);
  const cash=c.cash-total(purchases.map(o=>o.n*o.limit));
  const room=c.cap-freight(c)-total(purchases.map(o=>o.n*weight(o.k)));
  const ticket=(k,b)=>{
    if(!k)return note(b?'城內沒有現貨':'貨艙尚無商品');
    const q=b?'mBuyQty':'mSellQty';
    const unit=b?ask(g,city,k):bid(g,v,city,k,c.hero);
    const limit=b?min(floor(cash/unit),supply(m,k),floor(room/weight(k)),9999):min(c.cargo[k],quota(m,k,v),floor(m.money/unit),9999);
    const n=min(local[q]??10,max(limit,1));
    const list=b?stock.map(x=>opt(x,label(x)+' · '+ask(g,city,x)+' 文 · 餘 '+supply(m,x),k)):
      goods.map(x=>opt(x,label(x)+' · '+bid(g,v,city,x,c.hero)+' 文 · 有 '+c.cargo[x],k));
    const blocked=c.orders.some(o=>o.k===k)||!free||(!b&&c.locked[k])||!limit||forbidden(v,city,g);
    const reason=!free?'僅餘返程補給':!b&&c.locked[k]?'已保貨':!limit?(b?'現金或載重不足':'收購額用盡'):forbidden(v,city,g)?'停市':'已列單';
    return `${chooser(b?'買入 · 市集現貨':'出售 · 隨隊貨物',b?'mBuy':'mSell',list.join(''))}
      <div class="tr-qty">${num('件數',q,n,1,max(1,limit))}${btn('最大',`Trade.change({${q}:${max(1,limit)}})`,'ghost',!limit)}
      ${orderBtn(blocked?reason:(b?'訂購 ':'出售 ')+n*unit+' 文',{type:'t.order',id:c.id,key:k,n,buy:b,limit:unit},'',blocked)}</div>`;
  };
  const replenish=local.mAdd??3;
  const stops=Object.keys(g.towns).filter(k=>k!==city&&!forbidden(v,k)).sort((a,b)=>Core.dist(g,city,a)-Core.dist(g,city,b));
  const target=stops.includes(local.mNext)?local.mNext:stops[0];
  const goDays=k=>travelDays(g,c,city,k)+travelDays(g,c,k,v.home)+1;
  const pending=c.orders.length>0;
  const goodsBill=c.orders.map(o=>`<div class="tr-line"><span>${o.buy?'買':'售'}　${label(o.k)} ×${o.n}</span><small>${o.buy?'最高':'最低'} ${o.limit} 文／件</small><b>${o.buy?'−':'＋'}${o.n*o.limit} 文</b></div>`).join('');
  return `<div class="tr-head">${name(g,city)} · 第 ${g.day} 日 <small>留市 ${free} 日後須返村</small></div>
   <div class="tr-submit tr-wallet"><span>尚可動用 <b>${cash} 文</b></span><span>可載 <b>${room}</b></span><span>回程 <b>${back} 日</b></span></div>
   <div class="tr-tags"><b>本地特產</b>${m.low.map(k=>btn(label(k)+' '+ask(g,city,k)+'文',`Trade.change({mBuy:'${k}'})`,'ghost',!supply(m,k))).join('')}</div>
   <div class="tr-tags"><b>本城求購</b>${m.high.map(k=>`<span>${label(k)} ${bid(g,v,city,k,c.hero)}文</span>`).join('')}</div>
   <div class="tr-manifest"><div>${ticket(buy,true)}</div><div>${ticket(sell,false)}</div></div>
   ${pending?`<div class="tr-order">${goodsBill}<div class="tr-submit">${orderBtn('撤回貨單',{type:'t.cancel',id:c.id},'ghost')}${orderBtn('下一日交割',{type:'next',n:1},'gold',!!g.ready?.[v.id])}</div></div>`:''}
   ${note('依成交日牌價與配額交割，價差超限不成交。今日售貨所得交割後才能動用。')}
   <div class="tr-head">補給與去向</div>
   <div class="tr-submit">${num('加備日數','mAdd',replenish,1,90)}<small>從未保貨的庫存取 ${replenish*c.people} 糧、${replenish*issue(c)} 草<br>另撥 ${replenish*c.wage} 文旅資，草料優先用麻、其次用米。</small>
   ${orderBtn('撥作補給',{type:'t.restock',id:c.id,n:replenish},'ghost',pending)}</div>
   <div class="tr-submit tr-next">${chooser('下一城 · 含留市一日及返村共需','mNext',stops.map(k=>opt(k,name(g,k)+' · '+goDays(k)+' 日',target)).join(''))}
   ${orderBtn('轉往下一城',{type:'t.sail',id:c.id,to:target},'ghost',pending||!target||goDays(target)>c.endurance)}
   ${orderBtn('返村 · '+back+' 日',{type:'t.sail',id:c.id,home:true},'',pending)}</div>
   ${note('轉往下一城前需備足回程糧草及旅費。只剩回程用量時，下一日自動啟程返村。')}`;
}
function manualTeam(g,v,c,local){
  const id=c.id,l=c.legs[0],cargo=Object.entries(c.cargo).filter(([,n])=>n>0);
  const title='第 '+id+' 商隊 · '+(c.city?name(g,c.city)+'停靠中':(c.homeward?'返村':'前往'+name(g,l.to))+' · '+c.left+' 日');
  if(!local)return `<div class="tr-sheet tr-submit"><b>${title}</b>${btn('查看商隊',`Trade.change({tab:'manual',mid:${id}})`,'')}</div>`;
  return `<div class="tr-sheet">
    <div class="tr-submit"><b>${title}</b>${c.city?'':orderBtn('行至事件',{type:'next',n:30},'ghost',!!g.ready?.[v.id])}</div>
    ${!c.city?`<div class="tr-progress"><b style="width:${round((1-c.left/l.days)*100)}%"></b></div>`:''}
    ${note((c.hero>=0?Core.escape(v.heroes[c.hero].name)+' 領隊 · ':'')+c.people+' 人 · 牛 '+c.p.ox+' · 馬 '+c.p.horse+' · 護衛 '+c.guard+' · 行路遇襲率 '+(chance(c)*(policy(v,'closed_border')?50:100)).toFixed(2)+'%')}
    <div class="tr-quote"><div>負重 ${freight(c)} / ${c.cap} · 補給 ${c.endurance} 日<br><small>封存 ${c.food} 糧、${c.feed} 草與 ${c.roadFund} 文旅費</small></div>
      <div class="tr-net"><small>隨隊現銀</small><strong>${c.cash} 文</strong></div></div>
    <div class="tr-tags"><b>貨艙</b>${cargo.map(([k,n])=>c.city?orderBtn((c.locked[k]?'已保 · ':'')+label(k)+' ×'+n,{type:'t.lock',id,key:k},c.locked[k]?'':'ghost',c.orders.some(o=>o.k===k)):`<span>${label(k)} ×${n}</span>`).join('')||'空艙'}</div>
    ${c.city?(cargo.length?note('點擊貨品切換保貨。保貨後不會出售或充作補給，仍可能遇劫。'):'')+pier(g,v,c,local):''}
  </div>`;
}
function manualView(g,v,local){
  const teams=v.trade.teams.filter(c=>c.manual);
  const c=teams.find(t=>t.id===local.mid)||teams.find(t=>t.city)||teams[0];
  if(!c)return manualStart(g,v,local);
  const tabs=teams.map(t=>btn('第 '+t.id+' 隊',`Trade.change({mid:${t.id}})`,local.mid!==0&&c===t?'':'ghost')).join('');
  const reset=btn('另組商隊','Trade.change({mid:0})',local.mid===0?'':'ghost');
  return `<div class="tr-tags">${tabs}${reset}</div>`+(local.mid===0?manualStart(g,v,local):manualTeam(g,v,c,local));
}
function teams(g,v){
  return v.trade.teams.map(c=>{
    if(c.manual)return manualTeam(g,v,c);
    const l=c.legs[c.i],remaining=c.left+total(c.legs.slice(c.i+1).map(x=>x.days));
    const mode=c.abort?'停止交易':c.i===c.legs.length-1?'回村':name(g,l.to);
    const wrap=btn('停止交易',`UI.act({type:'t.stop',id:${c.id}})`,'ghost',c.abort||c.i===c.legs.length-1);
    return `<div class="tr-sheet tr-team">
      <div class="tr-submit"><b>第 ${c.id} 商隊 · ${label(c.p.key)}　→　${mode}</b><span>尚需 ${remaining} 日返村</span></div>
      <div class="tr-progress"><b style="width:${round(100*(c.days-remaining)/c.days)}%"></b></div>
      <div class="tr-submit"><small>隨隊 ${c.cash} 文 · 載貨 ${c.cargo[c.p.key]||0} 件 · 餘糧 ${c.food} · 餘草 ${c.feed}<br>
      ${c.people} 人 · 日遇襲率 ${(chance(c)*(policy(v,'closed_border')?50:100)).toFixed(2)}% · 本單剩 ${c.p.trips} 趟</small>
      <div>${c.p.trips>1?btn('取消續派',`UI.act({type:'t.once',id:${c.id}})`):''}${wrap}</div></div>
    </div>`;
  }).join('');
}
function journal(g,v) {
  const t=v.trade;
  const links=Object.entries(t.links).filter(([,s])=>s.capital>0);
  return `${teams(g,v)||'<div class="tr-note">目前沒有在途商隊。</div>'}
    ${links.length?`<div class="tr-head">各地持股</div><div class="tr-sheet">${links.map(([id,s])=>`<div class="tr-line"><b>${name(g,id)}</b><span>${s.capital} 股 · 占 ${round(share(v,id)*100)}%</span>銷價加成 ${round(15*share(v,id))}%</div>`).join('')}</div>`:''}
    <div class="tr-head">往來流水 <small>含買貨、售貨、路費與入股，招募由村費支應</small></div>
    <div class="tr-sheet">${t.reports.map(r=>`<div class="tr-entry"><span>第 ${r.day} 日</span><div class="${r.kind==='bad'?'tr-red':''}">${Core.escape(r.s)}</div></div>`).join('')||'派出第一支商隊後，買賣明細會記在此處。'}</div>`;
}
function view(g,v,tab,ui={}) {
  if(g.economy)return Commerce.view(g,v,ui);
  return ui.tPrefs?.tab==='ledger'?journal(g,v):manualView(g,v,ui.tPrefs||{});
}
globalThis.Trade={regular,refresh,init,tick,act,view,routes,change,plan,...(typeof document==='undefined'?{openings}:{}),allocate,ask,bid,quota,supply,share,weight,forbidden,freight,leaderOK,porterLoad,speed,dailyCost,earmark,travelDays,travel,gradeQuote,manualTeam,manualStart,teams,journal,offers,chance};
if(typeof module==='object'&&module.exports)require('./commerce.js');
})();
