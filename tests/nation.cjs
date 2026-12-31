'use strict';
const assert=require('node:assert/strict');
for(const k of ['data','village','trade','battle','core','dev'])require('../'+k+'.js');
const clone=g=>JSON.parse(JSON.stringify(g));
let g;
{
 const tech=Object.fromEntries([...'CEFBADGIM'].map(k=>[k,0]));
 assert.equal(new Set(Fronts.policies.slice(1).map(p=>p.study)).size,12);
 for(let i=1;i<=12;i++){
  const p=Fronts.policies[i];
  assert.equal(Fronts.development(i,tech)[0],p.study[0]);
  assert.equal(Core.count(Fronts.force(10000,i)),10000);
  for(const id of p.goals)assert.ok(Data.towns[id]);
  for(const k of p.preferred)assert.equal(Fronts.heritage(i,k),2)
 }
 const world=Core.newGame({seed:27013});
 assert.ok(Fronts.rel(world,1,5).trust[0]<Fronts.rel(world,5,6).trust[0]);
 assert.equal(Fronts.war(world,1,5),false);
 console.log('十二國產業、研發、編制與開局互信通過')
}
const reset=(n=1)=>g=Core.newGame({mode:'long',sites:[0,1,2,3,4].slice(0,n),seed:27013});
const act=(a,i=0)=>g=Core.apply(g,i,a).g;
const court=(op,a={},i=0)=>act({type:'state',op,...a},i);
const bad=f=>{const before=JSON.stringify(g);assert.throws(f);assert.equal(JSON.stringify(g),before)};
function end(n=1,skip=false){
 for(let j=0;j<n;j++){
  for(let i=0;i<g.players.length;i++)act({type:'next',n:1},i);
  while(!skip&&g.battles.length){const b=g.battles[0];act({type:'result',battle:b.id,orders:[]},b.actor)}
 }
}
function total(f){return Nation.cities(g).reduce((a,t)=>a+f(t,t.district),0)}
for(const n of [1,5]){
 reset(n);
 assert.equal(total((t,p)=>p.parts.length),101);
 assert.equal(total((t,p)=>p.pop),18415);
 assert.equal(total(t=>t.men),1108);assert.equal(total(t=>t.levies),372);
 assert.equal(total((t,p)=>p.food+t.grain),18415*160);
 assert.equal(total((t,p)=>p.gold),18415*90);
 assert.equal(Object.keys(g.state.relations).length,66);
 assert.deepEqual(g.towns.C05.district.parts.map(b=>b.pop),[111,59]);
 for(let season=1;season<=4;season++){
  end(29);
  assert.equal(g.marketSeason,season-1);assert.equal(g.day,season*30);
  end();
  assert.equal(g.marketSeason,season);assert.equal(g.economy.season,season);
  assert.equal(g.markets.C02.day,g.day);
  assert.ok(g.players.every(v=>v.admin.season===season));
  const snapshot=clone(g);Core.validate(snapshot);Core.validate(snapshot);assert.deepEqual(clone(snapshot),clone(g))
 }
}
console.log('一村及五村分戶、戶籍、四季同步、年度換季重讀通過');
reset();
const old=clone(g);delete old.state;
for(const t of Object.values(old.towns))delete t.district;
old.wars.push({owner:1,from:'C06',to:'N04',men:5,food:35,arrival:7});old.towns.C06.men-=5;
const existing=old.towns.C06.men,grains=old.towns.C06.grain;
Core.validate(old);assert.equal(old.towns.C06.district.away,5);
assert.equal(old.towns.C06.men,existing);assert.equal(old.towns.C06.grain,grains);
assert.equal(old.towns.C06.district.food,0);
const ref=clone(old);Core.validate(old);assert.deepEqual(clone(old),ref);
g=old;end(14);assert.equal(g.wars.length,0);
reset();const split=clone(g);
Nation.collect(g,g.players[0],540,270);
assert.deepEqual(Object.values(g.players[0].duty),[270,270,60,90,120]);
Nation.collect(g,g.players[0],0,270);
for(let j=0;j<540;j++)Nation.collect(split,split.players[0],1,1);
assert.deepEqual(g.players[0].duty,split.players[0].duty);
assert.deepEqual(Object.values(g.players[0].duty),[0,540,120,180,240]);
console.log('舊局在途部隊不重領、分期入帳與尾款通過');
reset(2);
court('loan',{n:2000});court('convert',{id:1,n:1500});bad(()=>court('convert',{id:1,n:1500}));
assert.equal(g.state.loans[0].left,500);assert.equal(g.players[0].merit,3);
end(31);assert.equal(g.state.loans.length,0);
g=DevTools.apply(g,0,{op:'merit'}).g;
for(const [k,permanent] of [['mine',true],['shop',false],['buy',true]]){
 court('right',{target:'C05',k,permanent});
 const h=g.state.rights.at(-1);
 if(k==='mine'){
  const pool=g.towns.C05.district.pools.iron_ore;
  court('produce',{id:h.id,k:'iron_ore',n:3});
  assert.equal(g.towns.C05.district.pools.iron_ore,pool-3);
  bad(()=>court('offer',{id:h.id,to:1,n:100}));
  const plan={title:'提貨',auto:false,place:'home',hero:-1,guard:0,porters:1,ox:1,horse:0,cash:100,days:4,keep:0,stopLoss:0,trips:1,load:[],route:[{to:'C05',list:[],invest:0}]};
  act({type:'t.launch',plan});
  const team=g.players[0].trade.teams[0];
  end(team.left);
  court('collect',{id:h.id,k:'iron_ore',n:3,team:team.id});
  assert.equal(g.players[0].trade.teams[0].cargo.iron_ore,3)
 }
 court('offer',{id:h.id,to:1,n:100});
 bad(()=>court('accept',{id:h.id,n:99},1));
 court('accept',{id:h.id,n:100},1);
 const bought=g.state.rights.at(-1);
 assert.equal(bought.owner,1);assert.equal(bought.until,h.until);
 assert.equal(bought.used,k==='mine'?3:0);
 bad(()=>court('produce',{id:h.id,k:'iron_ore',n:1}));
 bad(()=>court('accept',{id:h.id,n:100},1))
}
end(90);assert.deepEqual(g.state.rights.map(x=>x.kind),['mine','buy']);
console.log('借款核銷、異地開採、商隊提貨、永久及限期權利轉讓通過');
reset();end(20);g=DevTools.apply(g,0,{op:'merit'}).g;
{
 const city='C05',get=()=>g.towns[city].district;
 const keys=Council.options(g.towns[city],'shop');assert.equal(keys.length,new Set(keys).size);
 court('right',{target:city,k:'shop',permanent:false});
 const before=get(),wallet=g.players[0].gold;
 court('produce',{id:1,k:'iron',n:2});
 assert.equal(get().shifts,before.shifts-8);
 assert.equal(get().stock.iron_ore,before.stock.iron_ore-6);
 assert.equal(get().stock.coal,before.stock.coal-2);
 assert.equal(get().gold-before.gold,48);assert.equal(wallet-g.players[0].gold,48);
 assert.equal(g.state.rights[0].lot.stock.iron,2);
 bad(()=>court('produce',{id:1,k:'iron',n:39}));
 court('right',{target:city,k:'buy',permanent:true});
 const price=Trade.ask(g,city,'iron'),market=g.markets[city],funds=g.players[0].gold;
 court('produce',{id:2,k:'iron',n:2});
 assert.equal(Trade.supply(g.markets[city],'iron'),Trade.supply(market,'iron')-2);
 assert.equal(g.players[0].gold,funds-price*2);assert.equal(g.markets[city].money,market.money+price*2);
 assert.equal(g.state.rights[1].lot.stock.iron,2);
}
console.log('異地工坊扣料與工時、季額及優先採購的貨款存量通過');
reset(2);g=DevTools.apply(g,0,{op:'merit'}).g;
{
 const city='C06',town=()=>g.towns[city],v=()=>g.players[0];
 court('right',{target:city,k:'army',permanent:false});
 court('sign',{target:city,k:'rice',n:10},1);
 const q=Council.provision(g,v(),town()),before=town(),wallet=v().gold,merit=v().merit;
 assert.equal(q.booked,10);assert.ok(q.n>0);
 bad(()=>court('provision',{id:1,n:1},1));
 bad(()=>court('provision',{id:1,n:q.n+1}));
 court('provision',{id:1,n:q.n});
 assert.equal(v().gold,wallet-q.n*q.price);assert.equal(v().merit,merit);
 assert.equal(town().district.gold-before.district.gold,q.n*q.price);
 assert.equal(town().grain-before.grain,q.n);assert.equal(before.district.food-town().district.food,q.n);
 assert.ok(town().district.food>=Nation.reserve(g,town()));
 assert.equal(Council.provision(g,v(),town()).n,0);
 console.log('就地備糧通過',q.n,Fronts.capacity(g,town(),g.towns.N04));
}
reset(5);
const reserve=g.state.nations[1].gold;
for(let i=0;i<5;i++)court('sign',{target:'C01',k:'rice',n:40},i);
assert.equal(g.state.nations[1].gold,reserve-600);
bad(()=>court('sign',{target:'C01',k:'rice',n:300}));
for(let i=0;i<5;i++)court('ship',{id:i+1,n:20},i);
bad(()=>court('ship',{id:1,n:21}));
end(10);
for(const c of g.state.contracts)assert.deepEqual([c.sent,c.left,c.escrow],[0,20,60]);
g=clone(g);Core.validate(g);end(10);
for(let i=0;i<5;i++)court('ship',{id:i+1,n:20},i);
end(12);assert.equal(g.state.contracts.length,0);
assert.ok(g.players.every(v=>v.logs.filter(l=>l.text.includes('驗收')).length===2));
console.log('五村同城預留、分兩批交貨、跨季重讀不重付通過');
reset();
bad(()=>act({type:'march',target:'A03',hero:0,units:{inf:1}}));
const plan={title:'歸程',auto:true,place:'home',hero:-1,guard:0,porters:1,ox:1,horse:0,cash:600,days:4,keep:0,stopLoss:0,trips:1,load:[],route:[{to:'N04',list:[],invest:1}]};
act({type:'t.launch',plan});Fronts.declare(g,1,3,'N04');
bad(()=>act({type:'t.launch',plan}));
assert.ok(!Fronts.open(g,'N01'));end(29);
assert.equal(g.players[0].trade.teams.length,0);assert.equal(g.markets.N04.capital,0);
reset();g=DevTools.apply(g,0,{op:'merit'}).g;
court('right',{target:'C06',k:'army',permanent:false});
court('command',{id:1,target:'N04',n:10,auto:false});
const w=g.wars[0];assert.equal(w.reserve,1);assert.equal(g.towns.C06.district.away,10);
bad(()=>court('command',{id:1,target:'N04',n:1}));
end(w.arrival-1);end(1,true);
const b=g.battles[0];assert.ok(b.national);
const snap=clone(g);Core.validate(snap);
const result={type:'result',battle:b.id,orders:[]};
act(result);assert.deepEqual(clone(g),clone(Core.apply(snap,b.actor,result).g));bad(()=>act(result));
assert.equal(g.day,w.arrival+1);end(12);assert.equal(g.towns.C06.district.away,0);
console.log('禁運折返、兵權、後備動員、V3 國軍手動會戰、重播與重送通過');
reset();
const r=clone(g.economy.fame);
Fronts.transfer(g,g.towns.C02,2);Fronts.seats(g);assert.ok(g.towns.C04.seat);
assert.equal(g.towns.C02.origin,1);assert.equal(g.towns.C02.seat,false);
assert.deepEqual(g.economy.fame,r);
end(30);assert.ok(g.markets.C04.court);assert.ok(!g.markets.C02.court);
reset();const t=g.towns.N04;
assert.ok(Fronts.rel(g,1,3).trust[1]<45);
// 此例單獨驗證商權連續兩季門檻，先備妥正常外交條件。
Fronts.rel(g,1,3).trust=[50,50];
t.district.influence={P0:100,N3:0};
for(let j=0;j<3;j++){
 Council.credit(g.towns.N04,g.players[0],50000,50000);end(30);
 if(j===0)assert.equal(g.towns.N04.district.bid,null);
 if(j===1)assert.equal(g.towns.N04.district.bid,90);
}
assert.equal(g.towns.N04.owner,1);
console.log('遷都、朝廷市場、保留原籍及名產、和平協商通過');
const food=u=>Core.marchNeeds({tech:{}},{...Core.army(),...u},0,0,0).daily-1;
assert.equal(food({inf:400000,pike:300000,bow:200000,cav:100000}),1480000);
assert.equal(food({inf:300000,pike:300000,bow:200000,cav:100000,gun:100000}),1500000);
console.log('兩種百萬兵種清單的軍糧差額通過');

reset();g=DevTools.apply(g,0,{op:'merit'}).g;
court('right',{target:'C06',k:'army',permanent:false});
court('command',{id:1,target:'N04',n:5,auto:false});
act({type:'front',op:'ambush',id:2});
Fronts.mobilize(g,null,g.towns.N04,g.towns.C06,4);
for(let i=0;i<15&&!g.battles.length;i++)end(1,true);
assert.equal(g.battles[0].config.name,'伏擊戰');assert.equal(g.battles[0].field,3);
const paused=clone(g);Core.validate(paused);
const cmd={type:'result',battle:g.battles[0].id,orders:[]};
act(cmd);assert.deepEqual(clone(g),clone(Core.apply(paused,0,cmd).g));end(15);
assert.equal(g.wars.filter(x=>x.player===0).length,0);
reset(2);
for(let i=0;i<2;i++)act({type:'march',hero:0,units:{inf:2},target:'B0'},i);
end(1,true);assert.equal(g.battles.length,2);
const day=g.day;bad(()=>act({type:'result',battle:g.battles[0].id,orders:[]},1));
act({type:'result',battle:g.battles[0].id,orders:[]});
assert.equal(g.day,day);assert.equal(g.battles.length,1);assert.equal(g.state.day,0);
act({type:'result',battle:g.battles[0].id,orders:[]},1);
assert.equal(g.day,day+1);assert.equal(g.state.day,day);
console.log('兩軍相遇、設伏、戰場重讀及同日兩戰共用日結通過');
reset();
const via='7100_2800';
const a={type:'march',hero:0,target:'N04',units:{inf:1}};
bad(()=>act({...a,via:'9900_9900'}));
const m=Core.preview(g,g.players[0],{...a,via});
assert.ok(m.extra>0);act({...a,via});end(1);
assert.equal(g.players[0].march.progress,12);act({type:'recall'});end(1);assert.equal(g.players[0].march,null);
reset();
for(const t of Nation.cities(g))if(t.owner!==1&&t.id!=='N04')Fronts.transfer(g,t,1,true);
Fronts.seats(g);const treaty=Fronts.rel(g,1,3);
treaty.trust=[90,90];g.towns.N04.district.influence={P0:100,N3:0};
for(let i=0;i<5&&!g.ended;i++){
 const q=g.towns.N04;
 if(i<3)assert.equal(q.owner,3);
 Council.credit(q,g.players[0],50000,50000);end(30);
}
assert.equal(g.ended,'win');assert.equal(total(t=>+(t.owner===1)),62);assert.equal(g.state.nations[3].active,false);
act({type:'continue'});end();assert.ok(g.extended);
console.log('輿圖集結、召回、最後一城合邦、統一和延續通過（控制情境）');

for(const mode of ['hold','retreat','blocked']){
 reset(2);g=DevTools.apply(g,0,{op:'merit'}).g;
 const town=()=>g.towns.C06, balance=()=>g.state.nations[1].gold, supply={type:'front',op:'supply',id:2};
 const snap=clone(g);
 assert.deepEqual(Fronts.capacity(g,town(),g.towns.N04),{raw:15,ready:15,steady:7});
 assert.deepEqual(clone(g),snap);
 court('right',{target:'C06',k:'army',permanent:false});
 court('command',{id:1,target:'N04',n:5,auto:false});
 bad(()=>act(supply));
 act({type:'front',id:2,op:'cordon'});bad(()=>act(supply,1));
 const q=Fronts.resupply(g,g.wars[0]);
 assert.equal(q.goods,128);assert.equal(q.cycle,16);
 assert.ok(q.goods+q.travel<=q.ox*300);
 const {food,fund}=g.wars[0],grain=town().grain,gold=balance(),ox=town().district.ox;
 act(supply);bad(()=>act(supply));
 assert.equal(g.wars[0].food,food);assert.equal(g.wars[0].fund,fund);
 assert.equal(town().grain,grain-q.food);assert.equal(balance(),gold-q.cost);
 assert.equal(town().district.busy,q.people);assert.equal(town().district.ox,ox-q.ox);
 if(mode==='retreat')act({type:'front',id:2,op:'retreat'});
 if(mode==='blocked')g.state.blocked=true;
 end(q.due-1);g=clone(g);Core.validate(g);
 assert.equal(g.state.relief[0].goods,q.goods);
 end();assert.equal(g.state.relief[0].back,true);
 if(mode==='hold'){
  const active=g.wars.find(a=>a.id===2);
  assert.equal(active.food,food-active.daily*q.d+q.goods);
  assert.equal(active.fund,fund-active.wage*q.d+q.fund);
  assert.equal(g.state.relief[0].goods,0)
 }else assert.equal(g.state.relief[0].goods,q.goods);
 end(q.cycle-q.due-1);
 const replay=clone(g);end();const returned=[town().grain,balance(),town().district.busy];
 assert.equal(g.state.relief.length,0);
 if(mode==='hold'){
  act(supply);end(q.cycle);
  assert.equal(g.state.relief.length,0);assert.equal(g.wars.find(w=>w.id===2).cordon,true);
  assert.equal(g.state.events.filter(e=>e.text.includes('軍需商隊交付')).length,2)
 }else{
  g=replay;g.state.relief[0].goods=0;g.state.relief[0].fund=0;end();
  assert.deepEqual(returned,[town().grain+q.goods,balance()+q.fund,town().district.busy])
 }
}
console.log('留守與三十日續供、兩次運糧、封路及撤返、斷點讀回、軍需退回對帳通過');

for(const rear of [false,true]){
 reset();g.day=390;
 for(const t of Nation.cities(g))t.grain=0;
 for(const id of ['C07',rear?'C02':'C08']){
  const t=g.towns[id];t.grain=5000;t.district.cart=t.district.ox=30
 }
 g.towns.A08.men=rear?15:8;g.towns.A08.arm=Arsenal.seed(g.towns.A08.men,g.towns.A08.owner);
 Fronts.declare(g,1,5,'A08');
 const money=g.state.nations[1].gold;
 Fronts.close(g);
 const a=g.wars;
 assert.equal(a.length,rear?1:2);
 assert.equal(money-g.state.nations[1].gold,a.reduce((q,w)=>q+w.fund,0));
 for(const w of a){
  assert.equal(w.to,rear?'C07':'A08');
  assert.equal(g.towns[w.from].district.away,w.men);
  assert.equal(w.arrival-w.start+1,Core.dist(g,w.from,w.to))
 }
 if(rear){assert.equal(a[0].reserve,0);assert.ok(a[0].reinforce)}
 else{assert.equal(a[0].arrival,a[1].arrival);assert.notEqual(a[0].start,a[1].start)}
 const totalPop=total((t,p)=>p.pop+p.deaths);
 g=clone(g);
 for(g.day++;g.day<=440;g.day++)for(let hour=1;hour<=12;hour++)Fronts.hour(g,hour);
 assert.equal(g.wars.length,0);assert.equal(total((t,p)=>p.pop+p.deaths),totalPop);
}
console.log('友城前調與雙路會攻、錯峰出發、軍費與原籍結清通過');

reset();
{
 const t=g.towns.C06;
 const old=t.district.pop;
 Arsenal.take(t.arm,5);Fronts.casualties(t,5);t.men-=5;
 const high=t.district.strain;
 assert.ok(high>0&&high<=100);assert.equal(t.district.pop,old-5);
 assert.ok(Fronts.condition(g,1).strain>0);
 const damaged=clone(g);damaged.towns.C06.district.strain=101;
 assert.throws(()=>Core.validate(damaged));
 g=clone(g);end(12);
 assert.ok(g.towns.C06.district.strain<high);
 const other=g.towns.N04;
 Fronts.transfer(g,other,1,true);assert.equal(other.district.strain||0,0);
 Fronts.transfer(g,other,3);assert.equal(other.district.strain,35)
}
console.log('戰損、人口加權負擔、戰後恢復與和平交接通過');

// 多村邀請共用原籍運力。借車、路費與口糧只結算一次，跨季也不可複製在途貨。
for(const count of [0,1]){
 reset(5);
 const t=g.towns.C02,p=t.district,m=g.markets.C02;
 p.ox=p.cart=count;
 const before={gold:p.gold,food:p.food,cash:m.money};
 const all=g.players.flatMap(v=>{
  v.admin.invite='C02';Economy.guests(g,v);v.econ.nextDispatch=999;
  return v.econ.transit.filter(c=>c.origin==='C02')
 });
 assert.equal(all.length,count);
 assert.equal(p.ox,0);assert.equal(p.cart,0);
 Core.validate(g);
 if(!count){assert.equal(p.busy,0);continue}
 const c=all[0],f=c.fleet;
 assert.equal(p.busy,3);assert.equal(c.cap+f.food,300);
 assert.equal(before.gold-p.gold,f.fee);assert.equal(before.food-p.food,f.food);
 const fake=clone(g);fake.towns.C02.district.busy=0;
 assert.throws(()=>Core.validate(fake),/車夫/);
 const v=g.players[0],sent=Object.entries(c.sent);
 g.day=c.arrive;Economy.guests(g,v);
 assert.equal(v.econ.visitors[0].id,c.id);
 g.day=c.depart;Economy.guests(g,v);assert.equal(p.busy,3);
 const left=sent.map(([k])=>Trade.supply(m,k));
 g.day=31;g.state.day=30;Nation.open(g);
 for(const [i,[k]] of sent.entries())assert.equal(Trade.supply(g.markets.C02,k),left[i]);
 Economy.guests(g,v);Economy.guests(g,v);
 assert.equal(p.busy,0);assert.equal(p.ox,1);assert.equal(p.cart,1);
 for(const [i,[k,n]] of sent.entries())assert.equal(Trade.supply(g.markets.C02,k),left[i]+n);
 assert.equal(p.gold+g.markets.C02.money,before.gold+before.cash-f.fee);
 Core.validate(g)
}
console.log('五村共用車牛、在途負重、預付往返、跨季回貨與車夫歸籍通過');
reset();
{
 const t=g.towns.C05,p=t.district;
 Nation.tick(g);
 assert.equal(p.parts.length,2);
 assert.equal(p.jobs.farm,p.parts.reduce((n,b)=>n+b.farm,0));
 assert.ok(p.parts.every(b=>b.farm>0&&b.grainWork>0&&b.farm+b.shop<=b.staff));
 const before=clone(p);g.day=2;p.away=p.pop-t.men;p.busy=0;
 Nation.tick(g);assert.equal(p.jobs.staff,0);
 assert.equal(p.parts[1].grainWork,before.parts[1].grainWork);
 assert.deepEqual(p.work,before.work);
 assert.ok(p.pools.wood>=before.pools.wood)
}
reset();
{
 const m=g.markets.C02,t=g.towns.C02,p=t.district;
 const n=Trade.supply(m,'cotton');assert.ok(n>0);
 Economy.cityMove(g,t.id,{stock:{}},'cotton',n,0,true,true);
 Industry.put(p,'painting',1,4);
 const old=Economy.cityLots(m,'painting');
 Economy.cityMove(g,t.id,{stock:{}},'painting',old.reduce((a,b)=>a+b,0),0,true,true);
 g.day=31;g.state.day=30;Nation.open(g);
 assert.equal(Trade.supply(g.markets.C02,'cotton'),0);
 assert.equal(Industry.count(p,'painting'),0);
 assert.deepEqual(Economy.cityLots(g.markets.C02,'painting'),[0,0,0,1,0,0])
}
console.log('分戶派工、調兵停產、資源恢復、外貨售罄及成品保階通過');
